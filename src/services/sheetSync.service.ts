/** Works out what to send to the Google Sheet, and what an Excel upload would change. */
import type { BookIssue } from "../types/issue.types";
import { groupKey } from "./book.service";
import { nextIssueId } from "./issue.service";
import {
  LOAN_COLUMNS,
  REGISTER_COLUMNS,
  loanRows,
  parseLibrarySheet,
  registerRows,
  type LibraryData,
} from "./libraryData.service";
import type { RowChange, SheetChanges, SheetData } from "./sheetApi.service";

const text = (rows: unknown[][]) => rows.map((r) => r.map((v) => (v === undefined || v === null ? "" : String(v))));
const headers = (columns: { header: string }[]) => columns.map((c) => c.header);

export const fromSheet = (d: SheetData): LibraryData => parseLibrarySheet(d.register, undefined, d.loans);

/** Every row, without the header rows. */
export const toSheetRows = (data: LibraryData) => ({ register: text(registerRows(data)), loans: text(loanRows(data)) });

const changedRows = (before: string[][], after: string[][], keyCol: number): RowChange[] => {
  const old = new Map(before.map((r) => [r[keyCol], r]));
  const now = new Set(after.map((r) => r[keyCol]));
  const gone = before.filter((r) => !now.has(r[keyCol]));
  const added = after.filter((r) => !old.has(r[keyCol]));
  // Nothing in the app deletes rows, so one gone + one added means the Book ID was renamed.
  const renamedFrom = gone.length === 1 && added.length === 1 ? gone[0][keyCol] : null;
  return after.flatMap((row): RowChange[] => {
    const prev = old.get(row[keyCol]);
    if (!prev) return [{ key: renamedFrom, row }];
    return prev.some((v, i) => v !== row[i]) ? [{ key: row[keyCol], row }] : [];
  });
};

/** The rows that differ between two states. */
export const diffLibrary = (before: LibraryData, after: LibraryData): SheetChanges => {
  const a = toSheetRows(before);
  const b = toSheetRows(after);
  return { copies: changedRows(a.register, b.register, 1), loans: changedRows(a.loans, b.loans, 0) };
};

/* ---------- Excel upload ---------- */

/** Columns an upload must not touch on a book that is already in the Sheet. */
const KEPT = new Set(["accno", "issuename", "issuedate", "added_at"]);

/**
 * Adds the books that are new in `excel` and updates the details of the others.
 * Loans already in `current` are never changed. Empty Excel cells don't erase anything, and a
 * book that is out on loan keeps its shelf / status. A new book marked as issued in the Excel
 * file comes in with that loan.
 */
export const mergeExcel = (current: LibraryData, excel: LibraryData): LibraryData => {
  const cols = headers(REGISTER_COLUMNS);
  const col = (name: string) => cols.indexOf(name);
  const now = toSheetRows(current);
  const incoming = toSheetRows(excel).register;
  const onLoan = new Set(current.issues.filter((i) => i.status === "issued").map((i) => i.bookCopyId?.toLowerCase()));

  const register = now.register.map((r) => [...r]);
  const at = new Map(register.map((r) => [r[1].toLowerCase(), r]));
  const added = new Set<string>();
  for (const row of incoming) {
    const id = row[1].toLowerCase();
    const mine = at.get(id);
    if (!mine) {
      const fresh = [...row];
      register.push(fresh);
      at.set(id, fresh);
      added.add(id);
      continue;
    }
    cols.forEach((name, i) => {
      if (KEPT.has(name) || !row[i] || (i === col("Availability") && onLoan.has(id))) return;
      if (name === "author" && row[i] === "Unknown") return; // the file had no author
      mine[i] = row[i];
    });
  }

  // Loans that come with the new books.
  const idByName = new Map<string, string>();
  current.issues.forEach((i) => idByName.set(groupKey(i.studentName), i.studentId));
  const usedIds = new Set(current.issues.map((i) => i.studentId.toLowerCase()));
  let borrower = current.issues.reduce((m, i) => Math.max(m, Number(/^BR-(\d+)$/i.exec(i.studentId)?.[1] ?? 0)), 0);
  let issues = current.issues;
  for (const loan of excel.issues) {
    if (loan.status !== "issued" || !added.has((loan.bookCopyId ?? "").toLowerCase())) continue;
    const name = groupKey(loan.studentName);
    let studentId = idByName.get(name);
    if (!studentId) {
      // "BR-007" numbers are made up per file, so they may already belong to someone else here.
      const madeUp = /^BR-\d+$/i.test(loan.studentId) && usedIds.has(loan.studentId.toLowerCase());
      studentId = madeUp ? `BR-${String(++borrower).padStart(3, "0")}` : loan.studentId;
      idByName.set(name, studentId);
      usedIds.add(studentId.toLowerCase());
    }
    const copy: BookIssue = { ...loan, id: nextIssueId(issues), studentId };
    issues = [copy, ...issues];
  }

  return fromSheet({
    register: [cols, ...register],
    loans: [headers(LOAN_COLUMNS), ...text(loanRows({ books: [...current.books, ...excel.books], issues }))],
  });
};

export interface UploadSummary {
  newBooks: number;
  updatedBooks: number;
  newLoans: number;
}

export const summarize = (before: LibraryData, after: LibraryData): UploadSummary => {
  const d = diffLibrary(before, after);
  const count = (list: RowChange[], isNew: boolean) => list.filter((c) => (c.key === null) === isNew).length;
  return { newBooks: count(d.copies, true), updatedBooks: count(d.copies, false), newLoans: count(d.loans, true) };
};
