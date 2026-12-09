/**
 * Library data <-> Excel workbook.
 *
 * The workbook's first sheet keeps the original register layout (one row per copy:
 * sl, accno, title, author, price, page, …, Availability, issuename, issuedate) so it stays
 * readable in Excel. A second "Loans" sheet keeps the full issue / return history that the
 * register layout can't hold. Files without a Loans sheet (like the original sample) are
 * read from the register columns alone.
 *
 * When Supabase is connected, replace the load / save functions with queries that return
 * and accept the same LibraryData shape.
 */
import type { Book, BookCopy } from "../types/book.types";
import type { BookIssue, ReturnCondition } from "../types/issue.types";
import { isValidISODate, todayISO } from "../utils/date";
import { readXlsxSheets, type XlsxSheet } from "../utils/xlsx";
import { writeXlsxBook, type CellValue, type XlsxSheetData } from "../utils/xlsxWriter";
import { groupKey, reconcileAvailability } from "./book.service";

export interface LibraryData {
  books: Book[];
  issues: BookIssue[];
}

const SAMPLE_URL = `${import.meta.env.BASE_URL}LibraryData.xlsx`;
export const LOANS_SHEET = "Loans";

/** Shelf codes look like "CWA3-1", "GA26-4", "A16-2", "NONA-5". Anything else in that column is a status note. */
const SHELF_CODE = /^[A-Z]+\d*-\d+$/i;

const pad = (n: number) => String(n).padStart(2, "0");

/** "34149.0" -> "34149" */
const cleanNumber = (v: string) => v.replace(/\.0+$/, "");

/** "120.0" -> "120", "$4.50" stays as is. */
const toPrice = (v: string) => {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : v;
};

