export const theme = {
  colors: {
    bg: "#edf5f4",
    surface: "#ffffff",
    surfaceAlt: "#f3f9f8",
    border: "#d9e7e6",
    borderStrong: "#b7cfcd",
    text: "#10292c",
    textMuted: "#4f6b6e",
    textSubtle: "#718b8d",

    primary: "#0b6670",
    primaryHover: "#084f57",
    primarySoft: "#dcf0ef",

    sidebar: "#0b4a52",
    sidebarHover: "#155c65",
    sidebarText: "#dcebeb",
    sidebarMuted: "#a3c8c9",

    /** Marigold: brand mark, active menu item, focus on dark teal. */
    accent: "#f6b73c",

    success: "#15803d",
    successSoft: "#dcfce7",
    warning: "#8a4b08",
    warningSoft: "#fdeccb",
    danger: "#b91c1c",
    dangerSoft: "#fee2e2",
    info: "#1f5fa3",
    infoSoft: "#e2edf9",
    neutralSoft: "#e8f0ef",
  },
  radius: { sm: "6px", md: "10px", lg: "14px", pill: "999px" },
  shadow: {
    sm: "0 1px 2px rgba(11, 74, 82, 0.06), 0 6px 20px rgba(11, 74, 82, 0.07)",
    md: "0 6px 20px rgba(11, 74, 82, 0.14)",
    lg: "0 20px 50px rgba(6, 40, 45, 0.3)",
  },
  font: `"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  sidebarWidth: "264px",
  sidebarCollapsedWidth: "76px",
  headerHeight: "64px",
  breakpoints: { md: "900px", sm: "600px" },
} as const;

export type AppTheme = typeof theme;
