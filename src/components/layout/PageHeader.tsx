import type { ReactNode } from "react";
import { PageHeaderActions, PageHeaderRoot } from "./layout.styles";

interface PageHeaderProps {
  title: string;
  description?: string;
  leftactions?: ReactNode;
  actions?: ReactNode;
}

export const PageHeader = ({ title, description, leftactions, actions }: PageHeaderProps) => (
  <PageHeaderRoot>
    <div>
      {leftactions}
      {/* <h2>{title}</h2>
      {description && <p>{description}</p>} */}
    </div>
    {actions && <PageHeaderActions>{actions}</PageHeaderActions>}
  </PageHeaderRoot>
);