/** Excel date serials ("43778"), typed dates ("18-6-2019") and ISO dates -> YYYY-MM-DD. */
const toISO = (v: string): string | undefined => {
  if (!v) return undefined;
  if (/^\d{4,5}(\.\d+)?$/.test(v)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86_400_000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  if (isValidISODate(v)) return v;
  const m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (!m) return undefined;
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const iso = `${year}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidISODate(iso) ? iso : undefined;
};

/** YYYY-MM-DD -> DD-MM-YYYY, the register's own date style. */
const toSheetDate = (iso?: string) => {
  if (!iso) return undefined;
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
};

/** Plain numbers go in as numbers (so Excel can sort / sum them); anything else as text. */
const num = (v?: string): CellValue => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v);

const mostCommon = (values: (string | undefined)[]) => {
  const counts = new Map<string, number>();
  values.forEach((v) => v && counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/** Header-name lookup, case-insensitive, so re-ordered columns still work. */
const headerIndex = (header: string[]) => {
  const col: Record<string, number> = {};
  header.forEach((h, i) => {
    const key = h.trim().toLowerCase();
    if (key && col[key] === undefined) col[key] = i;
  });
  return (row: string[], name: string) => (col[name] === undefined ? "" : (row[col[name]] ?? "").trim());
};

const CONDITIONS: ReturnCondition[] = ["good", "fair", "damaged", "lost"];

/**
 * Reads the register sheet (one row = one copy; same title + author = one Book).
 * Loans come from the Loans sheet when given, otherwise from the issuename / issuedate columns.
 */
export const parseLibrarySheet = (rows: string[][], today = todayISO(), loanRows?: string[][]): LibraryData => {
  const [header = [], ...body] = rows;
  const get = headerIndex(header);
  if (!header.some((h) => h.trim().toLowerCase() === "title")) throw new Error('The spreadsheet has no "title" column');

  const books = new Map<string, Book>();
  const copyIndex = new Map<string, { book: Book; copy: BookCopy }>();
  const borrowerIds = new Map<string, string>();
  const issues: BookIssue[] = [];

  for (const row of body) {
    const title = get(row, "title");
    if (!title) continue;
    const author = get(row, "author") || "Unknown";

    const key = `${groupKey(title)}|${groupKey(author)}`;
    let book = books.get(key);
    if (!book) {
      book = { id: `BK-${1001 + books.size}`, title, author, copies: [], totalCopies: 0, availableCopies: 0 };
      books.set(key, book);
    }
    book.publisher ??= get(row, "publisher") || undefined;
    book.edition ??= get(row, "edition") || undefined;
    book.isbn ??= get(row, "isbn") || undefined;
    const year = Number(cleanNumber(get(row, "publish_year")));
    if (!book.publicationYear && Number.isInteger(year) && year > 999) book.publicationYear = year;

    const location = get(row, "availability");
    const isShelf = SHELF_CODE.test(location);
    const copy: BookCopy = {
      accNo: cleanNumber(get(row, "accno")) || `${book.id}-${book.copies.length + 1}`,
      shelf: isShelf ? location.toUpperCase() : undefined,
      price: toPrice(get(row, "price") || get(row, "currency")),
      withdrawnReason: location && !isShelf ? location : undefined,
      purchaseDate: toISO(get(row, "purchase_date")),
      remarks: get(row, "remarks") || undefined,
      registerPage: cleanNumber(get(row, "page")) || undefined,
      serial: cleanNumber(get(row, "sl")) || undefined,
      addedAt: get(row, "added_at") || undefined,
    };
    book.copies.push(copy);
    copyIndex.set(copy.accNo.toLowerCase(), { book, copy });

    // Register-only files: derive active loans from issuename / issuedate.
    const borrower = get(row, "issuename");
    if (!loanRows && borrower && !copy.withdrawnReason) {
      // Remember the shelf on the loan; the copy itself is off the shelf while issued.
      const shelf = copy.shelf;
      copy.shelf = undefined;
      const bKey = groupKey(borrower);
      if (!borrowerIds.has(bKey)) borrowerIds.set(bKey, `BR-${String(borrowerIds.size + 1).padStart(3, "0")}`);
      const issued = toISO(get(row, "issuedate"));
      issues.push({
        id: `ISS-${2001 + issues.length}`,
        studentId: borrowerIds.get(bKey) as string,
        studentName: borrower,
        bookId: book.id,
        bookCopyId: copy.accNo,
        shelf,
        issueDate: issued ?? today,
        status: "issued",
        notes: issued ? undefined : "Issue date not recorded in the spreadsheet — set to the day it was loaded.",
      });
    }
  }

  if (loanRows) {
    const [loanHeader = [], ...loanBody] = loanRows;
    const lget = headerIndex(loanHeader);
    const onLoan = new Set<string>();
    for (const row of loanBody) {
      const found = copyIndex.get(cleanNumber(lget(row, "accno")).toLowerCase());
      if (!found) continue; // copy no longer in the register
      const returned = lget(row, "status").toLowerCase() === "returned";
      if (!returned && (found.copy.withdrawnReason || onLoan.has(found.copy.accNo))) continue;
      if (!returned) {
        onLoan.add(found.copy.accNo);
        found.copy.shelf = undefined;
      }
      const condition = lget(row, "condition").toLowerCase() as ReturnCondition;
      issues.push({
        id: lget(row, "issue_id") || `ISS-${2001 + issues.length}`,
        studentId: lget(row, "borrower_id") || lget(row, "borrower_name") || "—",
        studentName: lget(row, "borrower_name") || lget(row, "borrower_id") || "—",
        studentClass: lget(row, "class") || undefined,
        studentPhone: lget(row, "phone") || undefined,
        bookId: found.book.id,
        bookCopyId: found.copy.accNo,
        issueDate: toISO(lget(row, "issue_date")) ?? today,
        status: returned ? "returned" : "issued",
        returnDate: returned ? toISO(lget(row, "return_date")) : undefined,
        returnCondition: returned && CONDITIONS.includes(condition) ? condition : undefined,
        returnRemarks: lget(row, "return_remarks") || undefined,
        notes: lget(row, "notes") || undefined,
        shelf: lget(row, "shelf_when_issued").toUpperCase() || undefined,
      });
    }
  }

  const list = [...books.values()].map((b) => ({ ...b, shelfNumber: mostCommon(b.copies.map((c) => c.shelf)) }));
  return { books: reconcileAvailability(list, issues), issues };
};

/** Picks the register sheet (first non-Loans sheet) and the Loans sheet, if present. */
export const parseLibraryWorkbook = (sheets: XlsxSheet[], today = todayISO()): LibraryData => {
  const isLoans = (s: XlsxSheet) => s.name.trim().toLowerCase() === LOANS_SHEET.toLowerCase();
  const register = sheets.find((s) => !isLoans(s));
  if (!register) throw new Error("The workbook has no book register sheet.");
  return parseLibrarySheet(register.rows, today, sheets.find(isLoans)?.rows);
};

/** Reads library data from an .xlsx file's bytes. */
export const readLibraryFile = async (buf: ArrayBuffer): Promise<LibraryData> =>
  parseLibraryWorkbook(await readXlsxSheets(buf));

/* ---------- writing ---------- */

const REGISTER_COLUMNS = [
  { header: "sl", width: 7 },
  { header: "accno", width: 9 },
  { header: "title", width: 48 },
  { header: "author", width: 26 },
  { header: "price", width: 8 },
  { header: "page", width: 7 },
  { header: "currency", width: 9 },
  { header: "purchase_date", width: 13 },
  { header: "publisher", width: 20 },
  { header: "publish_year", width: 11 },
  { header: "remarks", width: 30 },
  { header: "Availability", width: 14 },
  { header: "issuename", width: 26 },
  { header: "issuedate", width: 11 },
  { header: "edition", width: 9 },
  { header: "isbn", width: 16 },
  { header: "added_at", width: 22 },
];

const LOAN_COLUMNS = [
  { header: "issue_id", width: 10 },
  { header: "accno", width: 9 },
  { header: "title", width: 40 },
  { header: "borrower_id", width: 12 },
  { header: "borrower_name", width: 26 },
  { header: "class", width: 20 },
  { header: "phone", width: 14 },
  { header: "issue_date", width: 11 },
  { header: "status", width: 10 },
  { header: "return_date", width: 11 },
  { header: "condition", width: 10 },
  { header: "return_remarks", width: 26 },
  { header: "notes", width: 30 },
  { header: "shelf_when_issued", width: 17 },
];

/**
 * Builds the workbook (register sheet + Loans sheet) for the current library state.
 * Pass `onlyCopies` (accession numbers) to write just those copies and their loans —
 * used by the All Books download so a filtered file keeps the same layout.
 */
export const writeLibraryFile = (data: LibraryData, onlyCopies?: ReadonlySet<string>): Promise<Blob> => {
  const keep = (accNo?: string) => !onlyCopies || (!!accNo && onlyCopies.has(accNo));
  const active = new Map<string, BookIssue>();
  data.issues.forEach((i) => i.status === "issued" && i.bookCopyId && active.set(i.bookCopyId, i));
  const titleOf = new Map(data.books.map((b) => [b.id, b.title]));

  const register: XlsxSheetData = {
    name: "data",
    columns: REGISTER_COLUMNS,
    rows: data.books.flatMap((b) =>
      b.copies.filter((c) => keep(c.accNo)).map((c) => {
        const loan = c.withdrawnReason ? undefined : active.get(c.accNo);
        return [
          num(c.serial),
          num(c.accNo),
          b.title,
          b.author,
          num(c.price),
          num(c.registerPage),
          undefined,
          toSheetDate(c.purchaseDate),
          b.publisher,
          b.publicationYear,
          c.remarks,
          c.withdrawnReason ?? c.shelf,
          loan?.studentName,
          toSheetDate(loan?.issueDate),
          b.edition,
          b.isbn,
          c.addedAt,
        ];
      }),
    ),
  };

  const loans: XlsxSheetData = {
    name: LOANS_SHEET,
    columns: LOAN_COLUMNS,
    rows: data.issues.filter((i) => keep(i.bookCopyId)).map((i) => [
      i.id,
      num(i.bookCopyId),
      titleOf.get(i.bookId),
      i.studentId,
      i.studentName,
      i.studentClass,
      i.studentPhone,
      toSheetDate(i.issueDate),
      i.status,
      toSheetDate(i.returnDate),
      i.returnCondition,
      i.returnRemarks,
      i.notes,
      i.shelf,
    ]),
  };

  return writeXlsxBook([register, loans]);
};

/* ---------- sample data ---------- */

let cache: Promise<LibraryData> | null = null;

/** Downloads and parses the sample spreadsheet shipped with the site (once per page load). */
export const loadLibraryData = (): Promise<LibraryData> => {
  cache ??= fetch(SAMPLE_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Couldn't download the book list (HTTP ${res.status}).`);
      return res.arrayBuffer();
    })
    .then(readLibraryFile)
    .catch((e) => {
      cache = null; // allow a retry
      throw e;
    });
  return cache;
};
