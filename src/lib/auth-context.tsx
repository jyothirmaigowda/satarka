"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

export type AppRole = "government" | "bidder" | "guest";
export type AuthenticatedRole = Exclude<AppRole, "guest">;

export interface AppSession {
  role: AppRole;
  userName: string;
  organization: string;
  identifier: string;
}

interface AuthContextValue {
  session: AppSession | null;
  isReady: boolean;
  storageError: string | null;
  signIn: (role: AuthenticatedRole, identifier?: string) => void;
  signInDemo: (role: AuthenticatedRole) => void;
  signOut: () => void;
}

const SESSION_KEY = "satarka_session";
const guestSession: AppSession = {
  role: "guest",
  userName: "Public Visitor",
  organization: "Citizen reporting access",
  identifier: "Guest",
};
const serializedGuest = JSON.stringify(guestSession);
let inMemorySnapshot = serializedGuest;
const listeners = new Set<() => void>();

const demoSessions: Record<AuthenticatedRole, AppSession> = {
  government: {
    role: "government",
    userName: "Asha Rao",
    organization: "Government of Karnataka · Vigilance Directorate",
    identifier: "KA-VIG-2041",
  },
  bidder: {
    role: "bidder",
    userName: "Naveen Kumar",
    organization: "Mysuru InfraWorks Pvt Ltd",
    identifier: "29AABCU9603R1ZM",
  },
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isAppSession(value: unknown): value is AppSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AppSession>;
  return (
    (candidate.role === "government" || candidate.role === "bidder" || candidate.role === "guest") &&
    typeof candidate.userName === "string" &&
    typeof candidate.organization === "string" &&
    typeof candidate.identifier === "string"
  );
}

function getSessionSnapshot() {
  try {
    return localStorage.getItem(SESSION_KEY) ?? inMemorySnapshot;
  } catch {
    return inMemorySnapshot;
  }
}

function getServerSessionSnapshot() {
  return serializedGuest;
}

function subscribeToSession(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", listener);
  };
}

function subscribeToHydration() {
  return () => {};
}

function getHydratedSnapshot() {
  return true;
}

function getServerHydratedSnapshot() {
  return false;
}

function parseSession(snapshot: string): { session: AppSession; error: string | null } {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (isAppSession(parsed)) return { session: parsed, error: null };
    return { session: guestSession, error: "The saved role session was invalid. A public visitor session is active." };
  } catch {
    return { session: guestSession, error: "The saved role session could not be read. A public visitor session is active." };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(subscribeToSession, getSessionSnapshot, getServerSessionSnapshot);
  const isReady = useSyncExternalStore(subscribeToHydration, getHydratedSnapshot, getServerHydratedSnapshot);
  const [storageError, setStorageError] = useState<string | null>(null);
  const parsedSession = useMemo(() => parseSession(snapshot), [snapshot]);

  const persistSession = useCallback((nextSession: AppSession) => {
    const serialized = JSON.stringify(nextSession);
    inMemorySnapshot = serialized;
    try {
      localStorage.setItem(SESSION_KEY, serialized);
      setStorageError(null);
    } catch (error) {
      console.error("Unable to persist the SATARKA session.", error);
      setStorageError("Your role could not be saved in this browser. You can continue in this tab.");
    }
    listeners.forEach((listener) => listener());
  }, []);

  useEffect(() => {
    document.cookie = `satarka_role=${parsedSession.session.role}; Path=/; SameSite=Lax`;
  }, [parsedSession.session.role]);

  const signIn = useCallback((role: AuthenticatedRole, identifier?: string) => {
    if (!identifier?.trim()) {
      persistSession(demoSessions[role]);
      return;
    }
    const cleanIdentifier = identifier.trim();
    persistSession({
      ...demoSessions[role],
      userName: role === "government" ? `Officer ${cleanIdentifier}` : "Registered Bidder",
      organization: role === "government" ? "Government of Karnataka · Vigilance Directorate" : "Registered vendor account",
      identifier: cleanIdentifier,
    });
  }, [persistSession]);

  const signInDemo = useCallback((role: AuthenticatedRole) => {
    persistSession(demoSessions[role]);
  }, [persistSession]);

  const signOut = useCallback(() => {
    persistSession(guestSession);
  }, [persistSession]);

  const value = useMemo(
    () => ({
      session: parsedSession.session,
      isReady,
      storageError: storageError ?? parsedSession.error,
      signIn,
      signInDemo,
      signOut,
    }),
    [parsedSession, isReady, storageError, signIn, signInDemo, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
