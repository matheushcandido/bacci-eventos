import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as firebaseSignOut,
  type User,
} from '@react-native-firebase/auth';
import { doc, getDoc } from '@react-native-firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import googleServices from '../../google-services.json';
import { auth, db } from './firebase';

// O login Google precisa do "ID do cliente da Web" (client_type 3), que já vem
// no google-services.json baixado do Firebase. No iOS o ID do cliente iOS é
// lido automaticamente do GoogleService-Info.plist.
const webClientId = googleServices.client
  .flatMap((c) => c.oauth_client ?? [])
  .find((o) => o.client_type === 3)?.client_id;

GoogleSignin.configure({ webClientId });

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
