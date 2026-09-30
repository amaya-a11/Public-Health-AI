import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getCurrentUser, isAdminUser, homePathFor } from "../services/api.js";

// Pages behind login. The server enforces the same rules on every API call; this only keeps
// logged-out users (and non-admins on admin pages) from seeing screens they cannot use.
export default function ProtectedRoute({ children, adminOnly = false }) {
  const user = getCurrentUser();
  const token = localStorage.getItem("ph_token");
  const location = useLocation();

  if (!user || !token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (adminOnly && !isAdminUser(user)) {
    return <Navigate to={homePathFor(user)} replace state={{ unauthorizedWarning: true }} />;
  }
  return children;
}
