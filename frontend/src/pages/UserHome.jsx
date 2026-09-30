import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUp, Bookmark, BookOpen, CalendarDays, CheckCircle2, History, Lock, MessageSquareText,
  RotateCcw, ShieldAlert, Sparkles, Tags, Info,
} from "lucide-react";
import { getCurrentUser, getHistory, getMyStats, getPublicHighlights } from "../services/api.js";

// Home for normal users: a quick way to ask, their own activity, and what the assistant covers.
const QUICK = [
  "What are the main symptoms of dengue fever?",
  "How is malaria transmitted to humans?",
  "Can pregnant women get the dengue vaccine?",
  "How can travellers prevent malaria?",
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function savedCount() {
  try {
    return JSON.parse(localStorage.getItem("ph_saved_answers") || "[]").length;
  } catch {
    return 0;
  }
}

function timeAgo(iso) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString();
}

function StatusPill({ item }) {
  if (item.status === "blocked") return <span className="home-pill warn"><ShieldAlert size={12} /> Declined</span>;
  if (item.citations?.length) return <span className="home-pill ok"><CheckCircle2 size={12} /> Answered</span>;
  return <span className="home-pill info"><Info size={12} /> Not covered</span>;
}

export default function UserHome() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState(null);
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    getMyStats().then(setStats).catch(() => setStats(null));
    getHistory(5).then((d) => setRecent(d.history || [])).catch(() => setRecent([]));
    getPublicHighlights().then((d) => setTopics(d.topics || [])).catch(() => {});
  }, []);

  const ask = (question) => {
    const text = (question ?? q).trim();
    if (text) navigate(`/app/assistant?q=${encodeURIComponent(text)}`);
  };

  const firstName = (user?.full_name || user?.username || "").split(" ")[0];
  const cards = [
    { icon: MessageSquareText, label: "Questions asked", value: stats?.total ?? "–", sub: stats ? `${stats.this_week} this week` : "" },
    { icon: CheckCircle2, label: "Answered with sources", value: stats?.answered ?? "–", sub: stats ? `${stats.sources_cited} citations to official documents` : "" },
    { icon: Bookmark, label: "Saved answers", value: savedCount(), sub: "Kept in this browser", to: "/app/saved" },
    { icon: ShieldAlert, label: "Declined for safety", value: stats?.blocked ?? "–", sub: "Personal diagnosis or dosing" },
  ];

  return (
    <div className="home">
      {/* Hero with a quick ask box */}
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="landing-eyebrow"><Sparkles size={14} /> Evidence-based answers</span>
          <h1>{greeting()}{firstName ? `, ${firstName}` : ""} 👋</h1>
          <p>What would you like to know today? Answers come from WHO, CDC and Ministry of Health documents, with sources.</p>
          <form className="home-ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={1000} placeholder="Ask a public health question…" aria-label="Your question" />
            <button type="submit" className="chat-send" disabled={!q.trim()} aria-label="Ask"><ArrowUp size={19} /></button>
          </form>
          <div className="home-quick">
            {QUICK.map((text) => (
              <button key={text} type="button" onClick={() => ask(text)}>{text}</button>
            ))}
          </div>
        </div>
      </section>

      <div className="home-grid">
        {/* Recent questions */}
        <section className="home-panel">
          <div className="home-panel-head">
            <h2><History size={18} /> Recent questions</h2>
            <Link to="/app/history">View all <ArrowRight size={14} /></Link>
          </div>
          {recent === null ? (
            <p className="home-muted">Loading…</p>
          ) : recent.length === 0 ? (
            <div className="home-empty">
              <MessageSquareText size={28} />
              <p>You haven't asked anything yet. Try one of the questions above.</p>
            </div>
          ) : (
            <ul className="home-recent">
              {recent.map((item) => (
                <li key={item.id}>
                  <div className="home-recent-main">
                    <span className="home-recent-q">{item.question}</span>
                    <span className="home-recent-meta">
                      <StatusPill item={item} />
                      <CalendarDays size={12} /> {timeAgo(item.timestamp)}
                    </span>
                  </div>
                  <button type="button" className="home-again" onClick={() => ask(item.question)} title="Ask again">
                    <RotateCcw size={14} /> Ask again
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="home-side">
          {/* Plan */}
          <section className="home-panel home-plan">
            <div className="home-panel-head">
              <h2><Tags size={18} /> Your plan</h2>
            </div>
            <div className="home-plan-name">Free trial</div>
            <p className="home-muted">300 questions a month for up to 3 users. Teams and organisations can upgrade for more questions and their own documents.</p>
            <Link to="/app/plans" className="btn btn-primary btn-sm">See plans <ArrowRight size={14} /></Link>
          </section>

          {/* Topics */}
          <section className="home-panel">
            <div className="home-panel-head">
              <h2><BookOpen size={18} /> What you can ask about</h2>
            </div>
            <div className="landing-tags">
              {(topics.length ? topics : ["Dengue", "Malaria"]).map((t) => (
                <button key={t} type="button" className="landing-tag home-topic" onClick={() => ask(`Tell me about ${t.toLowerCase()}`)}>{t}</button>
              ))}
              {stats?.top_topics?.filter((t) => !topics.includes(t.label)).map((t) => (
                <span key={t.label} className="landing-tag">{t.label}</span>
              ))}
            </div>
            <p className="home-muted" style={{ marginTop: "0.8rem" }}>
              Prevention, symptoms, warning signs, transmission, vaccines, treatment guidance and more. Personal diagnosis
              and medicine doses are not given: ask a doctor or pharmacist.
            </p>
          </section>

          {/* Privacy */}
          <section className="home-panel home-privacy">
            <div className="home-panel-head">
              <h2><Lock size={18} /> Your privacy</h2>
            </div>
            <ul>
              <li>Names, phone numbers and emails are removed before the AI reads a question.</li>
              <li>Your history is stored encrypted, and only you can see it.</li>
              <li>You can delete any question, or all of them, in History.</li>
            </ul>
          </section>
        </div>
      </div>

      {/* My activity (secondary: at the bottom) */}
      <section aria-label="Your activity">
        <h2 className="home-section-title">Your activity</h2>
        <div className="home-stats">
        {cards.map(({ icon: Icon, label, value, sub, to }) => {
          const body = (
            <>
              <span className="home-stat-icon"><Icon size={18} /></span>
              <strong>{value}</strong>
              <span className="home-stat-label">{label}</span>
              <span className="home-stat-sub">{sub}</span>
            </>
          );
          return to ? <Link key={label} to={to} className="home-stat">{body}</Link> : <div key={label} className="home-stat">{body}</div>;
        })}
        </div>
      </section>

    </div>
  );
}
