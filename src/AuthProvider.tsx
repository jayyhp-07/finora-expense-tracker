import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { useFinora } from './store';

type AuthContextType = {
  session: Session | null;
  loading: boolean;
  authError: string | null;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
  dataLoading: boolean;
  dataError: string | null;
  retryDataLoad: () => void;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  authError: null,
  passwordRecovery: false,
  clearPasswordRecovery: () => {},
  dataLoading: false,
  dataError: null,
  retryDataLoad: () => {},
});

const passwordRecoveryStorageKey = 'finora-password-recovery';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(
    () => sessionStorage.getItem(passwordRecoveryStorageKey) === 'true',
  );
  const [dataError, setDataError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const loadUserData = useFinora((state) => state.loadUserData);
  const clearUserData = useFinora((state) => state.clearUserData);
  const activeUserId = useFinora((state) => state.activeUserId);

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem(passwordRecoveryStorageKey, 'true');
        setPasswordRecovery(true);
      }
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(passwordRecoveryStorageKey);
        setPasswordRecovery(false);
      }
      setAuthError(null);
      setDataError(null);
      setLoading(false);
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(`Could not restore your sign-in session: ${error.message}`);
          setSession(null);
        } else {
          setSession(data.session);
          setDataError(null);
        }
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAuthError(error instanceof Error ? error.message : 'Could not restore your sign-in session.');
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    let active = true;
    if (!userId) {
      clearUserData();
      return () => { active = false; };
    }

    loadUserData(userId)
      .catch((error: unknown) => {
        if (active) {
          setDataError(error instanceof Error ? error.message : 'Could not load your account data.');
        }
      });
    return () => { active = false; };
  }, [userId, loadAttempt, loadUserData, clearUserData]);

  const dataLoading = Boolean(userId && activeUserId !== userId && !dataError);
  const retryDataLoad = useCallback(() => {
    clearUserData();
    setDataError(null);
    setLoadAttempt((attempt) => attempt + 1);
  }, [clearUserData]);
  const clearPasswordRecovery = useCallback(() => {
    sessionStorage.removeItem(passwordRecoveryStorageKey);
    setPasswordRecovery(false);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, authError, passwordRecovery, clearPasswordRecovery, dataLoading, dataError, retryDataLoad }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
