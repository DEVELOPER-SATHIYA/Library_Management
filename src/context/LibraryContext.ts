import { createContext, useContext } from "react";
import type { Book, BookCopy, BookFormValues } from "../types/book.types";
import type { EditingCopy } from "../services/book.service";
import type { LibraryData } from "../services/libraryData.service";
import type { BookIssue, IssueFormValues, ReturnFormValues } from "../types/issue.types";

export type SaveStatus = { state: "saved" } | { state: "saving" } | { state: "error"; error: string };

/** "merge" = add new books and update details, "replace" = swap everything for the Excel file. */
export type UploadMode = "merge" | "replace";

/**
 * Single source of truth for the UI. The data lives in a Google Sheet: it is loaded from there,
 * and every change is saved there before the promise resolves, so other devices see it too.
 * Signed-out visitors only get the public book list (no borrower details).
 * The provider component lives in LibraryProvider.tsx (kept separate so Vite Fast Refresh works).
 */
export interface LibraryContextValue {
  /** Data stays empty until status is "ready". */
  status: "loading" | "ready" | "error";
  error?: string;
  /** Load the latest data again. */
  reload: () => void;
  refreshing: boolean;
  save: SaveStatus;

  /* ---- data ---- */
  books: Book[];
  issues: BookIssue[];
  today: string;
  getBook: (id: string) => Book | undefined;

  /* ---- changes: each rejects with a readable message when it can't be saved ---- */
  /** Registers one copy (added to an existing title with the same title + author, or a new title). */
  registerCopy: (v: BookFormValues) => Promise<{ book: Book; copy: BookCopy; newTitle: boolean }>;
  /** Saves the edit form for one copy; title details apply to all copies of the title. */
  updateCopy: (editing: EditingCopy, v: BookFormValues) => Promise<{ book: Book; copy: BookCopy }>;
  /** Issues every book in the form to one student; returns the new transactions. */
  issueBooks: (v: IssueFormValues) => Promise<BookIssue[]>;
  /** Closes one or more loans in a single step. */
  returnBooks: (r: ReturnFormValues) => Promise<BookIssue[]>;
  /** Puts an Excel file's data into the Google Sheet (a backup is kept there first). */
  uploadExcel: (excel: LibraryData, mode: UploadMode) => Promise<void>;
}

export const LibraryContext = createContext<LibraryContextValue | null>(null);

export const useLibrary = (): LibraryContextValue => {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside <LibraryProvider>");
  return ctx;
};
