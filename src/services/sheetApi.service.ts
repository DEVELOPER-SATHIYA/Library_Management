/** Talks to the Google Sheet backend (google-sheet/Code.gs). */
import { SHEET_API_URL } from "../config";

/** Rows of the two tabs, header row included. Loans are missing in the public book list. */
export interface SheetData {
  register: string[][];
  loans?: string[][];
}

/** One changed row. `key` is the Book ID / issue ID it has in the Sheet now, or null for a new row. */
export interface RowChange {
  key: string | null;
  row: string[];
}

export interface SheetChanges {
  copies: RowChange[];
  loans: RowChange[];
}

export type SaveResult = { saved: true; rev: number } | { saved: false; rev: number; latest: SheetData };

export class ApiError extends Error {
  constructor(
    message: string,
    /** "auth" = session ended, "network" = no answer; the rest come from Code.gs. */
    public code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Reply {
  ok: boolean;
  code?: string;
  message?: string;
  token?: string;
  rev?: number;
  data?: SheetData;
}

const TIMEOUT_MS = 60_000;

const request = async (body?: Record<string, unknown>): Promise<Reply> => {
  if (!SHEET_API_URL)
    throw new ApiError("The Google Sheet isn't connected yet. Follow google-sheet/SETUP.md and add its address to src/config.ts.", "setup");
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    // Sent as text/plain: Apps Script can't answer the extra browser check that application/json would trigger.
    const res = await fetch(SHEET_API_URL, {
      signal: abort.signal,
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
      }),
    });
    const text = await res.text();
    try {
      return JSON.parse(text) as Reply;
    } catch {
      throw new ApiError("Google sent an unexpected answer. Please try again in a minute.", "unreadable");
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("Couldn't reach the Google Sheet. Check the internet connection and try again.", "network");
  } finally {
    window.clearTimeout(timer);
  }
};

const check = (r: Reply): Reply => {
  if (!r.ok) throw new ApiError(r.message ?? "Something went wrong.", r.code ?? "server");
  return r;
};

/** Checks the admin login and returns the session token. */
export const loginToSheet = async (email: string, password: string): Promise<string> =>
  check(await request({ action: "login", email, password })).token as string;

/** With a token: everything. Without: the public book list. */
export const loadFromSheet = async (token: string | null): Promise<{ rev: number; data: SheetData }> => {
  const r = check(await request(token ? { action: "load", token } : undefined));
  return { rev: r.rev ?? 0, data: r.data as SheetData };
};

const write = async (body: Record<string, unknown>): Promise<SaveResult> => {
  // The same ID on the retry lets the Sheet recognise a save it already did, so nothing is stored twice.
  const full = { ...body, requestId: crypto.randomUUID() };
  let r: Reply;
  try {
    r = await request(full);
  } catch (e) {
    if (!(e instanceof ApiError) || (e.code !== "network" && e.code !== "unreadable")) throw e;
    r = await request(full);
  }
  if (r.code === "conflict") return { saved: false, rev: r.rev as number, latest: r.data as SheetData };
  return { saved: true, rev: check(r).rev as number };
};

export const saveToSheet = (token: string, rev: number, changes: SheetChanges, backup: boolean) =>
  write({ action: "save", token, rev, backup, ...changes });

export const replaceSheet = (token: string, rev: number, data: { register: string[][]; loans: string[][] }) =>
  write({ action: "replace", token, rev, ...data });
