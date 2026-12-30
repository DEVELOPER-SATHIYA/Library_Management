/** Brand decoration shared by the student page, login screen and admin shell. */
import { css } from "styled-components";
import { theme } from "./theme";

/** Interlocking loops around dots, after a pulli kolam. */
const KOLAM_PATTERN = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><g fill="none" stroke="#fff" stroke-opacity=".17" stroke-width="1.5"><circle cx="28" cy="28" r="23"/><circle r="23"/><circle cx="56" r="23"/><circle cy="56" r="23"/><circle cx="56" cy="56" r="23"/></g><g fill="${theme.colors.accent}" fill-opacity=".6"><circle cx="28" cy="28" r="2"/><circle r="2"/><circle cx="56" r="2"/><circle cy="56" r="2"/><circle cx="56" cy="56" r="2"/></g></svg>`,
)}")`;

/** Dark teal surface with the kolam pattern; pass a CSS gradient direction to fade it out, e.g. "90deg". */
export const kolamSurface = (fade?: string) => css`
  background-color: ${theme.colors.sidebar};
  background-image: ${fade ? `linear-gradient(${fade}, ${theme.colors.sidebar} 35%, transparent), ` : ""}${KOLAM_PATTERN};
`;

const CLOTH_COLORS = ["#0b6670", "#d9822b", "#8c2f4b", "#3f5fa8", "#5c7a29", "#7a4a9c"];

/** Same title, same colour, so multiple copies of a book look alike. */
export const clothColor = (title: string) =>
  CLOTH_COLORS[[...title].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % CLOTH_COLORS.length];
