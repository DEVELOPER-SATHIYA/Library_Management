import styled, { css } from "styled-components";
import { NavLink } from "react-router-dom";
import { kolamSurface } from "../../styles/brand";
import { IconButton } from "../../styles/ui";

/** On small screens the sidebar is a drawer, so collapsing only applies above this width. */
const desktop = css`@media not all and (max-width: ${({ theme }) => theme.breakpoints.md})`;

/** Hidden on screen, still read out by screen readers. */
const visuallyHidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

export const Shell = styled.div<{ $collapsed: boolean }>`
  --sidebar-width: ${({ theme, $collapsed }) => ($collapsed ? theme.sidebarCollapsedWidth : theme.sidebarWidth)};
  --content-width: ${({ $collapsed }) => ($collapsed ? "1760px" : "1440px")};
  display: flex;
  min-height: 100vh;
`;

export const Main = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  margin-left: var(--sidebar-width);
  transition: margin-left 0.2s ease;

  @media (prefers-reduced-motion: reduce) { transition: none; }

  @media (max-width: ${({ theme }) => theme.breakpoints.md}) {
    margin-left: 0;
  }
`;

export const Content = styled.main`
  flex: 1;
  padding: 24px 28px 40px;
  max-width: var(--content-width);
  width: 100%;
  margin: 0 auto;

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 16px;
  }
`;

/* ---------- Sidebar ---------- */
export const Backdrop = styled.div<{ $open: boolean }>`
  display: none;
  @media (max-width: ${({ theme }) => theme.breakpoints.md}) {
    display: ${({ $open }) => ($open ? "block" : "none")};
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(6, 40, 45, 0.5);
  }
`;

export const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 20px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  strong { display: block; color: #fff; font-size: 15px; }
  span { font-size: 12px; color: ${({ theme }) => theme.colors.sidebarMuted}; }
`;

export const NavSection = styled.nav`
  flex: 1;
  overflow-y: auto;
  padding: 16px 12px;
  /* Still scrolls on short screens, but without a visible scrollbar. */
  scrollbar-width: none;
  -ms-overflow-style: none;
  &::-webkit-scrollbar { display: none; }

  > p {
    padding: 0 10px 8px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    color: ${({ theme }) => theme.colors.sidebarMuted};
  }
`;

export const NavItem = styled(NavLink)`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 10px;
  margin-bottom: 2px;
  border-radius: ${({ theme }) => theme.radius.md};
  color: ${({ theme }) => theme.colors.sidebarText};
  transition: background 0.15s;

  > svg { flex-shrink: 0; opacity: 0.85; }
  strong { display: block; font-weight: 500; font-size: 14px; }
  small { display: block; font-size: 11.5px; color: ${({ theme }) => theme.colors.sidebarMuted}; }

  &:hover { background: ${({ theme }) => theme.colors.sidebarHover}; }

  &.active {
    background: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.sidebar};
    strong { font-weight: 600; }
    small { color: inherit; }
    > svg { opacity: 1; }
  }
`;

export const SoonTag = styled.em`
  margin-left: auto;
  font-style: normal;
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: ${({ theme }) => theme.colors.sidebarMuted};
`;

export const SidebarFooter = styled.div`
  padding: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
`;

export const LogoutButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: none;
  border-radius: ${({ theme }) => theme.radius.md};
  background: none;
  color: ${({ theme }) => theme.colors.sidebarText};
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;

  > svg { flex-shrink: 0; opacity: 0.85; }

  &:hover {
    background: ${({ theme }) => theme.colors.sidebarHover};
    color: #fff;
  }
`;

export const SidebarRoot = styled.aside<{ $open: boolean; $collapsed: boolean }>`
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 50;
  width: ${({ theme }) => theme.sidebarWidth};
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.sidebar};
  color: ${({ theme }) => theme.colors.sidebarText};
  a:focus-visible, button:focus-visible { outline-color: ${({ theme }) => theme.colors.accent}; }
  transition: transform 0.2s ease, width 0.2s ease;

  @media (prefers-reduced-motion: reduce) { transition: none; }

  ${desktop} {
    width: var(--sidebar-width);
    overflow: hidden;

    /* Collapsed: icons only */
    ${({ $collapsed }) =>
      $collapsed &&
      css`
        ${Brand} { justify-content: center; padding-inline: 0; }
        ${Brand} > div:last-child, ${NavSection} > p, ${NavItem} > div, ${LogoutButton} > span { ${visuallyHidden} }
        ${NavItem}, ${LogoutButton} { justify-content: center; height: 46px; padding: 0; }
        ${SoonTag} { display: none; }
      `}
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.md}) {
    transform: translateX(${({ $open }) => ($open ? "0" : "-100%")});
    box-shadow: ${({ $open, theme }) => ($open ? theme.shadow.lg : "none")};
  }
