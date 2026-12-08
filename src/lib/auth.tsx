import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth, db } from './firebase';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
});

type AuthState = {
  user: User | null;
  /** true enquanto o Firebase ainda verifica a sessão salva. */
  loading: boolean;
  /** Se o e-mail do usuário está na coleção "allowlist" do Firestore. */
  allowed: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  recheckAccess: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function checkAllowlist(user: User): Promise<boolean> {
  if (!user.email) return false;
  try {
    const snap = await getDoc(doc(db, 'allowlist', user.email.toLowerCase()));
    return snap.exists();
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setUser(u);
      setAllowed(u ? await checkAllowlist(u) : false);
      setLoading(false);
    });
  }, []);

  const signIn = useCallback(async () => {
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success') return; // usuário cancelou
      const idToken = response.data.idToken;
      if (!idToken) throw new Error('O Google não retornou o token de login.');
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    } catch (error) {
      if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return;
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    await GoogleSignin.signOut().catch(() => undefined);
    await firebaseSignOut(auth);
  }, []);

  const recheckAccess = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setAllowed(await checkAllowlist(user));
    setLoading(false);
  }, [user]);

  const value = useMemo(
    () => ({ user, loading, allowed, signIn, signOut, recheckAccess }),
    [user, loading, allowed, signIn, signOut, recheckAccess],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
