import React from "react";
import { Navigate } from "react-router-dom";
import LoadingScreen from "@/components/LoadingScreen";
import { useAuth } from "@/context/AuthContext";
import { ADMIN_LOGIN_PATH } from "@/config/site";

export default function ProtectedRoute({ children, role }) {
  const { user, ready } = useAuth();

  if (!ready || user === null) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to={role === "admin" ? ADMIN_LOGIN_PATH : "/"} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />;
  }

  return children;
}
