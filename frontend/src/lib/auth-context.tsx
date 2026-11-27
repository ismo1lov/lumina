import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { api } from "./api";
import { disconnectRealtime } from "./realtime";

export interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  role: string;
  avatar?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

/**
 * Admin sessions live in their own storage keys so an admin who leaves the
 * admin panel appears signed out on the customer-facing site (and vice versa).
 */
const ADMIN_KEYS = { token: "lumina-admin-token", user: "lumina-admin-user" };
const SITE_KEYS = { token: "lumina-token", user: "lumina-user" };

export function isAdminArea(pathname: string) {
  return pathname.startsWith("/admin") || pathname.startsWith("/products/edit");
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const adminArea = isAdminArea(location.pathname);
  const keys = adminArea ? ADMIN_KEYS : SITE_KEYS;

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(keys.token);
    if (!stored) {
      localStorage.removeItem(keys.user);
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    api
      .get<User>("/auth/me")
      .then((u) => {
        if (cancelled) return;
        // Legacy safety net: an admin token left in the customer storage must
        // never authenticate the customer-facing site.
        if (!adminArea && u.role === "admin") {
          localStorage.removeItem(SITE_KEYS.token);
          localStorage.removeItem(SITE_KEYS.user);
          setUser(null);
          setToken(null);
          return;
        }
        setUser(u);
        setToken(stored);
        localStorage.setItem(keys.user, JSON.stringify(u));
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "";
        if (/401|403|unauthorized|invalid token|no token|user not found/i.test(msg)) {
          localStorage.removeItem(keys.token);
          localStorage.removeItem(keys.user);
          setUser(null);
          setToken(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keys.token, keys.user, adminArea]);

  const setAuth = (u: User, t: string) => {
    const target = u.role === "admin" ? ADMIN_KEYS : SITE_KEYS;
    setUser(u);
    setToken(t);
    localStorage.setItem(target.token, t);
    localStorage.setItem(target.user, JSON.stringify(u));
  };

  const logout = () => {
    disconnectRealtime();
    setUser(null);
    setToken(null);
    localStorage.removeItem(keys.token);
    localStorage.removeItem(keys.user);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, setAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
