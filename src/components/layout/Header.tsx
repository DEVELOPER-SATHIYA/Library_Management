import { useLocation } from "react-router-dom";
import { Icon } from "../common/Icon";
import { DataFileStatus } from "./DataFileStatus";
import { AdminChip, HeaderActions, HeaderRoot, HeaderTitle, MenuButton } from "./layout.styles";
import { titleFor } from "./navItems";

interface HeaderProps {
  /** Opens the drawer on small screens, collapses / expands the sidebar on larger ones. */
  onMenu: () => void;
  menuExpanded: boolean;
}

export const Header = ({ onMenu, menuExpanded }: HeaderProps) => {
  const { pathname } = useLocation();
  const { title, subtitle } = titleFor(pathname);

  return (
    <HeaderRoot>
      <MenuButton
        type="button"
        aria-label="Menu"
        aria-expanded={menuExpanded}
        title={menuExpanded ? "Collapse menu" : "Expand menu"}
        onClick={onMenu}
      >
        <Icon name="menu" size={22} />
      </MenuButton>
      <HeaderTitle>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </HeaderTitle>
      <HeaderActions>
        <DataFileStatus />
        <AdminChip>
          <div>A</div>
          <span>
            <strong>Admin</strong>
            <small>Librarian</small>
          </span>
        </AdminChip>
      </HeaderActions>
    </HeaderRoot>
  );
};
