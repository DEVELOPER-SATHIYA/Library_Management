import type { ReactNode } from "react";
import { PageHeaderActions, PageHeaderRoot } from "./layout.styles";

interface PageHeaderProps {
  title: string;
  description?: string;
  leftactions?: ReactNode;
  actions?: ReactNode;
}

/** `title` / `description` are accepted but not shown here — the top bar already displays the page title. */
export const PageHeader = ({ leftactions, actions }: PageHeaderProps) => (
  <PageHeaderRoot>
    <div>
      {leftactions}
      {/* <h2>{title}</h2>
      {description && <p>{description}</p>} */}
    </div>
    {actions && <PageHeaderActions>{actions}</PageHeaderActions>}
  </PageHeaderRoot>
);
