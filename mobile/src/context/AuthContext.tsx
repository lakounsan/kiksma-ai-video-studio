/** Authentication state: JWT persisted in the device secure store. */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { fetchMe, login as apiLogin, register as apiRegister } from '../api/endpoints';
import { setAuthToken } from '../api/client';
import { clearToken, readToken, saveToken } from '../services/tokenStore';
import { User } from '../types';

interface AuthContextValue {
  token: string | null;
  user: User | null;
  booting: boolean;
  /** True right after login/register while /me resolves. */
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  const applyToken = useCallback(async (next: string) => {
    setAuthToken(next);
    setToken(next);
    const me = await fetchMe();
    setUser(me);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await readToken();
        if (stored) {
          try {
            await applyToken(stored);
          } catch {
            await clearToken();
            setAuthToken(null);
          }
        }
      } finally {
        setBooting(false);
      }
    })();
  }, [applyToken]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { token: next, user: me } = await apiLogin(email, password);
    setAuthToken(next);
    setToken(next);
    setUser(me);
    await saveToken(next);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { token: next, user: me } = await apiRegister(email, password);
    setAuthToken(next);
    setToken(next);
    setUser(me);
    await saveToken(next);
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    await clearToken();
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      setUser(await fetchMe());
    } catch {
      // keep the stale user; transient errors should not log people out
    }
  }, [token]);

  const value = useMemo(
    () => ({ token, user, booting, signIn, signUp, signOut, refreshUser }),
    [token, user, booting, signIn, signUp, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
