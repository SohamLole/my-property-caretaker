import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import * as SecureStore from "expo-secure-store";
import { ApiClient, type UserPublic, type UserRole } from "@apnastay/mobile-api";

interface AuthContextValue {
  client: ApiClient;
  user: UserPublic | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children, baseUrl, expectedRole, storageKey }: PropsWithChildren<{ baseUrl: string; expectedRole: UserRole; storageKey: string }>) {
  const tokenRef = useRef<string | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const clearSession = useCallback(async () => {
    tokenRef.current = null;
    setUser(null);
    await SecureStore.deleteItemAsync(storageKey);
  }, [storageKey]);
  const client = useMemo(() => new ApiClient({ baseUrl, getAccessToken: () => tokenRef.current, onUnauthorized: clearSession }), [baseUrl, clearSession]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(storageKey);
        if (!stored) return;
        tokenRef.current = stored;
        const current = await client.me();
        if (current.role !== expectedRole) { await clearSession(); return; }
        if (active) setUser(current);
      } catch { await clearSession(); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [client, clearSession, expectedRole, storageKey]);
  const signIn = useCallback(async (email: string, password: string) => {
    const response = await client.login(email.trim(), password);
    if (response.user.role !== expectedRole) throw new Error(`This app requires an ${expectedRole.replace("_", " ")} account.`);
    tokenRef.current = response.token;
    try {
      await SecureStore.setItemAsync(storageKey, response.token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
      setUser(response.user);
    } catch (error) {
      tokenRef.current = null;
      await SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
      throw error;
    }
  }, [client, expectedRole, storageKey]);
  return <AuthContext.Provider value={{ client, user, loading, signIn, signOut: clearSession }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
