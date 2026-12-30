import { createContext, useContext } from "react";

/** The provider component lives in AuthProvider.tsx (kept separate so Vite Fast Refresh works). */
export interface AuthContextValue {
  isAdmin: boolean;
  /** Session token from the Google Sheet backend, or null when signed out. */
  token: string | null;
  /** Rejects with a readable message when the login isn't accepted. */
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};
