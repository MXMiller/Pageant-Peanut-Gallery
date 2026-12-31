import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: string;
  retry: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ensureGuestSession = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (data.session) {
        setSession(data.session);
        return;
      }

      const { data: guest, error: guestError } = await supabase.auth.signInAnonymously();
      if (guestError) throw guestError;
      setSession(guest.session);
    } catch (value) {
      setSession(null);
      const details = value instanceof Error ? value.message : 'Could not start a guest session.';
      setError(`${details} Enable Anonymous Sign-Ins in your Supabase Auth settings, then retry.`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    void ensureGuestSession();
    return () => subscription.unsubscribe();
  }, [ensureGuestSession]);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    if (signOutError) throw signOutError;
    await ensureGuestSession();
  }, [ensureGuestSession]);

  const value = useMemo<AuthState>(() => ({
    session,
    user: session?.user ?? null,
    loading,
    error,
    retry: ensureGuestSession,
    signOut,
  }), [session, loading, error, ensureGuestSession, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
