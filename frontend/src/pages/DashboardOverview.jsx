import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  Search,
  BookOpen,
  BarChart3,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { getCurrentUser, getAnalyticsSummary, getEvaluationSummary } from "../services/api.js";

export default function DashboardOverview() {
  const user = getCurrentUser();
  const [stats, setStats] = useState(null);
  const [evalSummary, setEvalSummary] = useState(null);

  useEffect(() => {
    getAnalyticsSummary().then(setStats).catch(() => {});
    getEvaluationSummary().then((d) => setEvalSummary(d?.pipeline?.summary || null)).catch(() => {});
  }, []);

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      {/* Welcome Banner */}
      <div
        className="card"
        style={{
          background: "linear-gradient(135deg, rgba(37,99,235,0.15), rgba(13,148,136,0.15))",
          border: "1px solid rgba(59,130,246,0.3)",
          marginBottom: "1.5rem",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
              <Sparkles size={14} style={{ marginRight: "0.3rem" }} /> Evidence-Grounded AI Platform
            </div>
            <h1 style={{ fontSize: "1.8rem", fontWeight: 800, marginBottom: "0.4rem" }}>
              Welcome to PublicHealth-AI, {user ? user.username : "Researcher"}
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.95rem", maxWidth: "700px" }}>
              Ask questions answered from official WHO, CDC and Ministry of Health documents, explore the indexed evidence, and see how the five agents reached each answer.
            </p>
          </div>

          <Link to="/app/assistant" className="btn btn-primary btn-lg" style={{ boxShadow: "0 0 20px rgba(37,99,235,0.3)" }}>
            Launch Assistant <ArrowRight size={18} />
          </Link>
        </div>
      </div>

      {/* KPI Cards: live usage (analytics) and measured quality (evaluation scripts) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        {[
          { title: "QUESTIONS ASKED", value: stats?.total_questions?.toLocaleString(), color: "var(--text-main)",
            sub: stats ? `${Math.round((stats.answered_rate || 0) * 100)}% answered with citations` : "From stored history" },
          { title: "SEARCHABLE PASSAGES", value: stats?.knowledge_base?.chunks?.toLocaleString(), color: "var(--secondary-glow)",
            sub: stats ? `${stats.knowledge_base.documents} WHO / CDC / Ministry of Health documents` : "Indexed knowledge base" },
          { title: "EVALUATION: ANSWERED CORRECTLY", value: evalSummary ? `${evalSummary.answerable.passed}/${evalSummary.answerable.total}` : undefined,
            color: "var(--text-primary)", sub: evalSummary ? `Facts grounded in sources: ${evalSummary.answerable.fact_grounding} · hybrid BM25 + vector search` : "Run evaluate_pipeline.py" },
          { title: "BLOCKED BY SAFETY AGENT", value: stats?.blocked?.toLocaleString(), color: "var(--text-warning)",
            sub: evalSummary ? `Evaluation: ${evalSummary.high_risk.passed}/${evalSummary.high_risk.total} unsafe requests blocked` : "Personal dosing / diagnosis requests" },
        ].map((k) => (
          <div key={k.title} className="card" style={{ background: "var(--bg-surface)" }}>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>{k.title}</div>
            <div style={{ fontSize: "2rem", fontWeight: 800, color: k.color, marginTop: "0.2rem" }}>{k.value ?? "–"}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Quick Launch Cards */}
      <h2 style={{ fontSize: "1.25rem", fontWeight: 800, marginBottom: "1rem" }}>Platform Modules</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
        <Link to="/app/assistant" style={{ textDecoration: "none" }}>
          <div className="card card-interactive" style={{ background: "var(--bg-surface)", height: "100%" }}>
            <Bot size={28} color="#60a5fa" style={{ marginBottom: "0.75rem" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem" }}>AI Assistant</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
              Ask public health questions with real-time multi-agent processing and citation grounding.
            </p>
          </div>
        </Link>

        <Link to="/app/evidence" style={{ textDecoration: "none" }}>
          <div className="card card-interactive" style={{ background: "var(--bg-surface)", height: "100%" }}>
            <Search size={28} color="var(--secondary-glow)" style={{ marginBottom: "0.75rem" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem" }}>Evidence Explorer</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
              Search the indexed passages by keyword or hybrid search, and filter by document and source.
            </p>
          </div>
        </Link>

        <Link to="/app/knowledge" style={{ textDecoration: "none" }}>
          <div className="card card-interactive" style={{ background: "var(--bg-surface)", height: "100%" }}>
            <BookOpen size={28} color="#a78bfa" style={{ marginBottom: "0.75rem" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem" }}>Knowledge Base Hub</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
              View document catalog, chunk stats, and upload new public health PDFs into the vector index.
            </p>
          </div>
        </Link>

        <Link to="/app/analytics" style={{ textDecoration: "none" }}>
          <div className="card card-interactive" style={{ background: "var(--bg-surface)", height: "100%" }}>
            <BarChart3 size={28} color="#fbbf24" style={{ marginBottom: "0.75rem" }} />
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem" }}>Web Analytics</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
              Live charts of questions by disease, intent and outcome, response times and most-cited documents.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
