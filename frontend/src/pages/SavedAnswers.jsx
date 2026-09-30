import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Trash2, RotateCcw, Copy, Check, Search, X, BookOpen, CalendarDays, Info } from "lucide-react";
import FormattedAnswer from "../components/FormattedAnswer.jsx";

// Answers the user saved. They are kept in this browser only (nothing extra is stored on the server).
const KEY = "ph_saved_answers";

function load() {
  try {
    // Drop the old built-in demo entry (id 101) if an earlier version stored it
    return JSON.parse(localStorage.getItem(KEY) || "[]").filter((item) => item.id !== 101);
  } catch {
    return [];
  }
}

function SavedCard({ item, onRemove }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const sources = item.sources || [];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${item.query}\n\n${item.answer}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article className="saved-card">
      <div className="saved-date"><CalendarDays size={13} /> Saved {item.date}</div>
      <h3>{item.query}</h3>
      <div className={`saved-answer chat-answer${expanded ? " expanded" : ""}`}>
        <FormattedAnswer text={item.answer} citations={sources} />
      </div>
      <button type="button" className="chat-link saved-more" onClick={() => setExpanded((v) => !v)}>
        {expanded ? "Show less" : "Read more"}
      </button>

      {sources.length > 0 && (
        <div className="hist-sources">
          <BookOpen size={14} />
          {sources.map((s, i) => (
            <span key={`${s.doc_title || s.title}-${i}`} className="landing-tag">
              [{s.ref ?? i + 1}] {s.doc_title || s.title}{(s.page ?? s.page_number) ? `, p. ${s.page ?? s.page_number}` : ""}
            </span>
          ))}
        </div>
      )}

      <div className="chat-actions">
        <button type="button" onClick={() => navigate(`/app/assistant?q=${encodeURIComponent(item.query)}`)} title="Ask again for the latest answer">
          <RotateCcw size={15} /> Ask again
        </button>
        <button type="button" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}</button>
        {confirming ? (
          <span className="hist-confirm">
            Remove?
            <button type="button" className="danger" onClick={() => onRemove(item.id)}>Remove</button>
            <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
          </span>
        ) : (
          <button type="button" className="danger" onClick={() => setConfirming(true)}><Trash2 size={15} /> Remove</button>
        )}
      </div>
    </article>
  );
}

export default function SavedAnswers() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setItems(load());
  }, []);

  const remove = (id) => {
    const next = items.filter((i) => i.id !== id);
    setItems(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return text ? items.filter((i) => `${i.query} ${i.answer}`.toLowerCase().includes(text)) : items;
  }, [items, query]);

  return (
    <div className="list-page">
      <header className="list-head">
        <div>
          <h1><Bookmark size={26} /> Saved answers</h1>
          <p>Answers you kept for later, with their sources.</p>
        </div>
      </header>

      <div className="list-privacy">
        <span><Info size={14} /> Saved in this browser only. Guidelines change: use "Ask again" for the latest answer.</span>
      </div>

      {items.length > 0 && (
        <div className="list-toolbar">
          <div className="list-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search saved answers" aria-label="Search saved answers" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
          </div>
          <span className="list-count">{shown.length} of {items.length}</span>
        </div>
      )}

      {items.length === 0 ? (
        <div className="list-empty">
          <Bookmark size={36} />
          <h3>No saved answers yet</h3>
          <p>Use the Save button under an answer to keep it here.</p>
          <Link to="/app/assistant" className="btn btn-primary btn-sm">Ask a question</Link>
        </div>
      ) : shown.length === 0 ? (
        <div className="list-empty">
          <Search size={32} />
          <h3>No matching answers</h3>
          <p>Try another word.</p>
        </div>
      ) : (
        <div className="saved-grid">
          {shown.map((item) => <SavedCard key={item.id} item={item} onRemove={remove} />)}
        </div>
      )}
    </div>
  );
}
