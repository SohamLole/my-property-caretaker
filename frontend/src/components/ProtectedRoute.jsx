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
    const roles = Array.isArray(role) ? role : [role];
    return <Navigate to={roles.includes("admin") ? ADMIN_LOGIN_PATH : roles.includes("corporate") ? "/corporate/login" : roles.includes("tenant") ? "/tenant/login" : roles.includes("partner") ? "/partner/login" : "/property-admin/login"} replace />;
  }

  const allowed = !role || (Array.isArray(role) ? role.includes(user.role) : user.role === role);
  if (!allowed) {
    const destination = user.role === "admin" ? "/admin" : user.role === "corporate" ? "/corporate" : user.role === "tenant" ? "/tenant" : user.role === "partner" ? "/partner" : user.role === "property_admin" ? "/property-admin/operations" : "/dashboard";
    return <Navigate to={destination} replace />;
  }

  return children;
}
