import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Icon } from "../common/Icon";
import { Logo } from "../common/Logo";
import { Backdrop, Brand, LogoutButton, NavItem, NavSection, SidebarFooter, SidebarRoot, SoonTag } from "./layout.styles";
import { NAV_ITEMS } from "./navItems";

interface SidebarProps {
  /** Drawer state on small screens. */
  open: boolean;
  /** Icons only (larger screens). */
  collapsed: boolean;
  onClose: () => void;
}

export const Sidebar = ({ open, collapsed, onClose }: SidebarProps) => {
  // Hooks must be called inside the component, not at the top of the file.
  const { logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = () => {
    onClose();
    navigate("/");
    logout();
  };

  return (
    <>
      <Backdrop $open={open} onClick={onClose} />
      <SidebarRoot $open={open} $collapsed={collapsed} aria-label="Main navigation">
        <Brand>
          <Logo height={56} />
          <div>
            <strong>படிப்பகம்</strong>
            <span>Library Management System</span>
          </div>
        </Brand>

        <NavSection>
          <p>NAVIGATION MENU</p>
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.path} to={item.path} title={collapsed ? item.label : undefined} onClick={onClose}>
              <Icon name={item.icon} />
              <div>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </div>
              {item.comingSoon && <SoonTag>SOON</SoonTag>}
            </NavItem>
          ))}
        </NavSection>

        <SidebarFooter>
          <LogoutButton type="button" title={collapsed ? "Log out" : undefined} onClick={onLogout}>
            <Icon name="logout" />
            <span>Log out</span>
          </LogoutButton>
        </SidebarFooter>
      </SidebarRoot>
    </>
  );
};
