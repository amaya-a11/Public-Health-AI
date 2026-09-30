import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowUp, Bookmark, BookmarkCheck, BookOpen, Bot, CheckCircle2, ChevronDown, Copy, Check, Info,
  RotateCcw, ShieldAlert, Bug, Syringe, Plane, Droplets, Activity, AlertTriangle, History, X,
} from "lucide-react";
import FormattedAnswer from "../components/FormattedAnswer.jsx";
import { processQuery, errorMessage, getCurrentUser } from "../services/api.js";

// Search-style assistant for normal users: one question and its answer at a time. Answers from this
// visit stay under "Recent" and reopen instantly; everything is also in History. Admins keep
// AIAssistantView (agent flow, NLP analysis, test presets).
const MAX_CHARS = 1000; // same limit as the server (protection.clean_question)
const STORE_KEY = "ph_ask_recent";
const MAX_RECENT = 6;

const SUGGESTIONS = [
  { icon: Bug, title: "Dengue symptoms", q: "What are the main symptoms of dengue fever?" },
  { icon: AlertTriangle, title: "Warning signs", q: "What are the warning signs of severe dengue?" },
  { icon: Syringe, title: "Dengue vaccine", q: "Can pregnant women get the dengue vaccine?" },
  { icon: Activity, title: "How malaria spreads", q: "How is malaria transmitted to humans?" },
  { icon: Plane, title: "Travelling safely", q: "How can travellers prevent malaria?" },
  { icon: Droplets, title: "Mosquito breeding", q: "How can mosquito breeding sites around the home be reduced?" },
];

const STATUS_STEPS = [
  "Checking your question for safety…",
  "Searching WHO, CDC and Ministry of Health documents…",
  "Reading the most relevant passages…",
  "Writing an answer with citations…",
  "Checking every claim has a source…",
];

function loadRecent() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) || "[]");
  } catch {
    return [];
  }
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function outcomeOf(result) {
  if (result?.status === "blocked" || result?.trust?.blocked) return "blocked";
  return result?.trust?.outcome || (result?.citations?.length ? "answered" : "not_covered");
}

function TrustBadges({ trust }) {
  const items = [
    "Safety checked",
    trust?.documents?.length ? `${trust.documents.length} official document${trust.documents.length === 1 ? "" : "s"}` : null,
    trust?.verified && trust?.citations ? "Every claim linked to a source" : null,
    trust?.pii_redacted ? "Personal details removed" : null,
  ].filter(Boolean);
  return (
    <div className="chat-trust">
      {items.map((t) => (
        <span key={t}><CheckCircle2 size={12} /> {t}</span>
      ))}
    </div>
  );
}

