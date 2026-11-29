import type { CatalogueCopy } from "../../types/catalogue.types";
import { TitleCell } from "../books/books.styles";
import { StatusBadge } from "../common/StatusBadge";

/** Table cells shared by the public catalogue and the admin All Books page. */

export const CopyStatusBadge = ({ copy }: { copy: CatalogueCopy }) => {
  if (copy.status === "issued") return <StatusBadge tone="info">Issued</StatusBadge>;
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
    <div>
      <strong>{copy.title}</strong>
      <small>{[copy.publisher, copy.publishYear].filter(Boolean).join(" · ")}</small>
    </div>
  </TitleCell>
);
