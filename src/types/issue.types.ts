/** A loan is either still out ("issued") or closed ("returned"). There are no due dates. */
export type IssueStatus = "issued" | "returned";

export type ReturnCondition = "good" | "fair" | "damaged" | "lost";

/** A single borrowing event. */
export interface BookIssue {
  id: string;
  studentId: string;
  studentName: string;
  studentClass?: string;
  studentPhone?: string;
  bookId: string;
  bookCopyId?: string;
  issueDate: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  status: IssueStatus;
  notes?: string;
  returnCondition?: ReturnCondition;
  returnRemarks?: string;
  /** Shelf the copy was on when it was issued (its shelf is cleared while on loan). */
  shelf?: string;
}

/** "all" = every outstanding loan; "returned" = closed loans. */
export type IssuedFilter = "all" | "returned";

export type IssueSortKey = "issueDate" | "studentId" | "studentName";

/** One book in a multi-book issue. */
export interface IssueItem {
  bookId: string;
  /** Empty = auto-assign the next free copy. */
  bookCopyId: string;
}

/** A single issue session: one student, one or more books, one issue date. */
export interface IssueFormValues {
  studentId: string;
  studentName: string;
  studentClass: string;
  studentPhone: string;
  items: IssueItem[];
  issueDate: string;
  notes: string;
}

export type IssueFormErrors = Partial<Record<keyof IssueFormValues, string>>;

/** Per-book details captured when returning. */
export interface ReturnItem {
  issueId: string;
  returnCondition: ReturnCondition;
  /** Shelf to put the copy back on. */
  shelf: string;
}

/** A single return session: one or more loans, shared return date and remarks. */
export interface ReturnFormValues {
  returnDate: string;
  returnRemarks: string;
  items: ReturnItem[];
}
