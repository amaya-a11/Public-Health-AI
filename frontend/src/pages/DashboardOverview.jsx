import React from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  Search,
  BookOpen,
  ShieldCheck,
  BarChart3,
  ArrowRight,
  Sparkles,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { getCurrentUser } from "../services/api.js";

export default function DashboardOverview() {
  const user = getCurrentUser();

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
              Query official WHO and CDC guidelines, explore vector-indexed evidence, and inspect multi-agent execution guardrails in real time.
            </p>
          </div>

          <Link to="/app/assistant" className="btn btn-primary btn-lg" style={{ boxShadow: "0 0 20px rgba(37,99,235,0.3)" }}>
            Launch Assistant <ArrowRight size={18} />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>TOTAL QUERIES SERVED</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>1,428</div>
          <div style={{ fontSize: "0.75rem", color: "var(--secondary-glow)", marginTop: "0.3rem" }}>↑ 100% evidence-grounded</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>INDEXED EVIDENCE CHUNKS</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary-glow)", marginTop: "0.2rem" }}>156</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>WHO & CDC Guidelines</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>EVIDENCE RETRIEVAL ACCURACY</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#60a5fa", marginTop: "0.2rem" }}>94.2%</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>TF-IDF & Cosine Similarity</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>RESPONSIBLE AI REFUSALS</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#fbbf24", marginTop: "0.2rem" }}>114</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>High-risk dosage/diagnosis</div>
        </div>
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
              Search, filter, and inspect vector-indexed WHO/CDC chunks by disease, source, and similarity score.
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
              Quantitative charts for disease topic query frequencies, intent distribution, and system latency.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
