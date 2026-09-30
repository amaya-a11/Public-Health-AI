import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Bot,
  Search,
  BookOpen,
  History,
  Bookmark,
  BarChart3,
  ShieldCheck,
  TestTube2,
  Activity,
  Settings,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Tags,
} from "lucide-react";
import { getCurrentUser, isAdminUser } from "../services/api.js";

export default function Sidebar({ collapsed, onToggleCollapse }) {
  const user = getCurrentUser();
  const isAdmin = isAdminUser(user);

  // Normal users see only their own tools; system pages are for admins (the API enforces the same split)
  const navItems = isAdmin
    ? [
        { label: "Dashboard", path: "/app/overview", icon: LayoutDashboard },
        { label: "AI Assistant", path: "/app/assistant", icon: Bot },
        { label: "Evidence Explorer", path: "/app/evidence", icon: Search },
        { label: "Knowledge Base", path: "/app/knowledge", icon: BookOpen },
        { label: "Search History", path: "/app/history", icon: History },
        { label: "Saved Answers", path: "/app/saved", icon: Bookmark },
        { label: "Analytics", path: "/app/analytics", icon: BarChart3 },
        { label: "Responsible AI", path: "/app/responsible-ai", icon: ShieldCheck },
        { label: "Safety Testing", path: "/app/safety-test", icon: TestTube2 },
        { label: "System Status", path: "/app/status", icon: Activity },
        { label: "Plans & Deployment", path: "/app/plans", icon: Tags },
        { label: "Admin Panel", path: "/app/admin", icon: ShieldAlert },
      ]
    : [
        { label: "AI Assistant", path: "/app/assistant", icon: Bot },
        { label: "My History", path: "/app/history", icon: History },
        { label: "Saved Answers", path: "/app/saved", icon: Bookmark },
        { label: "Plans & Pricing", path: "/app/plans", icon: Tags },
      ];

  return (
    <aside
      className="dashboard-sidebar-container"
      style={{
        width: collapsed ? "70px" : "250px",
        background: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border-color)",
        display: "flex",
        flexDirection: "column",
        transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
        height: "100vh",
        position: "sticky",
        top: 0,
        zIndex: 90,
      }}
    >
      {/* Sidebar Header */}
      <div style={{ padding: "1.25rem 1rem", display: "flex", alignItems: "center", justifyContent: collapsed ? "center" : "space-between", borderBottom: "1px solid var(--border-color)" }}>
        {!collapsed && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "linear-gradient(135deg, #2563eb, #0d9488)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
              <Activity size={18} />
            </div>
            <span style={{ fontWeight: 800, fontSize: "1.05rem", background: "linear-gradient(135deg, #3b82f6, #10b981)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              PUBLICHEALTH
            </span>
          </div>
        )}
        {collapsed && (
          <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "linear-gradient(135deg, #2563eb, #0d9488)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
            <Activity size={20} />
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          style={{ background: "transparent", color: "var(--text-muted)", padding: "0.2rem" }}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Nav List */}
      <nav style={{ flex: 1, padding: "0.85rem 0.6rem", display: "flex", flexDirection: "column", gap: "0.3rem", overflowY: "auto" }}>
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={idx}
              to={item.path}
              className={({ isActive }) => `sidebar-nav-item ${isActive ? "active" : ""}`}
              style={({ isActive }) => ({
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.65rem 0.85rem",
                borderRadius: "var(--radius-sm)",
                fontSize: "0.88rem",
                fontWeight: isActive ? 700 : 500,
                color: isActive ? "var(--text-primary)" : "var(--text-muted)",
                background: isActive ? "var(--nav-active-bg)" : "transparent",
                border: isActive ? "1px solid rgba(59, 130, 246, 0.3)" : "1px solid transparent",
                textDecoration: "none",
                transition: "all 0.15s ease",
                justifyContent: collapsed ? "center" : "flex-start",
              })}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={19} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / User Badge */}
      {!collapsed && user && (
        <div style={{ padding: "0.85rem 1rem", borderTop: "1px solid var(--border-color)", fontSize: "0.78rem" }}>
          <div style={{ color: "var(--text-muted)", fontSize: "0.7rem", uppercase: "true", fontWeight: 700 }}>LOGGED IN AS</div>
          <div style={{ color: "var(--text-main)", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>{user.username}</div>
        </div>
      )}
    </aside>
  );
}
