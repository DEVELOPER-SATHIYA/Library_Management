import type { Book } from "../../types/book.types";
import { stockStatus } from "../../services/book.service";
import { Card, CardHeader } from "../../styles/ui";
import { StatusBadge } from "../common/StatusBadge";
import { Icon } from "../common/Icon";
import { AlertGroupTitle, AlertItem, AlertList, AllClear } from "./dashboard.styles";

interface AlertsPanelProps {
  books: Book[];
  limit?: number;
}

/** Titles that are low on, or out of, available copies. */
export const AlertsPanel = ({ books, limit = 8 }: AlertsPanelProps) => {
  const lowStock = books
    .filter((b) => b.totalCopies > 0 && stockStatus(b) !== "available")
    .sort((a, b) => a.availableCopies - b.availableCopies || a.title.localeCompare(b.title));

  return (
    <Card>
      <CardHeader>
        <h2>Alerts</h2>
        <StatusBadge tone={lowStock.length ? "warning" : "success"}>
          {lowStock.length} item{lowStock.length === 1 ? "" : "s"}
        </StatusBadge>
      </CardHeader>

      <AlertGroupTitle>
        <Icon name="layers" size={14} /> Low stock ({lowStock.length})
      </AlertGroupTitle>
      {lowStock.length === 0 ? (
        <AllClear>All titles have copies available.</AllClear>
      ) : (
        <AlertList>
          {lowStock.slice(0, limit).map((b) => (
            <AlertItem key={b.id} $tone={b.availableCopies === 0 ? "danger" : "warning"}>
              <div>
                <strong>{b.title}</strong>
                <small>
                  {b.availableCopies} of {b.totalCopies} available
                </small>
              </div>
              <StatusBadge tone={b.availableCopies === 0 ? "danger" : "warning"}>
                {b.availableCopies === 0 ? "Out" : "Low"}
              </StatusBadge>
            </AlertItem>
          ))}
        </AlertList>
      )}
      {lowStock.length > limit && <AllClear>+{lowStock.length - limit} more titles low or out of stock</AllClear>}
    </Card>
  );
};
