import { useCallback, useState } from "react";
import { useLibrary } from "../context/LibraryContext";
import { useToast } from "../context/ToastContext";
import type { BookIssue, ReturnFormValues } from "../types/issue.types";

/**
 * Shared return flow used by the Issued Books table and the Issue / Return page.
 * Works for a single loan or several loans returned together.
 */
export const useReturnBook = (onReturned?: (ids: string[]) => void) => {
  const { returnBooks, getBook } = useLibrary();
  const notify = useToast();
  const [targets, setTargets] = useState<BookIssue[]>([]);

  const open = useCallback((issues: BookIssue | BookIssue[]) => {
    setTargets(Array.isArray(issues) ? issues.filter((i) => i.status === "issued") : [issues]);
  }, []);
  const close = useCallback(() => setTargets([]), []);

  /** Rejects when it can't be saved so the dialog can show the message inline. */
  const confirm = useCallback(
    async (values: ReturnFormValues) => {
      const results = await returnBooks(values);
      const students = [...new Set(results.map((r) => r.studentName))].join(", ");
      const what =
        results.length === 1 ? getBook(results[0].bookId)?.title ?? results[0].bookId : `${results.length} books`;
      notify(
        "success",
        results.length === 1 ? "Book returned" : `${results.length} books returned`,
        `${what} from ${students} is back in the library.`,
      );
      onReturned?.(results.map((r) => r.id));
      setTargets([]);
    },
    [returnBooks, getBook, notify, onReturned],
  );

  return { targets, open, close, confirm };
};
