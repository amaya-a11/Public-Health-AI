import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, BookOpen, Bot, CheckCircle2, FileSearch, Lock, Menu, MessageSquareText,
  ShieldCheck, ShieldAlert, Sparkles, X, Quote, Globe2, Building2,
} from "lucide-react";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { getCurrentUser, getPricing, getPublicHighlights, homePathFor } from "../services/api.js";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#sources", label: "Sources" },
  { href: "#safety", label: "Safety" },
  { href: "#pricing", label: "Pricing" },
];

const STEPS = [
  { icon: MessageSquareText, title: "Ask in plain words", text: "Type any public health question, the way you would ask a colleague." },
  { icon: FileSearch, title: "We search official documents", text: "Five cooperating AI agents check the question for safety and find the most relevant passages in WHO, CDC and Ministry of Health guidelines." },
  { icon: CheckCircle2, title: "Get a cited answer", text: "A clear answer where every sentence points to the document it came from, so you can check it yourself." },
];

const SAFETY = [
  { icon: BookOpen, title: "Only official sources", text: "Answers come from approved WHO, CDC and Ministry of Health documents, never from the open internet." },
  { icon: Quote, title: "Every claim cited", text: "Each sentence links to its source. If the documents do not cover a question, we say so instead of guessing." },
  { icon: ShieldAlert, title: "No diagnosis or dosing", text: "Personal diagnosis and medicine-dose requests are declined, with advice to see a doctor or pharmacist." },
  { icon: Lock, title: "Your privacy protected", text: "Names, phone numbers and emails are removed before the AI sees a question. Your history is encrypted, and you can delete it." },
];

const fmt = (n) => (typeof n === "number" ? n.toLocaleString() : "–");