function Sources({ citations, evidence }) {
  const [open, setOpen] = useState(true);
  const [showText, setShowText] = useState(null);
  if (!citations?.length) return null;
  const passage = (c) => evidence?.find((e) => e.ref === c.ref);
  return (
    <div className="chat-sources">
      <button type="button" className="chat-sources-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <BookOpen size={15} /> Sources ({citations.length})
        <ChevronDown size={15} className={open ? "rot" : ""} />
      </button>
      {open && (
        <ol className="chat-source-list">
          {citations.map((c) => (
            <li key={c.ref}>
              <div className="chat-source-row">
                <span className="chat-source-ref">{c.ref}</span>
                <div>
                  <strong>{c.doc_title}</strong>
                  <span>{c.source} · page {c.page}</span>
                </div>
                {passage(c)?.text && (
                  <button type="button" className="chat-link" onClick={() => setShowText(showText === c.ref ? null : c.ref)}>
                    {showText === c.ref ? "Hide passage" : "Show passage"}
                  </button>
                )}
              </div>
              {showText === c.ref && <blockquote className="chat-passage">{passage(c).text}</blockquote>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function AnswerCard({ entry, onRetry, onSave, saved }) {
  const [copied, setCopied] = useState(false);
  const { result, error } = entry;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result?.answer || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  if (error) {
    return (
      <div className="ask-card chat-notice chat-notice-error">
        <div className="chat-notice-head"><AlertTriangle size={17} /> Something went wrong</div>
        <p>{error}</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}><RotateCcw size={14} /> Try again</button>
      </div>
    );
  }

  const outcome = outcomeOf(result);
  if (outcome === "blocked") {
    return (
      <div className="ask-card chat-notice chat-notice-warn">
        <div className="chat-notice-head"><ShieldAlert size={17} /> I can't give personal medical advice</div>
        <p>
          Questions about a specific person's diagnosis or medicine doses need a doctor or pharmacist who knows their
          situation. If it is urgent, contact a doctor or emergency services now.
        </p>
        <p className="chat-muted">You can still ask general questions, for example "What are the warning signs of severe dengue?"</p>
      </div>
    );
  }
  if (outcome === "not_covered" || outcome === "unavailable") {
    return (
      <div className="ask-card chat-notice chat-notice-info">
        <div className="chat-notice-head"><Info size={17} /> {outcome === "unavailable" ? "The answer service is busy" : "Not covered by our documents"}</div>
        <p>
          {outcome === "unavailable"
            ? "The AI service could not answer right now. Please try again in a moment."
            : "The official documents in our knowledge base do not answer this question, so we won't guess. Try rephrasing it, or ask about dengue, malaria or other topics we cover."}
        </p>
        {outcome === "unavailable" && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}><RotateCcw size={14} /> Try again</button>
        )}
      </div>
    );
  }

  return (
    <div className="ask-card">
      <div className="chat-ai-head"><Bot size={16} /> Answer from official documents</div>
      <div className="chat-answer">
        <FormattedAnswer text={result?.answer} citations={result?.citations || []} />
      </div>
      <TrustBadges trust={result?.trust} />
      <Sources citations={result?.citations} evidence={result?.retrieved_evidence} />
      <div className="chat-actions">
        <button type="button" onClick={copy} title="Copy answer">{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy"}</button>
        <button type="button" onClick={onSave} disabled={saved} title="Save to Saved answers">
          {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />} {saved ? "Saved" : "Save"}
        </button>
      </div>
    </div>
  );
}

function AskBox({ value, onChange, onSubmit, loading, inputRef, large }) {
  // Grow the text box with its content (up to 5 lines)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [value, inputRef]);

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <form className={`ask-box${large ? " ask-box-large" : ""}`} onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className="chat-composer-box">
        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          maxLength={MAX_CHARS}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask a public health question…"
          aria-label="Your question"
          disabled={loading}
        />
        {value && !loading && (
          <button type="button" className="ask-clear" onClick={() => onChange("")} aria-label="Clear"><X size={16} /></button>
        )}
        <button type="submit" className="chat-send" disabled={loading || !value.trim()} aria-label="Ask">
          <ArrowUp size={19} />
        </button>
      </div>
      <div className="chat-composer-note">
        {value.length > MAX_CHARS - 150 ? `${value.length}/${MAX_CHARS} characters · ` : ""}
        General information only, not a diagnosis. Don't include names or phone numbers.
      </div>
    </form>
  );
}

export default function UserAssistant() {
  const user = getCurrentUser();
  const location = useLocation();
  const [recent, setRecent] = useState(loadRecent); // [{id, question, result?, error?}], newest first
  const [currentId, setCurrentId] = useState(null);
  const [pending, setPending] = useState(null); // question being answered
  const [input, setInput] = useState("");
  const [statusIdx, setStatusIdx] = useState(0);
  const [savedIds, setSavedIds] = useState([]);
  const inputRef = useRef(null);
  const topRef = useRef(null);
  const loading = Boolean(pending);
  const current = recent.find((r) => r.id === currentId) || null;

  // Remember this visit's answers while moving between pages (this tab only)
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(recent));
    } catch {
      /* storage full or blocked */
    }
  }, [recent]);

  useEffect(() => {
    if (!loading) return undefined;
    setStatusIdx(0);
    const t = setInterval(() => setStatusIdx((i) => Math.min(i + 1, STATUS_STEPS.length - 1)), 1700);
    return () => clearInterval(t);
  }, [loading]);

  const ask = async (question) => {
    const q = (question ?? input).trim();
    if (!q || loading) return;
    setInput("");
    setPending(q);
    setCurrentId(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    let entry;
    try {
      entry = { id: Date.now(), question: q, result: await processQuery(q) };
    } catch (err) {
      const text = err?.response?.status === 429
        ? "You're asking questions very quickly. Please wait a minute and try again."
        : errorMessage(err, "Could not get an answer.");
      entry = { id: Date.now(), question: q, error: text };
    }
    setRecent((r) => [entry, ...r.filter((x) => x.question.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENT));
    setCurrentId(entry.id);
    setPending(null);
  };

  // "Ask again" from History and the top-bar search open this page with ?q=
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) {
      window.history.replaceState(null, "", location.pathname);
      ask(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const save = (entry) => {
    try {
      const existing = JSON.parse(localStorage.getItem("ph_saved_answers") || "[]");
      const item = { id: entry.id, query: entry.question, answer: entry.result?.answer || "", sources: entry.result?.citations || [], date: new Date().toLocaleDateString() };
      localStorage.setItem("ph_saved_answers", JSON.stringify([item, ...existing.filter((e) => e.id !== entry.id)]));
      setSavedIds((s) => [...s, entry.id]);
    } catch {
      /* storage blocked */
    }
  };

  const goHome = () => {
    setCurrentId(null);
    setInput("");
    inputRef.current?.focus();
  };

  const firstName = (user?.full_name || user?.username || "").split(" ")[0];
  const showWelcome = !loading && !current;
  const others = recent.filter((r) => r.id !== currentId);

  return (
    <div className="ask-page" ref={topRef}>
      {showWelcome ? (
        <section className="chat-welcome">
          <div className="chat-welcome-icon"><Bot size={30} /></div>
          <h1>{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
          <p>Ask a public health question. Answers come only from official WHO, CDC and Ministry of Health documents, with sources you can check.</p>
          <AskBox value={input} onChange={setInput} onSubmit={() => ask()} loading={loading} inputRef={inputRef} large />
          <div className="chat-suggestions">
            {SUGGESTIONS.map(({ icon: Icon, title, q }) => (
              <button key={q} type="button" className="chat-suggestion" onClick={() => ask(q)}>
                <span className="chat-suggestion-icon"><Icon size={18} /></span>
                <span>
                  <strong>{title}</strong>
                  <em>{q}</em>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="ask-result">
          <AskBox value={input} onChange={setInput} onSubmit={() => ask()} loading={loading} inputRef={inputRef} />

          <div className="ask-question-row">
            <h1 className="ask-question">{pending || current?.question}</h1>
            {!loading && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={goHome}>Suggestions</button>
            )}
          </div>

          {loading ? (
            <div className="ask-card chat-typing" aria-live="polite">
              <span className="chat-dots"><i /><i /><i /></span>
              {STATUS_STEPS[statusIdx]}
            </div>
          ) : (
            <AnswerCard key={current.id} entry={current} onRetry={() => ask(current.question)} onSave={() => save(current)} saved={savedIds.includes(current.id)} />
          )}
        </section>
      )}

      {others.length > 0 && (
        <section className="ask-recent" aria-label="Recent questions">
          <div className="ask-recent-head"><History size={15} /> Recent questions</div>
          <div className="ask-recent-list">
            {others.map((r) => (
              <button key={r.id} type="button" className="ask-recent-chip" onClick={() => setCurrentId(r.id)} disabled={loading} title="Show this answer again">
                {r.question}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
