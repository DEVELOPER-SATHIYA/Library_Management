import { useCallback, useMemo, useState, type ReactNode } from "react";
import { loginToSheet } from "../services/sheetApi.service";
import { AuthContext } from "./AuthContext";

/**
 * Admin session. The email and password are checked by the Google Sheet's script (never stored
 * in this code); it returns a token that is needed to read loans or change anything.
 */
const STORAGE_KEY = "library.session";

const readSession = (): string | null => {
  try {
    const token = sessionStorage.getItem(STORAGE_KEY);
    // The token starts with its expiry time.
    return token && Number(token.split(".")[0]) > Date.now() ? token : null;
  } catch {
    return null;
  }
};

const writeSession = (token: string | null) => {
  try {
    if (token) sessionStorage.setItem(STORAGE_KEY, token);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: the session just won't survive a refresh */
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState(readSession);

  const login = useCallback(async (email: string, password: string) => {
    const t = await loginToSheet(email, password);
    writeSession(t);
    setToken(t);
  }, []);

  const logout = useCallback(() => {
    writeSession(null);
    setToken(null);
  }, []);

  const value = useMemo(() => ({ isAdmin: !!token, token, login, logout }), [token, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