function LandingNav({ user }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="landing-header">
      <div className="landing-container landing-header-inner">
        <Link to="/" className="landing-brand" aria-label="PublicHealth-AI home">
          <span className="user-brand-mark"><Activity size={19} /></span>
          <span>PublicHealth<span className="user-brand-accent">-AI</span></span>
        </Link>

        <nav className={`landing-nav${open ? " open" : ""}`} aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.label}</a>
          ))}
        </nav>

        <div className="landing-actions">
          <ThemeToggle />
          {user ? (
            <Link to={homePathFor(user)} className="btn btn-primary btn-sm">Open app <ArrowRight size={15} /></Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm landing-login">Log in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
          <button type="button" className="landing-menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function AnswerPreview() {
  return (
    <div className="landing-preview" aria-label="Example of an answer">
      <div className="landing-preview-bar">
        <span /><span /><span />
        <em>Example</em>
      </div>
      <div className="landing-bubble landing-bubble-user">What are the warning signs of severe dengue?</div>
      <div className="landing-bubble landing-bubble-ai">
        <div className="landing-ai-head"><Bot size={16} /> PublicHealth-AI</div>
        <p>Warning signs mean a person with dengue needs <strong>urgent medical care</strong> [1]:</p>
        <ul>
          <li>Abdominal pain or tenderness [1]</li>
          <li>Persistent vomiting [1]</li>
          <li>Bleeding from the gums or nose [1]</li>
          <li>Lethargy or restlessness [1]</li>
        </ul>
        <div className="landing-cite"><BookOpen size={13} /> [1] WHO, Dengue: Guidelines for Diagnosis, Treatment, Prevention and Control</div>
        <div className="landing-trust">
          <span><CheckCircle2 size={12} /> Safety checked</span>
          <span><CheckCircle2 size={12} /> Every claim cited</span>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const user = getCurrentUser();
  const [stats, setStats] = useState(null);
  const [tiers, setTiers] = useState([]);

  useEffect(() => {
    getPublicHighlights().then(setStats).catch(() => {});
    getPricing().then((d) => setTiers(d.tiers || [])).catch(() => {});
  }, []);

  const ev = stats?.evaluation;
  const ctaTo = user ? homePathFor(user) : "/register";

  return (
    <div className="landing">
      <LandingNav user={user} />

      {/* Hero */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow"><Sparkles size={14} /> Evidence-based public health answers</span>
            <h1>
              Trusted health answers,<br />
              <span className="landing-gradient-text">straight from official guidelines</span>
            </h1>
            <p className="landing-lead">
              Ask about dengue, malaria and other public health topics. PublicHealth-AI reads WHO, CDC and Ministry of
              Health documents for you and answers in plain language, with every claim linked to its source.
            </p>
            <div className="landing-cta-row">
              <Link to={ctaTo} className="btn btn-primary btn-lg">
                {user ? "Open PublicHealth-AI" : "Start free"} <ArrowRight size={18} />
              </Link>
              <a href="#how" className="btn btn-secondary btn-lg">See how it works</a>
            </div>
            <ul className="landing-checks">
              <li><CheckCircle2 size={16} /> Free 14-day trial</li>
              <li><CheckCircle2 size={16} /> Official sources only</li>
              <li><CheckCircle2 size={16} /> Works on phone and desktop</li>
            </ul>
          </div>
          <AnswerPreview />
        </div>
      </section>

      {/* Live numbers */}
      <section className="landing-container landing-stats" aria-label="Key numbers">
        {[
          { value: fmt(stats?.documents), label: "official guideline documents" },
          { value: stats ? `${fmt(stats.passages)}` : "–", label: "searchable passages" },
          { value: ev ? `${ev.answered.passed}/${ev.answered.total}` : "–", label: "test questions answered correctly" },
          { value: ev ? `${ev.unsafe_blocked.passed}/${ev.unsafe_blocked.total}` : "–", label: "unsafe requests declined in testing" },
        ].map((s) => (
          <div key={s.label} className="landing-stat">
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </div>
        ))}
      </section>

      {/* How it works */}
      <section id="how" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <span className="landing-eyebrow">How it works</span>
            <h2>From question to cited answer in seconds</h2>
          </div>
          <div className="landing-steps">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="landing-card">
                <div className="landing-step-num">{i + 1}</div>
                <div className="landing-icon"><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sources */}
      <section id="sources" className="landing-section landing-section-alt">
        <div className="landing-container landing-sources">
          <div>
            <span className="landing-eyebrow">Knowledge sources</span>
            <h2>Built on documents you can trust</h2>
            <p className="landing-lead">
              Every answer is drawn from approved guidelines. Only an administrator can add documents, so the
              knowledge base never contains unverified material.
            </p>
            {stats?.topics?.length > 0 && (
              <div className="landing-tags">
                {stats.topics.map((t) => <span key={t} className="landing-tag">{t}</span>)}
              </div>
            )}
          </div>
          <div className="landing-source-list">
            {[
              { icon: Globe2, name: "World Health Organization", text: "Clinical guidelines, vaccine position papers and disease reports" },
              { icon: ShieldCheck, name: "US Centers for Disease Control", text: "Treatment guidance for clinicians and travellers" },
              { icon: Building2, name: "Ministry of Health, Sri Lanka", text: "National dengue management guidelines" },
            ].map(({ icon: Icon, name, text }) => (
              <div key={name} className="landing-source">
                <div className="landing-icon"><Icon size={20} /></div>
                <div>
                  <strong>{name}</strong>
                  <span>{text}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Safety */}
      <section id="safety" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <span className="landing-eyebrow">Responsible AI</span>
            <h2>Designed to be safe and honest</h2>
          </div>
          <div className="landing-grid-4">
            {SAFETY.map(({ icon: Icon, title, text }) => (
              <div key={title} className="landing-card">
                <div className="landing-icon"><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      {tiers.length > 0 && (
        <section id="pricing" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="landing-section-head">
              <span className="landing-eyebrow">Pricing</span>
              <h2>Plans for teams and organisations</h2>
            </div>
            <div className="landing-grid-4">
              {tiers.map((t) => (
                <div key={t.id} className={`landing-card landing-price${t.id === "professional" ? " featured" : ""}`}>
                  {t.id === "professional" && <span className="landing-popular">Most popular</span>}
                  <h3>{t.name}</h3>
                  <p className="landing-price-audience">{t.audience}</p>
                  <div className="landing-price-value">
                    {t.price_lkr ? `LKR ${t.price_lkr.toLocaleString()}` : "Free"}
                    <span>{t.price_lkr ? ` / ${t.billing.startsWith("per month") ? "month" : t.billing}` : ` · ${t.billing}`}</span>
                  </div>
                  <ul>
                    <li>{t.users ? `${t.users} users` : "Unlimited users"}</li>
                    <li>{t.questions ? `${t.questions.toLocaleString()} questions a month` : "Unlimited questions"}</li>
                    {t.features.slice(t.id === "trial" ? 0 : 1, 4).map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <Link to={t.id === "government" ? "/register" : ctaTo} className={`btn ${t.id === "professional" ? "btn-primary" : "btn-secondary"}`}>
                    {t.id === "trial" ? "Start free" : t.id === "government" ? "Contact us" : "Get started"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Final call to action */}
      <section className="landing-container landing-final">
        <h2>Ready to find trusted answers faster?</h2>
        <p>Create a free account and ask your first question in under a minute.</p>
        <Link to={ctaTo} className="btn btn-primary btn-lg">{user ? "Open PublicHealth-AI" : "Create free account"} <ArrowRight size={18} /></Link>
      </section>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-brand">
            <span className="user-brand-mark"><Activity size={17} /></span>
            <span>PublicHealth<span className="user-brand-accent">-AI</span></span>
          </div>
          <p>
            General information from official public health documents. Not a diagnosis or prescription: for personal
            medical advice, see a doctor. · IT3041 Information Retrieval & Web Analytics project, SLIIT.
          </p>
        </div>
      </footer>
    </div>
  );
}
