import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Sun, Moon, LogOut, User, Bell, Activity } from "lucide-react";
import { getCurrentUser, logoutUser } from "../services/api.js";

export default function TopBar({ currentTheme, onToggleTheme }) {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [globalSearch, setGlobalSearch] = useState("");

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    navigate(`/app/evidence?q=${encodeURIComponent(globalSearch)}`);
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
        {/* System Status Pill */}
        <div className="badge badge-success" style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.3rem 0.75rem", textTransform: "none", fontSize: "0.78rem" }}>
          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", boxShadow: "0 0 8px #10b981" }} />
          All Systems Operational
        </div>

        {/* Theme Toggle */}
        <button
          onClick={onToggleTheme}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
            color: "var(--text-main)",
            borderRadius: "var(--radius-sm)",
            width: "34px",
            height: "34px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          title={currentTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {currentTheme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {/* User Account / Auth */}
        {user ? (
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--bg-surface)", padding: "0.25rem 0.65rem", borderRadius: "30px", border: "1px solid var(--border-color)" }}>
              <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #8b5cf6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.75rem" }}>
                {user.username ? user.username.charAt(0).toUpperCase() : "U"}
              </div>
              <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-main)" }}>{user.username}</span>
            </div>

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
