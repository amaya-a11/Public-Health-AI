import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound, Mail, IdCard, KeyRound, ShieldCheck, Lock, Download, Trash2, CalendarDays, CheckCircle2,
  Circle, AlertCircle, Database, EyeOff, UserX,
} from "lucide-react";
import PasswordInput, { passwordChecks, passwordStrength } from "../components/PasswordInput.jsx";
import {
  getMe, updateProfile, changePassword, deleteAccount, getHistory, clearHistory, getMyStats, errorMessage, isAdminUser,
} from "../services/api.js";

// The signed-in user's own account: details, password, and control over their data
// (download, delete history, delete account).
function Notice({ kind, children }) {
  if (!children) return null;
  return (
    <div className={`profile-notice ${kind}`}>
      {kind === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />} {children}
    </div>
  );
}

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

function DetailsCard({ me, onSaved }) {
  const [fullName, setFullName] = useState(me.full_name || "");
  const [email, setEmail] = useState(me.email || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({});
  const changed = fullName.trim() !== (me.full_name || "") || email.trim().toLowerCase() !== (me.email || "").toLowerCase();

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    try {
      const updated = await updateProfile({ full_name: fullName.trim(), email: email.trim() });
      onSaved(updated);
      setMsg({ ok: "Your details were saved." });
    } catch (err) {
      setMsg({ error: errorMessage(err, "Could not save your details.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="profile-card">
      <h2><IdCard size={19} /> Account details</h2>
      <form onSubmit={save} className="auth-form">
        <div className="profile-fields">
          <div className="auth-field-group">
            <label htmlFor="pf-name">Full name</label>
            <div className="auth-input-wrap">
              <UserRound size={17} className="auth-field-icon" />
              <input id="pf-name" value={fullName} maxLength={80} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
            </div>
          </div>
          <div className="auth-field-group">
            <label htmlFor="pf-email">Email</label>
            <div className="auth-input-wrap">
              <Mail size={17} className="auth-field-icon" />
              <input id="pf-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
          </div>
          <div className="auth-field-group">
            <label htmlFor="pf-username">Username</label>
            <div className="auth-input-wrap">
              <UserRound size={17} className="auth-field-icon" />
              <input id="pf-username" value={me.username} disabled />
            </div>
            <div className="auth-hint">Your username cannot be changed.</div>
          </div>
        </div>
        <Notice kind="ok">{msg.ok}</Notice>
        <Notice kind="error">{msg.error}</Notice>
        <div>
          <button type="submit" className="btn btn-primary" disabled={!changed || busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </section>
  );
}

function PasswordCard({ me, onChanged }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({});
  const checks = passwordChecks(next);
  const strength = passwordStrength(next);
  const valid = current && checks.every((c) => c.ok) && next === confirm && next !== current;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setMsg({});
    try {
      const res = await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      onChanged(res.password_changed_at);
      setMsg({ ok: "Password changed. Use the new password next time you sign in." });
    } catch (err) {
      setMsg({ error: errorMessage(err, "Could not change your password.") });
    } finally {
      setBusy(false);
    }
  };

  const lastChanged = formatDate(me.password_changed_at);
  return (
    <section className="profile-card">
      <h2><KeyRound size={19} /> Password</h2>
      <p className="home-muted">{lastChanged ? `Last changed ${lastChanged}.` : "Use a password you don't use anywhere else."}</p>
      <form onSubmit={submit} className="auth-form">
        <div className="auth-field-group">
          <label htmlFor="pw-current">Current password</label>
          <PasswordInput id="pw-current" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="profile-fields">
          <div className="auth-field-group">
            <label htmlFor="pw-new">New password</label>
            <PasswordInput id="pw-new" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" autoComplete="new-password" />
            {next && (
              <div className="auth-strength">
                <div className="auth-strength-bars">
                  {[1, 2, 3, 4, 5].map((i) => <span key={i} style={{ background: i <= strength.score ? strength.color : undefined }} />)}
                </div>
                <span className="auth-strength-label" style={{ color: strength.color }}>{strength.label}</span>
              </div>
            )}
            <ul className="auth-checklist">
              {checks.map((c) => (
                <li key={c.label} className={c.ok ? "ok" : ""}>{c.ok ? <CheckCircle2 size={13} /> : <Circle size={13} />} {c.label}</li>
              ))}
              {next && current && next === current && <li>Must differ from the current password</li>}
            </ul>
          </div>
          <div className="auth-field-group">
            <label htmlFor="pw-confirm">Confirm new password</label>
            <PasswordInput id="pw-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Type it again"
              autoComplete="new-password" invalid={confirm.length > 0 && confirm !== next} />
            {confirm && (
              <div className={`auth-hint ${confirm === next ? "auth-hint-ok" : "auth-hint-error"}`}>
                {confirm === next ? "Passwords match" : "Passwords do not match"}
              </div>
            )}
          </div>
        </div>
        <Notice kind="ok">{msg.ok}</Notice>
        <Notice kind="error">{msg.error}</Notice>
        <div>
          <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Changing…" : "Change password"}</button>
        </div>
      </form>
    </section>
  );
}

function DataCard({ stats, onCleared }) {
  const [busy, setBusy] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState({});

  const download = async () => {
    setBusy("download");
    setMsg({});
    try {
      const { history } = await getHistory(200);
      let saved = [];
      try {
        saved = JSON.parse(localStorage.getItem("ph_saved_answers") || "[]");
      } catch {
        saved = [];
      }
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: JSON.parse(localStorage.getItem("ph_user") || "{}"), history, saved_answers: saved }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `publichealth-ai-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMsg({ error: errorMessage(err, "Could not prepare your data.") });
    } finally {
      setBusy("");
    }
  };

  const clearAll = async () => {
    setBusy("clear");
    setMsg({});
    try {
      const res = await clearHistory();
      setConfirming(false);
      onCleared();
      setMsg({ ok: `Deleted ${res.deleted ?? "all"} questions from your history.` });
    } catch (err) {
      setMsg({ error: errorMessage(err, "Could not delete your history.") });
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="profile-card">
      <h2><Database size={19} /> My data</h2>
      <div className="profile-data-count">
        <strong>{stats?.total ?? "–"}</strong>
        <span>questions stored in your history</span>
      </div>
      <ul className="profile-protect">
        <li><EyeOff size={16} /> Names, phone numbers and emails are removed before a question is read by the AI or saved.</li>
        <li><Lock size={16} /> Your history is stored encrypted. Only you can see it; administrators see counts, not your questions.</li>
        <li><ShieldCheck size={16} /> Your password is stored only as a secure hash, never as plain text.</li>
      </ul>
      <Notice kind="ok">{msg.ok}</Notice>
      <Notice kind="error">{msg.error}</Notice>
      <div className="profile-actions">
        <button type="button" className="btn btn-secondary" onClick={download} disabled={busy !== ""}>
          <Download size={16} /> {busy === "download" ? "Preparing…" : "Download my data"}
        </button>
        {confirming ? (
          <span className="hist-confirm hist-confirm-all">
            Delete all your questions? This cannot be undone.
            <button type="button" className="danger" onClick={clearAll} disabled={busy !== ""}>{busy === "clear" ? "Deleting…" : "Delete all"}</button>
            <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
          </span>
        ) : (
          <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)} disabled={!stats?.total || busy !== ""}>
            <Trash2 size={16} /> Delete my history
          </button>
        )}
      </div>
    </section>
  );
}

function DeleteAccountCard() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await deleteAccount(password);
      navigate("/login?deleted=1");
    } catch (err) {
      setError(errorMessage(err, "Could not delete your account."));
      setBusy(false);
    }
  };

  return (
    <section className="profile-card profile-danger">
      <h2><UserX size={19} /> Delete account</h2>
      <p className="home-muted">Permanently deletes your account and all of your questions. This cannot be undone.</p>
      {!open ? (
        <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}><Trash2 size={16} /> Delete my account…</button>
      ) : (
        <form onSubmit={remove} className="auth-form">
          <div className="profile-fields">
            <div className="auth-field-group">
              <label htmlFor="del-pw">Your password</label>
              <PasswordInput id="del-pw" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="auth-field-group">
              <label htmlFor="del-typed">Type DELETE to confirm</label>
              <div className="auth-input-wrap">
                <Trash2 size={17} className="auth-field-icon" />
                <input id="del-typed" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" autoComplete="off" />
              </div>
            </div>
          </div>
          <Notice kind="error">{error}</Notice>
          <div className="profile-actions">
            <button type="submit" className="btn btn-danger" disabled={!password || typed !== "DELETE" || busy}>{busy ? "Deleting…" : "Permanently delete"}</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setOpen(false); setPassword(""); setTyped(""); setError(""); }}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function UserProfile() {
  const [me, setMe] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMe().then(setMe).catch((err) => setError(errorMessage(err, "Could not load your profile.")));
    getMyStats().then(setStats).catch(() => {});
  }, []);

  if (error) return <div className="list-page"><div className="list-error"><AlertCircle size={16} /> {error}</div></div>;
  if (!me) return <div className="list-page"><div className="list-empty">Loading your profile…</div></div>;

  const name = me.full_name || me.username;
  const admin = isAdminUser(me);
  const since = formatDate(me.created_at);

  return (
    <div className="list-page profile-page">
      <header className="profile-hero">
        <div className="profile-avatar">{name.charAt(0).toUpperCase()}</div>
        <div>
          <h1>{name}</h1>
          <div className="profile-meta">
            <span>@{me.username}</span>
            <span className={`home-pill ${admin ? "warn" : "ok"}`}>{admin ? "Administrator" : "User"}</span>
            {since && <span><CalendarDays size={13} /> Member since {since}</span>}
          </div>
        </div>
      </header>

      <div className="profile-grid">
        <div className="profile-col">
          <DetailsCard me={me} onSaved={(u) => setMe((m) => ({ ...m, ...u }))} />
          <PasswordCard me={me} onChanged={(at) => setMe((m) => ({ ...m, password_changed_at: at }))} />
        </div>
        <div className="profile-col">
          <DataCard stats={stats} onCleared={() => setStats((s) => ({ ...s, total: 0 }))} />
          {!admin && <DeleteAccountCard />}
        </div>
      </div>
    </div>
  );
}
