import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BookFormValues } from "../types/book.types";
import type { IssueFormValues, ReturnFormValues } from "../types/issue.types";
import {
  ServiceError,
  registerCopy as registerCopyIn,
  updateCopy as updateCopyIn,
  type EditingCopy,
} from "../services/book.service";
import { createIssues, returnIssues } from "../services/issue.service";
import type { LibraryData } from "../services/libraryData.service";
import { ApiError, loadFromSheet, replaceSheet, saveToSheet } from "../services/sheetApi.service";
import { diffLibrary, fromSheet, mergeExcel, toSheetRows } from "../services/sheetSync.service";
import { todayISO } from "../utils/date";
import { useAuth } from "./AuthContext";
import { LibraryContext, type SaveStatus, type UploadMode } from "./LibraryContext";
import { useToast } from "./ToastContext";

const EMPTY: LibraryData = { books: [], issues: [] };

/** Data together with whose view it is: admin data must never be shown after signing out, and vice versa. */
interface Loaded {
  token: string | null;
  data: LibraryData;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** How often a change is tried again after someone else changed the data first. */
const MAX_TRIES = 4;
/** Coming back to the page fetches fresh data when the last load is older than this. */
const STALE_MS = 60_000;

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
  const { token, logout } = useAuth();
  const notify = useToast();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [save, setSave] = useState<SaveStatus>({ state: "saved" });
  const today = todayISO();

  const dataRef = useRef<LibraryData>(EMPTY);
  const revRef = useRef(0);
  const loadedAtRef = useRef(0);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  // Loads and saves run one after the other, so a slow load can't bring back older data after a save.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());

  const inTurn = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const run = queueRef.current.then(job, job);
    queueRef.current = run.catch(() => undefined);
    return run;
  }, []);

  const show = useCallback((forToken: string | null, data: LibraryData, rev: number) => {
    dataRef.current = data;
    revRef.current = rev;
    setLoaded({ token: forToken, data });
    setError(undefined);
  }, []);

  const endSession = useCallback(
    (e: unknown) => {
      if (!(e instanceof ApiError) || e.code !== "auth") return false;
      notify("warning", "Please log in again", e.message);
      logout();
      return true;
    },
    [notify, logout],
  );

  /* ---------- loading ---------- */
  const load = useCallback(
    (quiet: boolean) =>
      inTurn(async () => {
        const forToken = token;
        if (tokenRef.current !== forToken) return;
        setRefreshing(true);
        try {
          const res = await loadFromSheet(forToken);
          if (tokenRef.current !== forToken) return; // signed in or out meanwhile
          loadedAtRef.current = Date.now();
          show(forToken, fromSheet(res.data), res.rev);
          setSave({ state: "saved" });
        } catch (e) {
          if (tokenRef.current !== forToken || endSession(e)) return;
          if (quiet) return;
          setError(message(e));
          if (loadedAtRef.current) notify("error", "Couldn't get the latest data", message(e));
        } finally {
          setRefreshing(false);
        }
      }),
    [token, inTurn, show, endSession, notify],
  );

  useEffect(() => {
    setError(undefined);
    void load(false);
  }, [load]);

  const reload = useCallback(() => {
    setError(undefined);
    void load(false);
  }, [load]);

  // Pick up changes made on other devices when the page is looked at again.
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible" && loadedAtRef.current && Date.now() - loadedAtRef.current > STALE_MS)
        void load(true);
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [load]);

  // Warn before leaving while a change is on its way to the Sheet.
  useEffect(() => {
    if (save.state !== "saving") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save.state]);

  /* ---------- saving ---------- */

  /**
   * Runs `change` on the current data and saves the result. If the Sheet was changed on another
   * device in the meantime, `change` runs again on the latest data, so its checks (is the book
   * still free? is the ID still unused?) always hold for what is really stored.
   */
  const commit = useCallback(
    <T extends LibraryData>(change: (now: LibraryData) => T, how: "save" | "backup" | "replace" = "save"): Promise<T> =>
      inTurn(async () => {
        const session = tokenRef.current;
        if (!session) throw new ServiceError("Please log in again.");
        try {
          for (let i = 0; i < MAX_TRIES; i++) {
            const next = change(dataRef.current);
            const data = { books: next.books, issues: next.issues };
            setSave({ state: "saving" });
            const res =
              how === "replace"
                ? await replaceSheet(session, revRef.current, toSheetRows(data))
                : await saveToSheet(session, revRef.current, diffLibrary(dataRef.current, data), how === "backup");
            if (tokenRef.current !== session) return next; // signed out while saving
            if (res.saved) {
              show(session, data, res.rev);
              setSave({ state: "saved" });
              return next;
            }
            show(session, fromSheet(res.latest), res.rev);
          }
          throw new Error("The data keeps changing on another device. Please try again.");
        } catch (e) {
          // A failed check means nothing was sent; anything else means the save didn't go through.
          setSave(e instanceof ServiceError ? { state: "saved" } : { state: "error", error: message(e) });
          endSession(e);
          throw e;
        }
      }),
    [inTurn, show, endSession],
  );

  const registerCopy = useCallback(
    async (v: BookFormValues) => {
      const { book, copy, newTitle } = await commit((d) => ({ ...registerCopyIn(d.books, d.issues, v), issues: d.issues }));
      return { book, copy, newTitle };
    },
    [commit],
  );

  const updateCopy = useCallback(
    async (editing: EditingCopy, v: BookFormValues) => {
      const { book, copy } = await commit((d) => updateCopyIn(d.books, d.issues, editing, v));
      return { book, copy };
    },
    [commit],
  );

  const issueBooks = useCallback(
    async (v: IssueFormValues) => (await commit((d) => createIssues(d.books, d.issues, v))).created,
    [commit],
  );

  const returnBooks = useCallback(
    async (r: ReturnFormValues) => (await commit((d) => returnIssues(d.books, d.issues, r))).returned,
    [commit],
  );

  const uploadExcel = useCallback(
    async (excel: LibraryData, mode: UploadMode) => {
      if (mode === "replace") await commit(() => excel, "replace");
      else await commit((d) => mergeExcel(d, excel), "backup");
    },
    [commit],
  );

  /* ---------- value ---------- */
  const current = loaded && loaded.token === token ? loaded.data : null;
  const { books, issues } = current ?? EMPTY;
  const getBook = useCallback((id: string) => books.find((b) => b.id === id), [books]);

  const value = useMemo(
    () => ({
      books,
      issues,
      status: current ? ("ready" as const) : error ? ("error" as const) : ("loading" as const),
      error,
      reload,
      refreshing,
      save,
      today,
      getBook,
      registerCopy,
      updateCopy,
      issueBooks,
      returnBooks,
      uploadExcel,
    }),
    [books, issues, current, error, reload, refreshing, save, today, getBook, registerCopy, updateCopy, issueBooks, returnBooks, uploadExcel],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};
