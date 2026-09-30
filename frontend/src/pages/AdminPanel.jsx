import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldAlert, Users, Database, ShieldCheck, Search, X, Trash2, ArrowUpCircle, ArrowDownCircle, RefreshCw,
  Activity, AlertCircle, CheckCircle2, Info, Lock, MessageSquareText,
} from "lucide-react";
import {
  getAdminOverview, getAdminUsers, setUserRole, deleteUserAccount, getAdminActivity, errorMessage,
} from "../services/api.js";

// Admin Panel: real accounts (roles, activity, delete) and a live activity log from the question log.
function when(iso) {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return d.toLocaleDateString();
}

const OUTCOME = {
  answered: { cls: "ok", label: "Answered", icon: CheckCircle2 },
  not_covered: { cls: "info", label: "Not covered", icon: Info },
  blocked: { cls: "warn", label: "Declined", icon: ShieldAlert },
  uncited: { cls: "info", label: "No citations", icon: Info },
  unavailable: { cls: "warn", label: "AI unavailable", icon: AlertCircle },
};

function UserRow({ u, onRole, onDelete, busy }) {
  const [confirming, setConfirming] = useState(false);
  const name = u.full_name || u.username;
  return (
    <tr>
      <td>
        <div className="adm-user">
          <span className={`adm-avatar${u.role === "admin" ? " admin" : ""}`}>{name.charAt(0).toUpperCase()}</span>
          <div>
            <strong>{name} {u.is_you && <span className="adm-you">You</span>}</strong>
            <span>@{u.username}{u.email ? ` · ${u.email}` : ""}</span>
          </div>
        </div>
      </td>
      <td><span className={`home-pill ${u.role === "admin" ? "warn" : "ok"}`}>{u.role === "admin" ? "Admin" : "User"}</span></td>
      <td className="adm-num">{u.questions}</td>
      <td>{when(u.last_active)}</td>
      <td>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "–"}</td>
      <td className="adm-actions">
        {u.is_you ? (
          <span className="home-muted">Your account</span>
        ) : confirming ? (
          <span className="hist-confirm">
            Delete {u.username} and their history?
            <button type="button" className="danger" onClick={() => onDelete(u.username)} disabled={busy}>{busy ? "Deleting…" : "Delete"}</button>
            <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
          </span>
        ) : (
          <>
            {u.role === "admin" ? (
              <button type="button" onClick={() => onRole(u.username, "user")} disabled={busy} title="Remove admin rights">
                <ArrowDownCircle size={15} /> Make user
              </button>
            ) : (
              <button type="button" onClick={() => onRole(u.username, "admin")} disabled={busy} title="Give admin rights">
                <ArrowUpCircle size={15} /> Make admin
              </button>
            )}
            <button type="button" className="danger" onClick={() => setConfirming(true)} disabled={busy} title="Delete account">
              <Trash2 size={15} />
            </button>
          </>
        )}
      </td>
    </tr>
  );
}

