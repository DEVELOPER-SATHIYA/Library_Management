import { useCallback, useEffect, useState } from "react";
import { theme } from "../styles/theme";

const STORAGE_KEY = "library.sidebar";
const SMALL_SCREEN = `(max-width: ${theme.breakpoints.md})`;

/** Collapsed unless this browser last left it open. */
const readCollapsed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "open";
  } catch {
    return true;
  }
};

/** Sidebar state: a drawer on small screens, collapsible (and remembered in this browser) on larger ones. */
export const useSidebar = () => {
  const [small, setSmall] = useState(() => window.matchMedia(SMALL_SCREEN).matches);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsedPref, setCollapsedPref] = useState(readCollapsed);

  useEffect(() => {
    const query = window.matchMedia(SMALL_SCREEN);
    const onChange = () => {
      setSmall(query.matches);
      setDrawerOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const toggle = () => {
    if (small) return setDrawerOpen((o) => !o);
    const next = !collapsedPref;
    setCollapsedPref(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "open");
    } catch {
      /* storage unavailable: the choice just isn't remembered */
    }
  };

  const collapsed = !small && collapsedPref;
  return { drawerOpen, closeDrawer, collapsed, expanded: small ? drawerOpen : !collapsed, toggle };
};
