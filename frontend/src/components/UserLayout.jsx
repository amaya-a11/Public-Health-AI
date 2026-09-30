import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Activity, Bot, History, Bookmark, Tags, LogOut, ChevronDown, House, UserRound, Eye, ShieldCheck } from "lucide-react";
import { getCurrentUser, logoutUser, isViewingAsUser, setViewAsUser } from "../services/api.js";
import ThemeToggle from "./ThemeToggle.jsx";

// Layout for normal users: a clean top navigation (bottom tab bar on phones) with only their own
// pages. Admins get DashboardLayout, the full console.
export const USER_NAV = [
  { label: "Home", path: "/app/home", icon: House },
  { label: "Ask", path: "/app/assistant", icon: Bot },
  { label: "History", path: "/app/history", icon: History },
  { label: "Saved", path: "/app/saved", icon: Bookmark },
  { label: "Plans", path: "/app/plans", icon: Tags },
];

function AccountMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = user?.full_name || user?.username || "Account";
  const signOut = () => {
    logoutUser();
    navigate("/login");
  };

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-menu-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="user-avatar">{name.charAt(0).toUpperCase()}</span>
        <span className="user-menu-name">{name}</span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="user-menu-panel" role="menu">
          <div className="user-menu-head">
            <strong>{name}</strong>
            <span>{user?.email || user?.username}</span>
          </div>
          <Link to="/app/profile" role="menuitem" className="user-menu-item"><UserRound size={16} /> My profile</Link>
          <Link to="/app/history" role="menuitem" className="user-menu-item"><History size={16} /> My history</Link>
          {isViewingAsUser() && (
            <button type="button" role="menuitem" className="user-menu-item" onClick={backToAdmin}><ShieldCheck size={16} /> Back to admin view</button>
          )}
          <button type="button" role="menuitem" className="user-menu-item danger" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function backToAdmin() {
  setViewAsUser(false);
  window.location.assign("/app/overview");
}

export default function UserLayout() {
  const user = getCurrentUser();
  const previewing = isViewingAsUser();

  return (
    <div className="user-shell">
      {previewing && (
        <div className="view-as-banner" role="status">
          <Eye size={16} />
          <span>You are viewing PublicHealth-AI as a normal user sees it.</span>
          <button type="button" onClick={backToAdmin}><ShieldCheck size={15} /> Back to admin view</button>
        </div>
      )}
      <header className="user-header">
        <div className="user-header-inner">
          <Link to="/app/home" className="user-brand">
            <span className="user-brand-mark"><Activity size={19} /></span>
            <span>PublicHealth<span className="user-brand-accent">-AI</span></span>
          </Link>

          <nav className="user-nav" aria-label="Main">
            {USER_NAV.map(({ label, path, icon: Icon }) => (
              <NavLink key={path} to={path} className={({ isActive }) => `user-nav-link${isActive ? " active" : ""}`}>
                <Icon size={17} /> {label}
              </NavLink>
            ))}
          </nav>

          <div className="user-header-actions">
            <ThemeToggle />
            <AccountMenu user={user} />
          </div>
        </div>
      </header>

      <main className="user-main animate-fade-in">
        <Outlet />
      </main>

      <footer className="user-footer">
        PublicHealth-AI gives general information from official WHO, CDC and Ministry of Health documents. It is not a
        diagnosis or a prescription: for personal medical advice, see a doctor.
      </footer>

      <nav className="user-tabbar" aria-label="Main">
        {USER_NAV.map(({ label, path, icon: Icon }) => (
          <NavLink key={path} to={path} className={({ isActive }) => `user-tab${isActive ? " active" : ""}`}>
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
