import { createContext, useContext } from "react";
import type { Book, BookCopy, BookFormValues } from "../types/book.types";
import type { EditingCopy } from "../services/book.service";
import type { BookIssue, IssueFormValues, ReturnFormValues } from "../types/issue.types";

/** Where the data comes from: the read-only sample shipped with the site, or an Excel file on this computer. */
export type DataSource = { kind: "sample" } | { kind: "file"; name: string };

export type SaveStatus =
  | { state: "idle" }
  | { state: "pending" }
  | { state: "saving" }
  | { state: "saved"; at: number }
  | { state: "error"; error: string };

/**
 * Single source of truth for the UI. Every page reads from here, so an issue or return
 * instantly refreshes the dashboard, catalogue and tables. When an Excel file is connected,
 * every change is also written back to that file.
 * The provider component lives in LibraryProvider.tsx (kept separate so Vite Fast Refresh works).
 */
export interface LibraryContextValue {
  /**
   * Data stays empty until status is "ready".
   * "reconnect" = an Excel file was used before; the browser needs a click to allow access again.
   */
  status: "loading" | "ready" | "error" | "reconnect";
  error?: string;
  reload: () => void;

  /* ---- Excel file connection ---- */
  source: DataSource;
  /** File name waiting for "reconnect". */
  pendingFile?: string;
  save: SaveStatus;
  /** False outside Chrome / Edge. */
  fileSupported: boolean;
  /** Pick an Excel file and load from it; later changes are saved into it. Call from a click. */
  openFile: () => Promise<void>;
  /** Re-allow access to the previously used file after a refresh. Call from a click. */
  reconnectFile: () => Promise<void>;
  /** Stop using the Excel file and go back to the sample data. */
  switchToSample: () => void;
  /** Try the last failed save again. Call from a click (may ask for permission). */
  retrySave: () => Promise<void>;

  /* ---- data ---- */
  books: Book[];
  issues: BookIssue[];
  today: string;
  getBook: (id: string) => Book | undefined;
  /** Registers one copy (added to an existing title with the same title + author, or a new title). */
  registerCopy: (v: BookFormValues) => { book: Book; copy: BookCopy; newTitle: boolean };
  /** Saves the edit form for one copy; title details apply to all copies of the title. */
  updateCopy: (editing: EditingCopy, v: BookFormValues) => { book: Book; copy: BookCopy };
  /** Issues every book in the form to one student; returns the new transactions. */
  issueBooks: (v: IssueFormValues) => BookIssue[];
  /** Closes one or more loans in a single step. */
  returnBooks: (r: ReturnFormValues) => BookIssue[];
}

export const LibraryContext = createContext<LibraryContextValue | null>(null);

export const useLibrary = (): LibraryContextValue => {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside <LibraryProvider>");
  return ctx;
};
