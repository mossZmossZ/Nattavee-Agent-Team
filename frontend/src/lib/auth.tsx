import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ApiError, getWsTicket, login as loginRequest } from "./api";

type AuthStatus = "checking" | "authed" | "anon";

interface AuthContextValue {
  status: AuthStatus;
  error: string | null;
  login: (token: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getWsTicket()
      .then(() => {
        if (!cancelled) setStatus("authed");
      })
      .catch(() => {
        if (!cancelled) setStatus("anon");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function login(token: string) {
    setError(null);
    try {
      await loginRequest(token);
      setStatus("authed");
    } catch (err) {
      const message = err instanceof ApiError && err.status === 401
        ? "That token doesn't match. Check backend/.env and try again."
        : "Couldn't reach the backend. Is it running on port 8000?";
      setError(message);
      throw err;
    }
  }

  return (
    <AuthContext.Provider value={{ status, error, login }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
