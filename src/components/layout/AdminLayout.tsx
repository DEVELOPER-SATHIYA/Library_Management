import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useLibrary } from "../../context/LibraryContext";
import { useSidebar } from "../../hooks/useSidebar";
import { Card } from "../../styles/ui";
import { LibraryLoadState } from "../common/LibraryLoadState";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Content, Main, Shell } from "./layout.styles";

export const AdminLayout = () => {
  const { drawerOpen, closeDrawer, collapsed, expanded, toggle } = useSidebar();
  const { status } = useLibrary();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Shell $collapsed={collapsed}>
      <Sidebar open={drawerOpen} collapsed={collapsed} onClose={closeDrawer} />
      <Main>
        <Header onMenu={toggle} menuExpanded={expanded} />
        <Content>
          {status === "ready" ? (
            <Outlet />
          ) : (
            <Card>
              <LibraryLoadState />
            </Card>
          )}
        </Content>
      </Main>
    </Shell>
  );
};
