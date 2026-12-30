import { useEffect, useState } from "react";
import type { Book } from "../../types/book.types";
import type { BookIssue, ReturnCondition, ReturnFormValues, ReturnItem } from "../../types/issue.types";
import { returnItemFor } from "../../services/issue.service";
import { Banner, Button, Field, FieldError, FormGrid, Input, Label, Required, Select, TextArea } from "../../styles/ui";
import { diffInDays, formatDate } from "../../utils/date";
import { BookCover } from "../common/BookCover";
import { Icon } from "../common/Icon";
import { Modal } from "../common/Modal";
import { ReturnHead, ReturnList, ReturnRow } from "./issues.styles";

interface ReturnBookDialogProps {
  /** Loans being returned together (empty = closed). */
  issues: BookIssue[];
  books: Book[];
  today: string;
  onCancel: () => void;
  /** Should reject on failure; the message is shown inline. */
  onConfirm: (values: ReturnFormValues) => Promise<void>;
}

const CONDITIONS: { value: ReturnCondition; label: string }[] = [
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair – minor wear" },
  { value: "damaged", label: "Damaged" },
  { value: "lost", label: "Lost" },
];

/**
 * Return one or many books in one step. The return date and remarks are shared;
 * condition and the shelf it goes back on are recorded per book.
 */
export const ReturnBookDialog = ({ issues, books, today, onCancel, onConfirm }: ReturnBookDialogProps) => {
  const [returnDate, setReturnDate] = useState(today);
  const [remarks, setRemarks] = useState("");
  const [items, setItems] = useState<ReturnItem[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const key = issues.map((i) => i.id).join(",");
  useEffect(() => {
    setReturnDate(today);
    setRemarks("");
    setItems(issues.map((i) => returnItemFor(i)));
    setError("");
    // Reset only when a different set of loans is opened.
  }, [key, today]);

  if (issues.length === 0) return null;

  const latestIssue = issues.reduce((m, i) => (i.issueDate > m ? i.issueDate : m), issues[0].issueDate);
  const beforeIssue = !!returnDate && diffInDays(latestIssue, returnDate) < 0;
  const students = [...new Set(issues.map((i) => `${i.studentName} (${i.studentId})`))];
  const count = issues.length;
  const bookOf = (id: string) => books.find((b) => b.id === id);

  const changeDate = (d: string) => {
    setReturnDate(d);
    setError("");
  };

  const patch = (id: string, change: Partial<ReturnItem>) =>
    setItems((prev) => prev.map((it) => (it.issueId === id ? { ...it, ...change } : it)));

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      await onConfirm({ returnDate, returnRemarks: remarks, items });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      width={count > 1 ? 760 : 620}
      title={count > 1 ? `Return ${count} books` : "Return book"}
      subtitle={students.length === 1 ? `Borrowed by ${students[0]}` : `${students.length} students`}
      onClose={onCancel}
      footer={
        <>
          <Button type="button" $variant="secondary" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" $variant="success" onClick={submit} disabled={saving || !returnDate || beforeIssue}>
            <Icon name="return" />
            {saving ? "Saving…" : `Confirm return${count > 1 ? ` of ${count} books` : ""}`}
          </Button>
        </>
      }
    >
      <FormGrid>
        <Field>
          <Label htmlFor="ret-date">
            Return date<Required>*</Required>
          </Label>
          <Input
            id="ret-date"
            type="date"
            value={returnDate}
            min={latestIssue}
            $invalid={beforeIssue}
            onChange={(e) => changeDate(e.target.value)}
          />
          {beforeIssue && <FieldError>Can't be before an issue date ({formatDate(latestIssue)}).</FieldError>}
        </Field>
        <Field>
          <Label htmlFor="ret-remarks">Remarks</Label>
          <TextArea
            id="ret-remarks"
            rows={1}
            value={remarks}
            placeholder="Applies to all books in this return"
            onChange={(e) => setRemarks(e.target.value)}
          />
        </Field>
      </FormGrid>

      <ReturnHead>
        <span>Book</span>
        <span>Condition</span>
        <span>Shelf</span>
      </ReturnHead>
      <ReturnList>
        {issues.map((i) => {
          const b = bookOf(i.bookId);
          const item = items.find((it) => it.issueId === i.id);
          return (
            <ReturnRow key={i.id}>
              {b ? <BookCover book={b} /> : <span />}
              <div>
                <strong>{b?.title ?? i.bookId}</strong>
                <small>
                  {i.bookCopyId ?? i.bookId} · {i.id} · issued {formatDate(i.issueDate)}
                </small>
              </div>
              <Select
                aria-label={`Condition of ${b?.title ?? i.bookId}`}
                value={item?.returnCondition ?? "good"}
                onChange={(e) => patch(i.id, { returnCondition: e.target.value as ReturnCondition })}
              >
                {CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Input
                aria-label={`Shelf for ${b?.title ?? i.bookId}`}
                placeholder="e.g. CWA3-1"
                title={i.shelf ? `Was on shelf ${i.shelf} when issued` : "Shelf to put this book back on"}
                value={item?.shelf ?? ""}
                onChange={(e) => patch(i.id, { shelf: e.target.value })}
              />
            </ReturnRow>
          );
        })}
      </ReturnList>


      {error && (
        <Banner $tone="danger">
          <Icon name="alert" />
          <div>{error}</div>
        </Banner>
      )}
    </Modal>
  );
};
