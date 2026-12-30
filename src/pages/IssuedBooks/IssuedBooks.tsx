import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLibrary } from "../../context/LibraryContext";
import type { BookIssue, IssueSortKey, IssuedFilter } from "../../types/issue.types";
import { searchIssues } from "../../services/issue.service";
import { useReturnBook } from "../../hooks/useReturnBook";
import { PageHeader } from "../../components/layout/PageHeader";
import { IssuedBooksTable } from "../../components/issues/IssuedBooksTable";
import { IssueDetailsDialog } from "../../components/issues/IssueDetailsDialog";
import { ReturnBookDialog } from "../../components/issues/ReturnBookDialog";
import { SearchBar } from "../../components/common/SearchBar";
import { EmptyState } from "../../components/common/EmptyState";
import { Icon } from "../../components/common/Icon";
import { Button, Card, Select } from "../../styles/ui";
import { SelectionBar } from "../../components/issues/issues.styles";
import { FilterChip, FilterChips, ToolbarRow } from "./IssuedBooksStyles";

const FILTERS: { value: IssuedFilter; label: string; tone: "neutral" | "info" | "warning" | "danger" }[] = [
  { value: "all", label: "All outstanding", tone: "neutral" },
  { value: "returned", label: "Returned history", tone: "neutral" },
];

const SORTS: { value: string; label: string }[] = [
  { value: "issueDate:desc", label: "Issue date — newest first" },
  { value: "issueDate:asc", label: "Issue date — oldest first" },
  { value: "studentId:asc", label: "Student ID — A to Z" },
  { value: "studentId:desc", label: "Student ID — Z to A" },
  { value: "studentName:asc", label: "Student name — A to Z" },
  { value: "studentName:desc", label: "Student name — Z to A" },
];

export const IssuedBooks = () => {
  const { books, issues, today } = useLibrary();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const dropSelected = useCallback(
    (ids: string[]) =>
      setSelected((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      }),
    [],
  );
  const returnFlow = useReturnBook(dropSelected);

  const filter: IssuedFilter = params.get("filter") === "returned" ? "returned" : "all";
  const setFilter = (f: IssuedFilter) => setParams(f === "all" ? {} : { filter: f }, { replace: true });

  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState<{ key: IssueSortKey; dir: "asc" | "desc" }>({ key: "issueDate", dir: "desc" });
  const [viewingId, setViewingId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const returned = issues.filter((i) => i.status === "returned").length;
    return { all: issues.length - returned, returned } as Record<IssuedFilter, number>;
  }, [issues]);

  const rows = useMemo(
    () => searchIssues(issues, books, { keyword, filter, sort: sort.key, dir: sort.dir }),
    [issues, books, keyword, filter, sort],
  );

  const selectedLoans = issues.filter((i) => selected.has(i.id) && i.status === "issued");

  const viewing = viewingId ? issues.find((i) => i.id === viewingId) ?? null : null;
  const openReturn = (i: BookIssue) => {
    setViewingId(null);
    returnFlow.open(i);
  };

  return (
    <>
      <PageHeader
        title="Issued Books"
        description={`${counts.all} copies currently on loan`}
        actions={
          <Button type="button" onClick={() => navigate("/issue-return")}>
            <Icon name="plus" />
            Issue Book
          </Button>
        }
      />

      <Card>
        <FilterChips role="tablist" aria-label="Loan status">
          {FILTERS.map((f) => (
            <FilterChip
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              $active={filter === f.value}
              $tone={f.tone}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
              <span>{counts[f.value]}</span>
            </FilterChip>
          ))}
        </FilterChips>

        <ToolbarRow>
          <SearchBar value={keyword} onChange={setKeyword} placeholder="Search Book ID, student name, student ID, book title or issue ID" />
          <Select
            aria-label="Sort"
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(":") as [IssueSortKey, "asc" | "desc"];
              setSort({ key, dir });
            }}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </ToolbarRow>

        {selectedLoans.length > 0 && (
          <SelectionBar role="status">
            <span>
              <strong>{selectedLoans.length}</strong> book{selectedLoans.length === 1 ? "" : "s"} selected
              {(() => {
                const n = new Set(selectedLoans.map((i) => i.studentId)).size;
                return n > 1 ? ` · ${n} students` : ` · ${selectedLoans[0].studentName}`;
              })()}
            </span>
            <div>
              <Button type="button" $size="sm" $variant="ghost" onClick={() => setSelected(new Set())}>
                Clear selection
              </Button>
              <Button type="button" $size="sm" $variant="success" onClick={() => returnFlow.open(selectedLoans)}>
                <Icon name="return" />
                Return selected ({selectedLoans.length})
              </Button>
            </div>
          </SelectionBar>
        )}

        <IssuedBooksTable
          issues={rows}
          selectedIds={selected}
          onSelectionChange={setSelected}
          books={books}
          sort={sort}
          onSort={(key) =>
            setSort((s) => ({ key: key as IssueSortKey, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }))
          }
          onView={(i) => setViewingId(i.id)}
          onReturn={openReturn}
          resetKey={`${keyword}|${filter}|${sort.key}|${sort.dir}`}
          empty={
            <EmptyState
              icon={keyword ? "search" : "issued"}
              title={keyword ? "No transactions match your search" : "Nothing here"}
              message={
                keyword
                  ? "Check the spelling, or search by Book ID, student ID or issue ID instead."
                  : "No transactions fall under this filter."
              }
              action={
                keyword ? (
                  <Button type="button" $variant="secondary" onClick={() => setKeyword("")}>
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          }
        />
      </Card>

      <IssueDetailsDialog
        issue={viewing}
        book={viewing ? books.find((b) => b.id === viewing.bookId) : undefined}
        onClose={() => setViewingId(null)}
        onReturn={openReturn}
      />
      <ReturnBookDialog
        issues={returnFlow.targets}
        books={books}
        today={today}
        onCancel={returnFlow.close}
        onConfirm={returnFlow.confirm}
      />
    </>
  );
};
