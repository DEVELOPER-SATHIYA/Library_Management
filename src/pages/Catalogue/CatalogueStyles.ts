import styled from "styled-components";
import { Link } from "react-router-dom";
import { Toolbar } from "../../styles/ui";
import { kolamSurface } from "../../styles/brand";

export const PublicShell = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
`;

export const PublicHeader = styled.header`
  position: sticky;
  top: 0;
  z-index: 30;
  height: ${({ theme }) => theme.headerHeight};
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 28px;
  background: ${({ theme }) => theme.colors.sidebar};
  color: #fff;

  && a:focus-visible { outline-color: ${({ theme }) => theme.colors.accent}; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 0 16px;
  }
`;

export const PublicBrand = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;

  > div:first-child {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border-radius: 10px;
    display: grid;
    place-items: center;
    background: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.sidebar};
  }
  strong { display: block; font-size: 15px; line-height: 1.3; }
  span { font-size: 12px; color: ${({ theme }) => theme.colors.sidebarText}; }
`;

export const AvatarLink = styled(Link)`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.25);
  transition: background 0.15s, color 0.15s, border-color 0.15s;

  &:hover {
    background: ${({ theme }) => theme.colors.accent};
    border-color: ${({ theme }) => theme.colors.accent};
    color: ${({ theme }) => theme.colors.sidebar};
  }
`;

export const PublicContent = styled.main`
  flex: 1;
  width: 100%;
  max-width: 1280px;
  margin: -40px auto 0;
  padding: 0 28px 40px;
  position: relative;

  /* keep the summary strip inside the card's rounded corners */
  > section { overflow: hidden; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 0 16px 24px;
  }
`;

/* ---------- Welcome banner with the search ---------- */

export const Hero = styled.section`
  ${kolamSurface("90deg")}
  color: #fff;
`;

export const HeroInner = styled.div`
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 28px 68px;

  h1 {
    font-size: clamp(26px, 4vw, 36px);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }
  > p { margin-top: 6px; font-size: 15px; color: ${({ theme }) => theme.colors.sidebarText}; }

  @media (max-width: ${({ theme }) => theme.breakpoints.sm}) {
    padding: 20px 16px 60px;
  }
`;

export const HeroToolbar = styled(Toolbar)`
  margin-top: 22px;
  padding: 0;
  border-bottom: none;

  input, select {
    height: 48px;
    color: ${({ theme }) => theme.colors.text};
    border-color: transparent;
    border-radius: ${({ theme }) => theme.radius.md};
    font-size: 15px;
  }
  input:focus, select:focus {
    border-color: ${({ theme }) => theme.colors.accent};
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.accent}73;
  }
  /* SearchBar has its own clear button */
  input::-webkit-search-cancel-button { display: none; }
  /* "Clear filters" sits on the dark banner */
  > button { color: #fff; }
`;
