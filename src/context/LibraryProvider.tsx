import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BookFormValues } from "../types/book.types";
import type { IssueFormValues, ReturnFormValues } from "../types/issue.types";
import { registerCopy as registerCopyIn, updateCopy as updateCopyIn, type EditingCopy } from "../services/book.service";
import { createIssues, returnIssues } from "../services/issue.service";
import { loadLibraryData, readLibraryFile, writeLibraryFile, type LibraryData } from "../services/libraryData.service";
import {
  fileAccessSupported,
  forgetHandle,
  getSavedHandle,
  hasPermission,
  pickDataFile,
  readHandle,
  requestPermission,
  saveErrorMessage,
  writeHandle,
} from "../services/fileStore.service";
import { todayISO } from "../utils/date";
import { LibraryContext, type DataSource, type SaveStatus } from "./LibraryContext";

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; error: string }
  | { status: "reconnect"; fileName: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Waits this long after the last change before writing the file, so quick edits share one save. */
const SAVE_DELAY_MS = 400;

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<LibraryData>({ books: [], issues: [] });
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [source, setSource] = useState<DataSource>({ kind: "sample" });
  const [save, setSave] = useState<SaveStatus>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);
  const today = todayISO();

  const handleRef = useRef<FileSystemFileHandle | null>(null);
  const dataRef = useRef(state);
  dataRef.current = state;
  // Every change bumps `version`; a save records the version it wrote.
  const versionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const savingRef = useRef(false);

  /** Shows data that came straight from a source (nothing to save yet). */
  const showLoaded = useCallback((data: LibraryData, from: DataSource) => {
    savedVersionRef.current = versionRef.current;
    setState(data);
    setSource(from);
    setSave(from.kind === "file" ? { state: "saved", at: Date.now() } : { state: "idle" });
    setLoad({ status: "ready" });
  }, []);

  const loadFromHandle = useCallback(
    async (handle: FileSystemFileHandle) => {
      const data = await readLibraryFile(await readHandle(handle));
      handleRef.current = handle;
      showLoaded(data, { kind: "file", name: handle.name });
    },
    [showLoaded],
  );

  /* ---------- start-up: the remembered Excel file, else the sample ---------- */
  useEffect(() => {
    let active = true;
    setLoad({ status: "loading" });
    (async () => {
      const handle = await getSavedHandle();
      if (handle) {
        handleRef.current = handle;
        if (!(await hasPermission(handle))) {
          if (active) setLoad({ status: "reconnect", fileName: handle.name });
          return;
        }
        try {
          if (active) await loadFromHandle(handle);
          return;
        } catch (e) {
          if (active) setLoad({ status: "error", error: `Couldn't open ${handle.name}: ${message(e)}` });
          return;
        }
      }
      const data = await loadLibraryData();
      if (active) showLoaded(data, { kind: "sample" });
    })().catch((e) => active && setLoad({ status: "error", error: message(e) }));
    return () => {
      active = false;
    };
  }, [attempt, loadFromHandle, showLoaded]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);

  /* ---------- saving ---------- */
  const saveNow = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle || savingRef.current) return;
    savingRef.current = true;
    try {
      // Keep writing until the file holds the latest version (changes can arrive mid-save).
      while (savedVersionRef.current !== versionRef.current) {
        const version = versionRef.current;
        setSave({ state: "saving" });
        if (!(await hasPermission(handle))) throw new DOMException("Permission needed", "NotAllowedError");
        await writeHandle(handle, await writeLibraryFile(dataRef.current));
        savedVersionRef.current = version;
      }
      setSave({ state: "saved", at: Date.now() });
    } catch (e) {
      setSave({ state: "error", error: saveErrorMessage(e, handle.name) });
    } finally {
      savingRef.current = false;
    }
  }, []);

  // Debounced auto-save after each change while a file is connected.
  useEffect(() => {
    if (source.kind !== "file" || savedVersionRef.current === versionRef.current) return;
    setSave((s) => (s.state === "error" ? s : { state: "pending" }));
    const t = window.setTimeout(() => void saveNow(), SAVE_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [state, source, saveNow]);

  // Warn before leaving while changes haven't reached the file yet.
  useEffect(() => {
    if (source.kind !== "file" || save.state === "saved" || save.state === "idle") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [source, save.state]);

  const retrySave = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle) return;
    if (!(await hasPermission(handle)) && !(await requestPermission(handle))) {
      setSave({ state: "error", error: saveErrorMessage(new DOMException("", "NotAllowedError"), handle.name) });
      return;
    }
    await saveNow();
  }, [saveNow]);

  /* ---------- connecting a file ---------- */
  const openFile = useCallback(async () => {
    const handle = await pickDataFile();
    if (!handle) return;
    try {
      await loadFromHandle(handle);
    } catch (e) {
      await forgetHandle();
      throw new Error(`${handle.name} couldn't be read as a library file: ${message(e)}`);
    }
  }, [loadFromHandle]);

  const reconnectFile = useCallback(async () => {
    const handle = handleRef.current ?? (await getSavedHandle());
    if (!handle) return reload();
    if (!(await requestPermission(handle))) throw new Error(`Access to ${handle.name} was not allowed.`);
    setLoad({ status: "loading" });
    try {
      await loadFromHandle(handle);
    } catch (e) {
      setLoad({ status: "error", error: `Couldn't open ${handle.name}: ${message(e)}` });
    }
  }, [loadFromHandle, reload]);

  const switchToSample = useCallback(() => {
    handleRef.current = null;
    void forgetHandle().then(() => setAttempt((a) => a + 1));
  }, []);

  /* ---------- changes (each computed synchronously so errors reach the caller) ---------- */
  const commit = useCallback((next: LibraryData) => {
    versionRef.current += 1;
    setState(next);
  }, []);

  const getBook = useCallback((id: string) => state.books.find((b) => b.id === id), [state.books]);

  const registerCopy = useCallback(
    (v: BookFormValues) => {
      const res = registerCopyIn(state.books, state.issues, v);
      commit({ ...state, books: res.books });
      return { book: res.book, copy: res.copy, newTitle: res.newTitle };
    },
    [state, commit],
  );

  const updateCopy = useCallback(
    (editing: EditingCopy, v: BookFormValues) => {
      const res = updateCopyIn(state.books, state.issues, editing, v);
      commit({ books: res.books, issues: res.issues });
      return { book: res.book, copy: res.copy };
    },
    [state, commit],
  );

  const issueBooks = useCallback(
    (v: IssueFormValues) => {
      const res = createIssues(state.books, state.issues, v);
      commit({ books: res.books, issues: res.issues });
      return res.created;
    },
    [state, commit],
  );

  const returnBooks = useCallback(
    (r: ReturnFormValues) => {
      const res = returnIssues(state.books, state.issues, r);
      commit({ books: res.books, issues: res.issues });
      return res.returned;
    },
    [state, commit],
  );

  const value = useMemo(
    () => ({
      ...state,
      status: load.status,
      error: load.status === "error" ? load.error : undefined,
      pendingFile: load.status === "reconnect" ? load.fileName : undefined,
      reload,
      source,
      save,
      fileSupported: fileAccessSupported(),
      openFile,
      reconnectFile,
      switchToSample,
      retrySave,
      today,
      getBook,
      registerCopy,
      updateCopy,
      issueBooks,
      returnBooks,
    }),
    [
      state,
      load,
      reload,
      source,
      save,
      openFile,
      reconnectFile,
      switchToSample,
      retrySave,
      today,
      getBook,
      registerCopy,
      updateCopy,
      issueBooks,
      returnBooks,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};
