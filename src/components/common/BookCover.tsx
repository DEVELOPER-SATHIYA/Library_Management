import type { Book } from "../../types/book.types";
import { clothColor } from "../../styles/brand";
import { Cover } from "./common.styles";

const initials = (title: string) =>
  title
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Generated cover placeholder (initials on a colour derived from the title). */
export const BookCover = ({ book, size = "sm" }: { book: Pick<Book, "title">; size?: "sm" | "lg" }) => (
  <Cover $color={clothColor(book.title || "?")} $size={size} aria-hidden="true">
    {initials(book.title || "?")}
  </Cover>
);
