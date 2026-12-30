/**
 * Issue service — creates and closes borrowing transactions in memory.
 * LibraryProvider runs them on the latest data and saves the result to the Google Sheet.
 */
import type { Book } from "../types/book.types";
import type {
  BookIssue,
  IssueFormErrors,
  IssueFormValues,
  IssueSortKey,
  IssuedFilter,
  ReturnFormValues,
  ReturnItem,
} from "../types/issue.types";
import { SHELF_CODE, SHELF_HINT, ServiceError, availableCopyIds } from "./book.service";
import { diffInDays, isValidISODate, todayISO } from "../utils/date";

export const emptyIssueForm = (): IssueFormValues => ({
  studentId: "",
  studentName: "",
  studentClass: "",
  studentPhone: "",
  items: [],
  issueDate: todayISO(),
  notes: "",
});

/** Active loans held by a student (case-insensitive ID match). */
export const activeLoansFor = (studentId: string, issues: BookIssue[]): BookIssue[] => {
  const id = studentId.trim().toLowerCase();
  if (!id) return [];
  return issues.filter((i) => i.status === "issued" && i.studentId.toLowerCase() === id);
};

export const validateIssueForm = (v: IssueFormValues, books: Book[], issues: BookIssue[]): IssueFormErrors => {
  const errors: IssueFormErrors = {};
  if (!v.studentId.trim()) errors.studentId = "Student ID is required.";
  if (!v.studentName.trim()) errors.studentName = "Student name is required.";
  if (v.studentPhone.trim() && !/^[+\d][\d\s-]{6,15}$/.test(v.studentPhone.trim()))
    errors.studentPhone = "Enter a valid phone number.";

  // Books
  if (v.items.length === 0) {
    errors.items = "Add at least one book.";
  } else {
    const ids = v.items.map((it) => it.bookId);
    const missing = v.items.find((it) => !books.some((b) => b.id === it.bookId));
    const noStock = v.items.find((it) => (books.find((b) => b.id === it.bookId)?.availableCopies ?? 0) <= 0);
    const held = activeLoansFor(v.studentId, issues);
    const alreadyHeld = v.items.find((it) => held.some((h) => h.bookId === it.bookId));
    if (missing) errors.items = `Book ${missing.bookId} no longer exists — remove it.`;
    else if (new Set(ids).size !== ids.length) errors.items = "The same title is listed twice.";
    else if (noStock) errors.items = `${books.find((b) => b.id === noStock.bookId)?.title} has no copies available.`;
    else if (alreadyHeld)
      errors.items = `${v.studentName || "This student"} already has ${books.find((b) => b.id === alreadyHeld.bookId)?.title} on loan.`;
  }

  if (!v.issueDate) errors.issueDate = "Issue date is required.";
  else if (!isValidISODate(v.issueDate)) errors.issueDate = "Enter a valid date.";
  return errors;
};

export const nextIssueId = (issues: BookIssue[]): string => {
  const max = issues.reduce((m, i) => Math.max(m, Number(i.id.replace(/\D/g, "")) || 0), 2000);
  return `ISS-${max + 1}`;
};

/** Creates one transaction per book (same student and dates) and reduces stock for each. */
export const createIssues = (
  books: Book[],
  issues: BookIssue[],
  v: IssueFormValues,
): { books: Book[]; issues: BookIssue[]; created: BookIssue[] } => {
  const errors = validateIssueForm(v, books, issues);
  if (Object.keys(errors).length) throw new ServiceError("Please fix the highlighted fields.", errors);

  let nextBooks = books;
  let nextIssues = issues;
  const created: BookIssue[] = [];

  for (const item of v.items) {
    const book = nextBooks.find((b) => b.id === item.bookId) as Book;
    const freeCopies = availableCopyIds(book, nextIssues);
    if (item.bookCopyId && !freeCopies.includes(item.bookCopyId))
      throw new ServiceError(`Copy ${item.bookCopyId} is already on loan.`, { items: `Copy ${item.bookCopyId} is already on loan.` });
    const copyId = item.bookCopyId || freeCopies[0];
    const issue: BookIssue = {
      id: nextIssueId(nextIssues),
      studentId: v.studentId.trim().toUpperCase(),
      studentName: v.studentName.trim(),
      studentClass: v.studentClass.trim() || undefined,
      studentPhone: v.studentPhone.trim() || undefined,
      bookId: book.id,
      bookCopyId: copyId,
      issueDate: v.issueDate,
      status: "issued",
      notes: v.notes.trim() || undefined,
      shelf: book.copies.find((c) => c.accNo === copyId)?.shelf,
    };
    created.push(issue);
    nextIssues = [issue, ...nextIssues];
    // The copy leaves its shelf while on loan.
    nextBooks = nextBooks.map((b) =>
      b.id === book.id
        ? {
            ...b,
            availableCopies: b.availableCopies - 1,
            copies: b.copies.map((c) => (c.accNo === copyId ? { ...c, shelf: undefined } : c)),
          }
        : b,
    );
  }
  return { books: nextBooks, issues: nextIssues, created };
};

