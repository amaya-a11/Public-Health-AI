import React from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowLeft, BookOpen, Bot, CheckCircle2, Lock, Quote, ShieldCheck } from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";

// Split-screen frame for Login and Register: a branded showcase (matching the landing page) on the
// left, the form on the right. On phones the showcase shrinks to a compact header.
const POINTS = [
  { icon: BookOpen, text: "Answers only from WHO, CDC and Ministry of Health documents" },
  { icon: Quote, text: "Every claim linked to the page it came from" },
  { icon: ShieldCheck, text: "No personal diagnosis or medicine doses: safety first" },
  { icon: Lock, text: "Personal details removed, history encrypted" },
];

export default function AuthShell({ children }) {
  return (
    <div className="auth-split">
      <aside className="auth-showcase">
        <div className="auth-showcase-inner">
          <Link to="/" className="auth-showcase-brand">
            <span className="auth-showcase-mark"><Activity size={20} /></span>
            PublicHealth-AI
          </Link>

          <div className="auth-showcase-copy">
            <h2>Trusted public health answers, in seconds.</h2>
            <p>Five cooperating AI agents read official guidelines for you and answer in plain language, with sources you can check.</p>
            <ul>
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text}><span><Icon size={16} /></span> {text}</li>
              ))}
            </ul>
          </div>

          <div className="auth-showcase-card" aria-label="Example answer">
            <div className="auth-showcase-q">How is malaria transmitted to humans?</div>
            <div className="auth-showcase-a">
              <div className="auth-showcase-a-head"><Bot size={14} /> PublicHealth-AI</div>
              Malaria spreads through the bites of infected female <em>Anopheles</em> mosquitoes [1].
              <div className="auth-showcase-trust"><CheckCircle2 size={12} /> Safety checked · cited source</div>
            </div>
          </div>

        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-panel-top">
          <Link to="/" className="auth-back"><ArrowLeft size={16} /> Home</Link>
          <ThemeToggle />
        </div>
        <div className="auth-panel-body">{children}</div>
      </main>
    </div>
  );
}
