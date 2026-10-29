import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = loading, false = anon, object = user
  const [ready, setReady] = useState(false);

  const loadMe = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {
      setUser(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password) => {
    await api.post("/auth/login", { email, password });
    try {
      const session = await api.get("/auth/me");
      setUser(session.data);
      return session.data;
    } catch (error) {
      setUser(false);
      throw new Error("Sign-in could not establish a browser session. Please try again or contact support.", { cause: error });
    }
  };

  const register = async (name, email, password) => {
    await api.post("/auth/register", { name, email, password });
    try {
      const session = await api.get("/auth/me");
      setUser(session.data);
      return session.data;
    } catch (error) {
      setUser(false);
      throw new Error("Registration succeeded, but the browser session could not be established. Please sign in again.", { cause: error });
    }
  };

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch { /* local state still clears */ }
    setUser(false);
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
