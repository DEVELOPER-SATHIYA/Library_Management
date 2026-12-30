import { useMemo, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import type { Book } from "../../types/book.types";
import type { BookIssue, IssueFormErrors, IssueFormValues, IssueItem } from "../../types/issue.types";
import { availableCopyIds } from "../../services/book.service";
import { activeLoansFor, emptyIssueForm, validateIssueForm } from "../../services/issue.service";
import {
  Banner,
  Button,
  DetailList,
  Field,
  FieldError,
  FieldHint,
  FormActions,
  FormGrid,
  FormSection,
  IconButton,
  Input,
  Label,
  Mono,
  Required,
  SectionHint,
  Select,
  TextArea,
} from "../../styles/ui";
import { formatDate } from "../../utils/date";
import { BookCover } from "../common/BookCover";
import { LoanStatusBadge } from "../common/badges";
import { Icon } from "../common/Icon";
import {
  BookPicker,
  CartCount,
  CartEmpty,
  CartItem,
  CartList,
  HeldLoans,
  SearchCombo,
  SuggestItem,
  SuggestList,
  SuggestNote,
  Step,
  Steps,
  Summary,
  SummaryBox,
  SummaryGrid,
} from "./issues.styles";

interface IssueBookFormProps {
  books: Book[];
  issues: BookIssue[];
  initialBookId?: string;
  /** Rejects when the loans can't be saved. */
  onConfirm: (values: IssueFormValues) => Promise<BookIssue[]>;
  onDone: (issues: BookIssue[]) => void;
}

type FieldKey = keyof IssueFormValues;

const initialItems = (books: Book[], bookId?: string): IssueItem[] =>
  bookId && books.some((b) => b.id === bookId && b.availableCopies > 0) ? [{ bookId, bookCopyId: "" }] : [];

/**
 * Issue one or more books to a single student in one transaction.
 * Each book becomes its own loan record (same student, dates and notes).
 */
export const IssueBookForm = ({ books, issues, initialBookId, onConfirm, onDone }: IssueBookFormProps) => {
  const [values, setValues] = useState<IssueFormValues>(() => ({
    ...emptyIssueForm(),
    items: initialItems(books, initialBookId),
  }));
  const [step, setStep] = useState<"form" | "summary">("form");
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  // A field shows errors once it has been edited and left (or after submit), so an
  // untouched field doesn't jump the layout on blur.
  const [dirty, setDirty] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<IssueFormErrors>({});
  const [bookQuery, setBookQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const errors = useMemo(() => validateIssueForm(values, books, issues), [values, books, issues]);
  const errorFor = (k: FieldKey) => serverErrors[k] ?? ((touched[k] || submitted) && errors[k] ? errors[k] : undefined);

  // Students seen in earlier transactions — a stand-in for the future student database.
  const knownStudents = useMemo(() => {
    const map = new Map<string, BookIssue>();
    issues.forEach((i) => map.has(i.studentId) || map.set(i.studentId, i));
    return [...map.values()];
  }, [issues]);

  const held = useMemo(() => activeLoansFor(values.studentId, issues), [values.studentId, issues]);

  const bookOf = (id: string) => books.find((b) => b.id === id);
  const inCart = new Set(values.items.map((i) => i.bookId));
  const heldIds = new Set(held.map((h) => h.bookId));

  /** Free copy whose Book ID (accession number) matches the search, if any — exact match first. */
  const copyMatch = (b: Book, q: string) => {
    if (!q) return undefined;
    const free = availableCopyIds(b, issues);
    return free.find((a) => a.toLowerCase() === q) ?? free.find((a) => a.toLowerCase().includes(q));
  };

  const issuable = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    return books
      .filter((b) => b.availableCopies > 0 && !inCart.has(b.id) && !heldIds.has(b.id))
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          !!copyMatch(b, q) ||
          (b.isbn ?? "").replace(/-/g, "").includes(q.replace(/-/g, "")),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [books, issues, bookQuery, values.items, held]);

  /* ---------- field handlers ---------- */
  const set = (k: Exclude<FieldKey, "items">) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setDirty((d) => ({ ...d, [k]: true }));
    if (e.target.type === "date") setTouched((t) => ({ ...t, [k]: true }));
    setServerErrors((s) => ({ ...s, [k]: undefined }));
    setValues((v) => {
      const next = { ...v, [k]: value };
      if (k === "studentId") {
        const match = knownStudents.find((s) => s.studentId.toLowerCase() === value.trim().toLowerCase());
        if (match && !v.studentName) {
          next.studentName = match.studentName;
          next.studentClass = match.studentClass ?? "";
          next.studentPhone = match.studentPhone ?? "";
        }
      }
      return next;
    });
  };
  const blur = (k: FieldKey) => () => dirty[k] && setTouched((t) => ({ ...t, [k]: true }));
  const err = (k: FieldKey) => errorFor(k) && <FieldError role="alert">{errorFor(k)}</FieldError>;

  const updateItems = (fn: (items: IssueItem[]) => IssueItem[]) => {
    setValues((v) => ({ ...v, items: fn(v.items) }));
    setTouched((t) => ({ ...t, items: true }));
    setServerErrors((s) => ({ ...s, items: undefined }));
  };
  const addBook = (bookId: string) => {
    const b = bookId ? bookOf(bookId) : undefined;
    if (!b) return;
    // Searched by Book ID? Issue that exact copy.
    const copy = copyMatch(b, bookQuery.trim().toLowerCase()) ?? "";
    updateItems((items) => (items.some((i) => i.bookId === bookId) ? items : [...items, { bookId, bookCopyId: copy }]));
    setBookQuery("");
    setPickerOpen(false);
    setActiveIdx(0);
  };

  const SHOWN = 50;
  const shown = issuable.slice(0, SHOWN);
  const onPickerKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setPickerOpen(true);
      if (shown.length)
        setActiveIdx((i) => (e.key === "ArrowDown" ? (i + 1) % shown.length : (i - 1 + shown.length) % shown.length));
    } else if (e.key === "Enter") {
      // Never submit the whole form from the search box.
      e.preventDefault();
      if (pickerOpen && shown[activeIdx]) addBook(shown[activeIdx].id);
    } else if (e.key === "Escape" && pickerOpen) {
      e.preventDefault();
      setPickerOpen(false);
    }
  };
  const removeBook = (bookId: string) => updateItems((items) => items.filter((i) => i.bookId !== bookId));
  const setCopy = (bookId: string, copy: string) =>
    updateItems((items) => items.map((i) => (i.bookId === bookId ? { ...i, bookCopyId: copy } : i)));

  /* ---------- submit ---------- */
  const clearAll = () => {
    setValues(emptyIssueForm());
    setTouched({});
    setDirty({});
    setSubmitted(false);
    setServerErrors({});
    setBookQuery("");
  };

  const review = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const keys = Object.keys(errors);
    if (keys.length) {
      document.getElementById(keys[0] === "items" ? "iss-bookSearch" : `iss-${keys[0]}`)?.focus();
      return;
    }
    setError("");
    setStep("summary");
  };

  const confirm = async () => {
    setSaving(true);
    try {
      const created = await onConfirm(values);
      onDone(created);
      clearAll();
      setStep("form");
    } catch (e) {
      const fe = (e as { fieldErrors?: IssueFormErrors }).fieldErrors;
      if (fe) setServerErrors(fe);
      setError(e instanceof Error ? e.message : "Could not issue the books.");
      setStep("form");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    clearAll();
    setError("");
  };

  const count = values.items.length;
  const booksLabel = `${count} book${count === 1 ? "" : "s"}`;

  const steps = (
    <Steps aria-label="Progress">
      <Step $state={step === "form" ? "active" : "done"}>
        <span>{step === "form" ? 1 : <Icon name="check" size={13} />}</span>Enter details
      </Step>
      <Step $state={step === "summary" ? "active" : "todo"}>
        <span>2</span>Review &amp; confirm
      </Step>
    </Steps>
  );

  /* ---------- step 2: summary ---------- */
  if (step === "summary") {
    return (
      <Summary>
        {steps}
        <Banner $tone="info">
          <Icon name="info" />
          <div>
            Check the details below. Confirming creates {count === 1 ? "one loan record" : `${count} loan records`} and
            reduces each book's available copies by one.
          </div>
        </Banner>
        <SummaryGrid>
          <SummaryBox>
            <h3>Borrower</h3>
            <DetailList>
              <div>
                <dt>Student</dt>
                <dd>
                  {values.studentName} ({values.studentId.toUpperCase()})
                </dd>
              </div>
              <div>
                <dt>Class / Department</dt>
                <dd>{values.studentClass || "—"}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{values.studentPhone || "—"}</dd>
              </div>
              <div>
                <dt>Books held after this issue</dt>
                <dd>{held.length + count}</dd>
              </div>
            </DetailList>
          </SummaryBox>
          <SummaryBox>
            <h3>Loan</h3>
            <DetailList>
              <div>
                <dt>Issue date</dt>
                <dd>{formatDate(values.issueDate)}</dd>
              </div>
              <div>
                <dt>Books</dt>
                <dd>{booksLabel}</dd>
              </div>
              {values.notes && (
                <div>
                  <dt>Notes</dt>
                  <dd>{values.notes}</dd>
                </div>
              )}
            </DetailList>
          </SummaryBox>
        </SummaryGrid>

        <SummaryBox>
          <h3>Books to issue ({count})</h3>
          <CartList>
            {values.items.map((it) => {
              const b = bookOf(it.bookId);
              if (!b) return null;
              const copy = it.bookCopyId || availableCopyIds(b, issues)[0];
              return (
                <CartItem key={it.bookId}>
                  <BookCover book={b} />
                  <div>
                    <strong>{b.title}</strong>
                    <small>
                      {b.author} · copy <Mono>{copy}</Mono>
                      {!it.bookCopyId && " (auto-assigned)"}
                    </small>
                  </div>
                  <small>
                    {b.availableCopies - 1} of {b.totalCopies} left
                  </small>
                </CartItem>
              );
            })}
          </CartList>
        </SummaryBox>

        <FormActions>
          <Button type="button" $variant="secondary" disabled={saving} onClick={() => setStep("form")}>
            <Icon name="chevronLeft" />
            Back to edit
          </Button>
          <Button type="button" $variant="success" disabled={saving} onClick={confirm}>
            <Icon name="check" />
            {saving ? "Saving…" : `Confirm & issue ${booksLabel}`}
          </Button>
        </FormActions>
      </Summary>
    );
  }

  /* ---------- step 1: form ---------- */
  return (
    <form onSubmit={review} noValidate>
      {steps}
      {error && (
        <Banner $tone="danger">
          <Icon name="alert" />
          <div>{error}</div>
        </Banner>
      )}

      <FormSection>
        <legend>Books</legend>
        <BookPicker>
          <SearchCombo>
            <Input
              id="iss-bookSearch"
              type="search"
              role="combobox"
              aria-expanded={pickerOpen}
              aria-controls="iss-bookResults"
              aria-autocomplete="list"
              aria-activedescendant={pickerOpen && shown[activeIdx] ? `iss-opt-${shown[activeIdx].id}` : undefined}
              aria-label="Search books to add"
              autoComplete="off"
              placeholder={`Search by Book ID, title, author or ISBN… (${issuable.length} available)`}
              $invalid={!!errorFor("items")}
              value={bookQuery}
              onChange={(e) => {
                setBookQuery(e.target.value);
                setPickerOpen(true);
                setActiveIdx(0);
              }}
              onFocus={() => setPickerOpen(true)}
              onClick={() => setPickerOpen(true)}
              onBlur={() => setPickerOpen(false)}
              onKeyDown={onPickerKey}
            />
            {pickerOpen && (
              <SuggestList id="iss-bookResults" role="listbox" aria-label="Matching books">
                {shown.length === 0 ? (
                  <SuggestNote>No matching books with an available copy.</SuggestNote>
                ) : (
                  shown.map((b, idx) => {
                    const match = copyMatch(b, bookQuery.trim().toLowerCase());
                    const shelf = match ? b.copies.find((c) => c.accNo === match)?.shelf : undefined;
                    return (
                      <SuggestItem
                        key={b.id}
                        id={`iss-opt-${b.id}`}
                        role="option"
                        aria-selected={idx === activeIdx}
                        $active={idx === activeIdx}
                        // Keep focus in the search box so the list doesn't close before the click lands.
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => addBook(b.id)}
                      >
                        <BookCover book={b} />
                        <div>
                          <strong>{b.title}</strong>
                          <small>
                            {match ? `Book ID ${match}${shelf ? ` · Shelf ${shelf}` : ""} · ` : ""}
                            {b.author} · {b.availableCopies} of {b.totalCopies} available
                          </small>
                        </div>
                      </SuggestItem>
                    );
                  })
                )}
                {issuable.length > SHOWN && (
                  <SuggestNote>
                    Showing {SHOWN} of {issuable.length} — keep typing to narrow the list.
                  </SuggestNote>
                )}
              </SuggestList>
            )}
          </SearchCombo>

          {count === 0 ? (
            <CartEmpty $invalid={!!errorFor("items")}>
              <Icon name="books" size={20} />
              No books added yet — search above and pick a book.
            </CartEmpty>
          ) : (
            <>
              <CartCount>
                <strong>{booksLabel}</strong> selected
              </CartCount>
              <CartList>
                {values.items.map((it, idx) => {
                  const b = bookOf(it.bookId);
                  if (!b) return null;
                  const copies = availableCopyIds(b, issues);
                  return (
                    <CartItem key={it.bookId}>
                      <BookCover book={b} />
                      <div>
                        <strong>
                          {idx + 1}. {b.title}
                        </strong>
                        <small>
                          {b.author} · {b.availableCopies} available
                          {(() => {
                            const shelf = b.copies.find((c) => c.accNo === it.bookCopyId)?.shelf;
                            return shelf ? ` · Shelf ${shelf}` : "";
                          })()}
                        </small>
                      </div>
                      <Select
                        aria-label={`Copy of ${b.title}`}
                        value={it.bookCopyId}
                        onChange={(e) => setCopy(b.id, e.target.value)}
                      >
                        <option value="">Auto-assign copy</option>
                        {copies.map((c) => {
                          const shelf = b.copies.find((x) => x.accNo === c)?.shelf;
                          return (
                            <option key={c} value={c}>
                              Book ID {c}
                              {shelf ? ` · Shelf ${shelf}` : ""}
                            </option>
                          );
                        })}
                      </Select>
                      <IconButton
                        type="button"
                        $tone="danger"
                        title="Remove"
                        aria-label={`Remove ${b.title}`}
                        onClick={() => removeBook(b.id)}
                      >
                        <Icon name="x" />
                      </IconButton>
                    </CartItem>
                  );
                })}
              </CartList>
            </>
          )}
          {err("items")}
        </BookPicker>
      </FormSection>

      <FormSection>
        <legend>Borrower information</legend>
        <SectionHint>Entered manually for now — will be looked up from the student database later.</SectionHint>
        <FormGrid>
          <Field>
            <Label htmlFor="iss-studentId">
              Student ID<Required>*</Required>
            </Label>
            <Input
              id="iss-studentId"
              list="known-students"
              placeholder="e.g. STU-24001"
              value={values.studentId}
              onChange={set("studentId")}
              onBlur={blur("studentId")}
              $invalid={!!errorFor("studentId")}
              autoComplete="off"
            />
            <datalist id="known-students">
              {knownStudents.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.studentName}
                </option>
              ))}
            </datalist>
            {errorFor("studentId") ? err("studentId") : <FieldHint>Known IDs auto-fill the details below</FieldHint>}
          </Field>
          <Field>
            <Label htmlFor="iss-studentName">
              Student Name<Required>*</Required>
            </Label>
            <Input
              id="iss-studentName"
              placeholder="Full name"
              value={values.studentName}
              onChange={set("studentName")}
              onBlur={blur("studentName")}
              $invalid={!!errorFor("studentName")}
            />
            {err("studentName")}
          </Field>
          <Field>
            <Label htmlFor="iss-studentClass">Class / Department</Label>
            <Input
              id="iss-studentClass"
              placeholder="e.g. B.Sc Computer Science – II"
              value={values.studentClass}
              onChange={set("studentClass")}
            />
          </Field>
          <Field>
            <Label htmlFor="iss-studentPhone">Phone Number</Label>
            <Input
              id="iss-studentPhone"
              type="tel"
              placeholder="e.g. 98400 11201"
              value={values.studentPhone}
              onChange={set("studentPhone")}
              onBlur={blur("studentPhone")}
              $invalid={!!errorFor("studentPhone")}
            />
            {err("studentPhone")}
          </Field>
        </FormGrid>

        {held.length > 0 && (
          <HeldLoans>
            <p>
              <Icon name="info" size={15} />
              Already borrowed by this student ({held.length}):
            </p>
            <ul>
              {held.map((h) => (
                <li key={h.id}>
                  <span>
                    {bookOf(h.bookId)?.title ?? h.bookId} · issued {formatDate(h.issueDate)}
                  </span>
                  <LoanStatusBadge issue={h} />
                </li>
              ))}
            </ul>
          </HeldLoans>
        )}
      </FormSection>

      <FormSection>
        <legend>Transaction details</legend>
        <SectionHint>The same issue date applies to every book in this transaction.</SectionHint>
        <FormGrid>
          <Field>
            <Label htmlFor="iss-issueDate">
              Issue Date<Required>*</Required>
            </Label>
            <Input
              id="iss-issueDate"
              type="date"
              value={values.issueDate}
              onChange={set("issueDate")}
              onBlur={blur("issueDate")}
              $invalid={!!errorFor("issueDate")}
            />
            {err("issueDate")}
          </Field>
          <Field $span={2}>
            <Label htmlFor="iss-notes">Notes</Label>
            <TextArea
              id="iss-notes"
              rows={2}
              placeholder="Anything to remember about this loan"
              value={values.notes}
              onChange={set("notes")}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormActions>
        <Button type="button" $variant="secondary" onClick={reset}>
          Reset Form
        </Button>
        <Button type="submit">
          Review {count > 0 ? booksLabel : "issue"}
          <Icon name="chevronRight" />
        </Button>
      </FormActions>
    </form>
  );
};