export default function AdminPanel() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [o, u, a] = await Promise.all([getAdminOverview(), getAdminUsers(), getAdminActivity(25)]);
      setOverview(o);
      setUsers(u.users || []);
      setEvents(a.events || []);
    } catch (err) {
      setError(errorMessage(err, "Could not load the admin data."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeRole = async (username, role) => {
    setBusy(username);
    setError("");
    try {
      await setUserRole(username, role);
      setUsers((list) => list.map((u) => (u.username === username ? { ...u, role } : u)));
      setOverview((o) => o && { ...o, admins: o.admins + (role === "admin" ? 1 : -1) });
      setNotice(`${username} is now ${role === "admin" ? "an administrator" : "a normal user"}.`);
    } catch (err) {
      setError(errorMessage(err, "Could not change the role."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (username) => {
    setBusy(username);
    setError("");
    try {
      const res = await deleteUserAccount(username);
      const gone = users.find((u) => u.username === username);
      setUsers((list) => list.filter((u) => u.username !== username));
      setOverview((o) => o && { ...o, users: o.users - 1, admins: o.admins - (gone?.role === "admin" ? 1 : 0) });
      setNotice(`Deleted ${username} and ${res.history_deleted} of their questions.`);
    } catch (err) {
      setError(errorMessage(err, "Could not delete the account."));
    } finally {
      setBusy(null);
    }
  };

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return users.filter((u) => (roleFilter === "all" || u.role === roleFilter)
      && (!text || `${u.username} ${u.full_name} ${u.email}`.toLowerCase().includes(text)));
  }, [users, query, roleFilter]);

  const cards = [
    { icon: Users, label: "Accounts", value: overview?.users, sub: overview ? `${overview.admins} admin${overview.admins === 1 ? "" : "s"} · ${overview.users - overview.admins} users` : "" },
    { icon: MessageSquareText, label: "Questions asked", value: overview?.questions, sub: overview ? `${overview.blocked} declined for safety` : "" },
    { icon: Lock, label: "Personal details removed", value: overview?.pii_redacted, sub: "Questions redacted before the AI read them" },
    { icon: Database, label: "Knowledge base", value: overview?.knowledge_base?.documents, sub: overview?.knowledge_base?.chunks != null ? `documents · ${overview.knowledge_base.chunks.toLocaleString()} passages` : "", to: "/app/knowledge" },
  ];

  return (
    <div className="adm-page">
      <header className="list-head">
        <div>
          <div className="badge badge-danger" style={{ marginBottom: "0.5rem" }}><ShieldAlert size={14} /> System administration</div>
          <h1><ShieldCheck size={26} /> Admin Panel</h1>
          <p>Manage accounts and see what is happening in the system. Question text stays private: only who, when and how it ended.</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading}><RefreshCw size={14} /> Refresh</button>
      </header>

      {error && <div className="list-error"><AlertCircle size={16} /> {error}</div>}
      {notice && !error && <div className="profile-notice ok" style={{ marginBottom: "1rem" }}><CheckCircle2 size={16} /> {notice}</div>}

      <section className="home-stats" style={{ marginBottom: "1.5rem" }}>
        {cards.map(({ icon: Icon, label, value, sub, to }) => {
          const body = (
            <>
              <span className="home-stat-icon"><Icon size={18} /></span>
              <strong>{value ?? "–"}</strong>
              <span className="home-stat-label">{label}</span>
              <span className="home-stat-sub">{sub}</span>
            </>
          );
          return to ? <Link key={label} to={to} className="home-stat">{body}</Link> : <div key={label} className="home-stat">{body}</div>;
        })}
      </section>

      <section className="profile-card" style={{ marginBottom: "1.5rem" }}>
        <div className="adm-head">
          <h2><Users size={19} /> Users ({users.length})</h2>
          <div className="list-toolbar" style={{ margin: 0 }}>
            <div className="list-search">
              <Search size={16} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, username or email" aria-label="Search users" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
            </div>
            <div className="list-filters">
              {[["all", "All"], ["admin", "Admins"], ["user", "Users"]].map(([id, label]) => (
                <button key={id} type="button" className={roleFilter === id ? "active" : ""} onClick={() => setRoleFilter(id)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th>User</th><th>Role</th><th>Questions</th><th>Last active</th><th>Joined</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="home-muted">Loading users…</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={6} className="home-muted">No matching users.</td></tr>
              ) : (
                shown.map((u) => <UserRow key={u.username} u={u} onRole={changeRole} onDelete={remove} busy={busy === u.username} />)
              )}
            </tbody>
          </table>
        </div>
        <p className="home-muted" style={{ marginTop: "0.8rem" }}>
          Safeguards: you cannot change or delete your own account here, and the last administrator can never be removed.
          Deleting an account also deletes all of its questions.
        </p>
      </section>

      <section className="profile-card">
        <h2><Activity size={19} /> Recent activity</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th>When</th><th>User</th><th>Outcome</th><th>Intent</th><th>Topic</th><th>Sources</th><th>Response time</th></tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr><td colSpan={7} className="home-muted">{loading ? "Loading…" : "No questions yet."}</td></tr>
              ) : events.map((e, i) => {
                const o = OUTCOME[e.outcome] || OUTCOME.answered;
                return (
                  <tr key={`${e.timestamp}-${i}`}>
                    <td title={e.timestamp ? new Date(e.timestamp).toLocaleString() : ""}>{when(e.timestamp)}</td>
                    <td>@{e.username}{e.pii_redacted && <Lock size={12} className="adm-lock" title="Personal details removed" />}</td>
                    <td><span className={`home-pill ${o.cls}`}><o.icon size={12} /> {o.label}</span></td>
                    <td className="adm-mono">{e.intent || "–"}</td>
                    <td>{e.disease || "–"}</td>
                    <td className="adm-num">{e.citations}</td>
                    <td className="adm-num">{e.latency_ms != null ? `${(e.latency_ms / 1000).toFixed(1)} s` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
