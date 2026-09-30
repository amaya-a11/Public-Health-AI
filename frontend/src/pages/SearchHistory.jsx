import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  History, Trash2, RotateCcw, Lock, ShieldCheck, Search, CheckCircle2, ShieldAlert, Info, ChevronDown,
  Bookmark, BookmarkCheck, BookOpen, AlertCircle, X,
} from "lucide-react";
import FormattedAnswer from "../components/FormattedAnswer.jsx";
import { getHistory, deleteHistoryItem, clearHistory, errorMessage } from "../services/api.js";

// The logged-in user's own questions, loaded from the server. Questions are stored with personal
// details removed and encrypted at rest; only their owner can see or delete them.
const FILTERS = [
  { id: "all", label: "All" },
  { id: "answered", label: "Answered" },
  { id: "not_covered", label: "Not covered" },
  { id: "blocked", label: "Declined" },
];

function outcomeOf(item) {
  if (item.status === "blocked") return "blocked";
  return item.citations?.length ? "answered" : "not_covered";
}

const OUTCOME = {
  answered: { cls: "ok", icon: CheckCircle2, label: "Answered" },
  not_covered: { cls: "info", icon: Info, label: "Not covered" },
  blocked: { cls: "warn", icon: ShieldAlert, label: "Declined for safety" },
};

function dayGroup(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Earlier";
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Math.floor((start - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "This week";
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function savedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem("ph_saved_answers") || "[]").map((s) => s.id));
  } catch {
    return new Set();
  }
}