`;

/* ---------- Header ---------- */
export const HeaderRoot = styled.header`
  position: sticky;
  top: 0;
  z-index: 30;
  height: ${({ theme }) => theme.headerHeight};
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 28px;
  ${kolamSurface("90deg")}
  color: #fff;
  :focus-visible { outline-color: ${({ theme }) => theme.colors.accent}; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 0 16px;
  }
`;

export const MenuButton = styled.button`
  display: grid;
  border: none;
  background: none;
  padding: 6px;
  margin-left: -6px;
  cursor: pointer;
  border-radius: 6px;
  &:hover { background: rgba(255, 255, 255, 0.14); }
`;

export const HeaderTitle = styled.div`
  flex: 1;
  min-width: 0;
  h1 { font-size: 17px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  p { font-size: 12px; color: ${({ theme }) => theme.colors.sidebarText}; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    p { display: none; }
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  /* On phones the upload button shows only its icon. */
  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    > button > span { display: none; }
    > button { padding: 7px; }
  }
`;

/** Icon button on the dark header. */
export const HeaderIconButton = styled(IconButton)`
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
  &:disabled { opacity: 0.5; cursor: default; }
  &:hover:not(:disabled) { background: ${({ theme }) => theme.colors.accent}; color: ${({ theme }) => theme.colors.sidebar}; }
`;

/* ---------- Excel upload dialog ---------- */
export const ModeList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export const ModeOption = styled.label<{ $active: boolean; $danger?: boolean }>`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 14px;
  cursor: pointer;
  border-radius: ${({ theme }) => theme.radius.md};
  border: 1px solid
    ${({ theme, $active, $danger }) => ($active ? ($danger ? theme.colors.danger : theme.colors.primary) : theme.colors.border)};
  background: ${({ theme, $active, $danger }) =>
    $active ? ($danger ? theme.colors.dangerSoft : theme.colors.primarySoft) : theme.colors.surface};

  input {
    margin: 3px 0 0;
    accent-color: ${({ theme, $danger }) => ($danger ? theme.colors.danger : theme.colors.primary)};
  }
  strong { display: block; font-weight: 600; }
  small { font-size: 12.5px; color: ${({ theme }) => theme.colors.textMuted}; }
`;

export const UploadFacts = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  > div {
    padding: 12px 14px;
    border-radius: ${({ theme }) => theme.radius.md};
    border: 1px solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surfaceAlt};
  }
  strong { display: block; font-size: 22px; line-height: 1.3; }
  span { font-size: 12.5px; color: ${({ theme }) => theme.colors.textMuted}; }
`;

/* ---------- Header, continued ---------- */
export const FileChip = styled.div<{ $tone: "success" | "warning" | "danger" | "neutral" }>`
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 260px;
  padding: 5px 12px;
  border-radius: ${({ theme }) => theme.radius.pill};
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme, $tone }) => ($tone === "neutral" ? theme.colors.textMuted : theme.colors[$tone])};
  background: ${({ theme, $tone }) => ($tone === "neutral" ? theme.colors.surfaceAlt : theme.colors[`${$tone}Soft` as const])};
  font-size: 12.5px;

  > svg { flex-shrink: 0; }
  > span { min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
  strong { color: ${({ theme }) => theme.colors.text}; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { font-size: 11px; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    strong { display: none; }
  }
`;

export const AdminChip = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 12px 4px 4px;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.sidebar};
  border: 1px solid rgba(255, 255, 255, 0.25);

  > div {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.sidebar};
    font-weight: 700;
    font-size: 13px;
  }
  strong { font-size: 13px; font-weight: 600; display: block; line-height: 1.2; }
  small { font-size: 11px; color: ${({ theme }) => theme.colors.sidebarText}; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 2px;
    border: none;
    > span { display: none; }
  }
`;

/* ---------- PageHeader ---------- */
export const PageHeaderRoot = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;

  h2 { font-size: 22px; font-weight: 700; letter-spacing: -0.01em; }
  p { color: ${({ theme }) => theme.colors.textMuted}; margin-top: 2px; }
`;

export const PageHeaderActions = styled.div`
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
`;
