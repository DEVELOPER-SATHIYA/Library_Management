import type { Book } from "../../types/book.types";
import type { BookIssue } from "../../types/issue.types";
import { stockStatus } from "../../services/book.service";
import { StatusBadge } from "./StatusBadge";

export const BookStockBadge = ({ book }: { book: Book }) => {
  const s = stockStatus(book);
  if (s === "out") return <StatusBadge tone="danger">Out of Stock</StatusBadge>;
  if (s === "low") return <StatusBadge tone="warning">Low Stock</StatusBadge>;
  return <StatusBadge tone="success">Available</StatusBadge>;
};

export const LoanStatusBadge = ({ issue }: { issue: BookIssue }) =>
  issue.status === "returned" ? (
    <StatusBadge tone="neutral">Returned</StatusBadge>
  ) : (
    <StatusBadge tone="warning">Issued</StatusBadge>
  );