function HistoryItem({ item, onDelete, busy, onSaved, saved }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const outcome = outcomeOf(item);
  const o = OUTCOME[outcome];
  // Older entries did not store citation numbers: show [n] markers without (possibly wrong) page badges
  const numbered = (item.citations || []).every((c) => c.ref != null);
  const citations = numbered ? item.citations.map((c) => ({ ...c, doc_title: c.title, page: c.page_number })) : [];

  const save = () => {
    try {
      const existing = JSON.parse(localStorage.getItem("ph_saved_answers") || "[]");
      const entry = { id: item.id, query: item.question, answer: item.answer, sources: citations, date: new Date(item.timestamp).toLocaleDateString() };
      localStorage.setItem("ph_saved_answers", JSON.stringify([entry, ...existing.filter((e) => e.id !== item.id)]));
      onSaved(item.id);
    } catch {
      /* storage blocked */
    }
  };

  return (
    <li className={`hist-item${open ? " open" : ""}`}>
      <button type="button" className="hist-row" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={`hist-dot ${o.cls}`}><o.icon size={15} /></span>
        <span className="hist-main">
          <span className="hist-q">{item.question}</span>
          <span className="hist-meta">
            <span className={`home-pill ${o.cls}`}>{o.label}</span>
            {item.citations?.length > 0 && <span>{item.citations.length} source{item.citations.length === 1 ? "" : "s"}</span>}
            {item.timestamp && <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
            {item.pii_redacted && <span className="hist-redacted"><Lock size={11} /> personal details removed</span>}
          </span>
        </span>
        <ChevronDown size={18} className={`hist-chevron${open ? " rot" : ""}`} />
      </button>

      {open && (
        <div className="hist-body">
          {outcome === "answered" && item.answer ? (
            <div className="chat-answer"><FormattedAnswer text={item.answer} citations={citations} /></div>
          ) : (
            <p className="home-muted">{item.answer || "No answer stored."}</p>
          )}
          {item.citations?.length > 0 && (
            <div className="hist-sources">
              <BookOpen size={14} />
              {item.citations.map((c, i) => (
                <span key={`${c.title}-${i}`} className="landing-tag">
                  {c.ref != null ? `[${c.ref}] ` : ""}{c.title}{c.page_number ? `, p. ${c.page_number}` : ""}
                </span>
              ))}
            </div>
          )}
          <div className="chat-actions">
            <button type="button" onClick={() => navigate(`/app/assistant?q=${encodeURIComponent(item.question)}`)}>
              <RotateCcw size={15} /> Ask again
            </button>
            {outcome === "answered" && (
              <button type="button" onClick={save} disabled={saved}>
                {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />} {saved ? "Saved" : "Save"}
              </button>
            )}
            {confirming ? (
              <span className="hist-confirm">
                Delete this entry?
                <button type="button" className="danger" onClick={() => onDelete(item.id)} disabled={busy}>{busy ? "Deleting…" : "Delete"}</button>
                <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
              </span>
            ) : (
              <button type="button" className="danger" onClick={() => setConfirming(true)}><Trash2 size={15} /> Delete</button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export default function SearchHistory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [saved, setSaved] = useState(savedIds);
  const [confirmAll, setConfirmAll] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getHistory(200);
      setItems(data?.history || []);
    } catch (err) {
      setError(errorMessage(err, "Could not load your history."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await deleteHistoryItem(id);
      setItems((list) => list.filter((i) => i.id !== id));
    } catch (err) {
      setError(errorMessage(err, "Could not delete this entry."));
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setBusyId("all");
    try {
      await clearHistory();
      setItems([]);
      setConfirmAll(false);
    } catch (err) {
      setError(errorMessage(err, "Could not clear your history."));
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const c = { all: items.length, answered: 0, not_covered: 0, blocked: 0 };
    items.forEach((i) => { c[outcomeOf(i)] += 1; });
    return c;
  }, [items]);

  const groups = useMemo(() => {
    const text = query.trim().toLowerCase();
    const shown = items.filter((i) => (filter === "all" || outcomeOf(i) === filter) && (!text || i.question.toLowerCase().includes(text)));
    const map = new Map();
    shown.forEach((i) => {
      const g = dayGroup(i.timestamp);
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(i);
    });
    return [...map.entries()];
  }, [items, query, filter]);

  return (
    <div className="list-page">
      <header className="list-head">
        <div>
          <h1><History size={26} /> My history</h1>
          <p>Every question you've asked. Only you can see it.</p>
        </div>
        {items.length > 0 && (
          confirmAll ? (
            <div className="hist-confirm hist-confirm-all">
              Delete all {items.length} questions? This cannot be undone.
              <button type="button" className="danger" onClick={handleClearAll} disabled={busyId !== null}>{busyId === "all" ? "Deleting…" : "Delete all"}</button>
              <button type="button" onClick={() => setConfirmAll(false)}>Cancel</button>
            </div>
          ) : (
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmAll(true)} disabled={busyId !== null}>
              <Trash2 size={14} /> Clear all
            </button>
          )
        )}
      </header>

      <div className="list-privacy">
        <span><ShieldCheck size={14} /> Personal details removed before saving</span>
        <span><Lock size={14} /> Encrypted at rest</span>
        <span><Trash2 size={14} /> Delete anything, any time</span>
      </div>

      {items.length > 0 && (
        <div className="list-toolbar">
          <div className="list-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your questions" aria-label="Search your questions" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
          </div>
          <div className="list-filters" role="tablist">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={filter === f.id ? "active" : ""} onClick={() => setFilter(f.id)}>
                {f.label} <span>{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <div className="list-error"><AlertCircle size={16} /> {error}</div>}

      {loading ? (
        <div className="list-empty">Loading your history…</div>
      ) : items.length === 0 ? (
        <div className="list-empty">
          <History size={36} />
          <h3>No questions yet</h3>
          <p>Questions you ask will appear here.</p>
          <Link to="/app/assistant" className="btn btn-primary btn-sm">Ask a question</Link>
        </div>
      ) : groups.length === 0 ? (
        <div className="list-empty">
          <Search size={32} />
          <h3>No matching questions</h3>
          <p>Try another word or filter.</p>
        </div>
      ) : (
        groups.map(([label, list]) => (
          <section key={label} className="hist-group">
            <h2>{label}</h2>
            <ul className="hist-list">
              {list.map((item) => (
                <HistoryItem key={item.id} item={item} onDelete={handleDelete} busy={busyId === item.id}
                  saved={saved.has(item.id)} onSaved={(id) => setSaved((s) => new Set([...s, id]))} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
