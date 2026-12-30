import type { CatalogueCopy } from "../../types/catalogue.types";
import { clothColor } from "../../styles/brand";
import { BookSpine, TitleCell } from "../books/books.styles";
import { StatusBadge } from "../common/StatusBadge";

/** Table cells shared by the public catalogue and the admin All Books page. */

export const CopyStatusBadge = ({ copy }: { copy: CatalogueCopy }) => {
  if (copy.status === "issued") return <StatusBadge tone="warning">Issued</StatusBadge>;
  if (copy.status === "unavailable")
    return (
      <StatusBadge tone="neutral" title={copy.withdrawnReason}>
        Not available
      </StatusBadge>
    );
  return <StatusBadge tone="success">Available</StatusBadge>;
};

export const CopyTitle = ({ copy }: { copy: CatalogueCopy }) => (
  <TitleCell>
    <BookSpine $color={clothColor(copy.title)} aria-hidden="true" />
    <div>
      <strong>{copy.title}</strong>
      <small>{[copy.publisher, copy.publishYear].filter(Boolean).join(" · ")}</small>
    </div>
  </TitleCell>
);