/** Return row for a loan, with the shelf pre-filled from where the copy was issued. */
export const returnItemFor = (issue: BookIssue): ReturnItem => ({
  issueId: issue.id,
  returnCondition: "good",
  shelf: issue.shelf ?? "",
});

/** Closes one or more loans with a shared return date; each copy goes back on the shelf entered. */
export const returnIssues = (
  books: Book[],
  issues: BookIssue[],
  r: ReturnFormValues,
): { books: Book[]; issues: BookIssue[]; returned: BookIssue[] } => {
  if (r.items.length === 0) throw new ServiceError("Select at least one book to return.");
  if (!isValidISODate(r.returnDate)) throw new ServiceError("Enter a valid return date.");

  let nextBooks = books;
  let nextIssues = issues;
  const returned: BookIssue[] = [];

  for (const item of r.items) {
    const existing = nextIssues.find((i) => i.id === item.issueId);
    if (!existing) throw new ServiceError(`Transaction ${item.issueId} was not found.`);
    if (existing.status === "returned") throw new ServiceError(`${existing.id} has already been returned.`);
    if (diffInDays(existing.issueDate, r.returnDate) < 0)
      throw new ServiceError(`Return date can't be before the issue date of ${existing.id}.`);
    const shelf = (item.shelf ?? "").trim().toUpperCase() || undefined;
    if (shelf && !SHELF_CODE.test(shelf)) throw new ServiceError(`"${shelf}" is not a shelf code. ${SHELF_HINT}`);

    const issue: BookIssue = {
      ...existing,
      status: "returned",
      returnDate: r.returnDate,
      returnCondition: item.returnCondition,
      returnRemarks: r.returnRemarks.trim() || undefined,
    };
    returned.push(issue);
    nextIssues = nextIssues.map((i) => (i.id === issue.id ? issue : i));
    nextBooks = nextBooks.map((b) =>
      b.id === existing.bookId
        ? {
            ...b,
            availableCopies: Math.min(b.totalCopies, b.availableCopies + 1),
            copies: b.copies.map((c) => (c.accNo === existing.bookCopyId ? { ...c, shelf } : c)),
          }
        : b,
    );
  }
  return { books: nextBooks, issues: nextIssues, returned };
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export const searchIssues = (
  issues: BookIssue[],
  books: Book[],
  q: { keyword: string; filter: IssuedFilter; sort: IssueSortKey; dir: "asc" | "desc" },
): BookIssue[] => {
  const kw = q.keyword.trim().toLowerCase();
  const titleOf = (id: string) => books.find((b) => b.id === id)?.title.toLowerCase() ?? "";
  const out = issues.filter((i) => {
    if (q.filter === "returned" && i.status !== "returned") return false;
    if (q.filter !== "returned" && i.status === "returned") return false;
    if (!kw) return true;
    return (
      i.id.toLowerCase().includes(kw) ||
      (i.bookCopyId ?? "").toLowerCase().includes(kw) ||
      i.studentId.toLowerCase().includes(kw) ||
      i.studentName.toLowerCase().includes(kw) ||
      titleOf(i.bookId).includes(kw)
    );
  });
  const m = q.dir === "asc" ? 1 : -1;
  // Numeric-aware, case-insensitive: "17CS2" sorts before "17CS10", "ravi" next to "Ravi".
  return [...out].sort((a, b) => collator.compare(a[q.sort], b[q.sort]) * m || collator.compare(a.id, b.id) * m);
};
