import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getCurrentUser } from "../services/api.js";

export default function ProtectedRoute({ children, allowedRoles }) {
  const user = getCurrentUser();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/app/assistant" replace state={{ unauthorizedWarning: true }} />;
  }

  return children;
}
