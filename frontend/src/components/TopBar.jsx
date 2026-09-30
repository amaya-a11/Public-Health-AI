import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, LogOut, Eye } from "lucide-react";
import { getCurrentUser, logoutUser, checkHealth, isAdminUser, setViewAsUser } from "../services/api.js";
import ThemeToggle from "./ThemeToggle.jsx";

export default function TopBar() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [globalSearch, setGlobalSearch] = useState("");
  const [backendUp, setBackendUp] = useState(null);

  useEffect(() => {
    const ping = () => checkHealth().then(() => setBackendUp(true)).catch(() => setBackendUp(false));
    ping();
    const timer = setInterval(ping, 60000);
    return () => clearInterval(timer);
  }, []);

  const viewAsUser = () => {
    setViewAsUser(true);
    window.location.assign("/app/home");
  };

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    // Admins search the indexed passages; users ask the assistant
    const target = isAdminUser(user) ? "/app/evidence" : "/app/assistant";
    navigate(`${target}?q=${encodeURIComponent(globalSearch)}`);
    setGlobalSearch("");
  };

  return (
    <header
      className="dashboard-topbar-container glass-panel"
      style={{
        height: "65px",
        padding: "0 1.5rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 80,
        borderBottom: "1px solid var(--border-color)",
      }}
    >
      {/* Global Search Bar */}
      <form onSubmit={handleSearchSubmit} style={{ flex: 1, maxWidth: "420px" }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          <Search size={16} style={{ position: "absolute", left: "0.85rem", color: "var(--text-dim)" }} />
          <input
            type="text"
            placeholder="Search diseases, topics, or evidence..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            style={{
              width: "100%",
              background: "var(--bg-input)",
              border: "1px solid var(--border-color)",
              borderRadius: "var(--radius-full)",
              padding: "0.45rem 1rem 0.45rem 2.4rem",
              fontSize: "0.85rem",
              color: "var(--text-main)",
              outline: "none",
            }}
          />
        </div>
      </form>

      {/* Right Items */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
        {/* Backend reachability (live); full component checks are on the System Status page (admins) */}
        {isAdminUser(user) && <Link to="/app/status" className={`badge ${backendUp === false ? "badge-danger" : "badge-success"}`}
          title="Open System Status for database, vector store and agent checks"
          style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.3rem 0.75rem", textTransform: "none", fontSize: "0.78rem", textDecoration: "none" }}>
          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: backendUp === false ? "#ef4444" : backendUp ? "#10b981" : "#94a3b8" }} />
          {backendUp === null ? "Checking backend..." : backendUp ? "Backend online" : "Backend offline"}
        </Link>}

        {isAdminUser(user) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={viewAsUser} title="Preview the app as a normal user sees it">
            <Eye size={15} /> View as user
          </button>
        )}

        <ThemeToggle />

        {/* User Account / Auth */}
        {user ? (
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Link to="/app/profile" title="My profile" style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--bg-surface)", padding: "0.25rem 0.65rem", borderRadius: "30px", border: "1px solid var(--border-color)", textDecoration: "none" }}>
              <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #8b5cf6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.75rem" }}>
                {user.username ? user.username.charAt(0).toUpperCase() : "U"}
              </div>
              <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-main)" }}>{user.username}</span>
            </Link>

            <button
              onClick={handleLogout}
              className="btn btn-secondary btn-sm"
              style={{ padding: "0.35rem 0.6rem" }}
              title="Logout"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <Link to="/login" className="btn btn-secondary btn-sm">Log In</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
          </div>
        )}
      </div>
    </header>
  );
}
