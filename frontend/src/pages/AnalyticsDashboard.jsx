import React from "react";
import { BarChart3, TrendingUp, PieChart, Activity, ShieldCheck, Zap, BookOpen, Layers } from "lucide-react";

export default function AnalyticsDashboard() {
  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
          <BarChart3 size={14} style={{ marginRight: "0.3rem" }} /> Information Retrieval & Web Analytics (IT 3041)
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Web Analytics & System Performance</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Quantitative metrics for user queries, retrieval accuracy, intent classification distributions, and guardrail refusals.
        </p>
      </div>

      {/* Primary KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>TOTAL QUERIES PROCESSED</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>1,428</div>
          <div style={{ fontSize: "0.75rem", color: "var(--secondary-glow)", marginTop: "0.3rem" }}>↑ +14% this week</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>RETRIEVAL SUCCESS RATE</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#34d399", marginTop: "0.2rem" }}>94.2%</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Verified context matched</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>SAFETY REFUSAL RATE</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#fbbf24", marginTop: "0.2rem" }}>8.1%</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>High-risk queries blocked</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>AVG RESPONSE LATENCY</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#60a5fa", marginTop: "0.2rem" }}>340 ms</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Sub-second agent flow</div>
        </div>
      </div>

      {/* Visual Analytics Charts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "1.5rem" }}>
        {/* Chart 1: Queries by Disease Topic */}
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <BarChart3 size={18} color="var(--accent)" /> Queries by Disease Topic
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {[
              { topic: "Dengue Fever", count: 580, pct: 41, color: "#2563eb" },
              { topic: "Malaria", count: 390, pct: 27, color: "#0d9488" },
              { topic: "Tuberculosis", count: 210, pct: 15, color: "#8b5cf6" },
              { topic: "Influenza", count: 140, pct: 10, color: "#f59e0b" },
              { topic: "COVID-19", count: 108, pct: 7, color: "#06b6d4" },
            ].map((d, i) => (
              <div key={i}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.25rem" }}>
                  <span style={{ fontWeight: 600 }}>{d.topic}</span>
                  <span style={{ color: "var(--text-muted)" }}>{d.count} ({d.pct}%)</span>
                </div>
                <div style={{ width: "100%", height: "8px", background: "var(--bg-app)", borderRadius: "4px", overflow: "hidden" }}>
                  <div style={{ width: `${d.pct}%`, height: "100%", background: d.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Intent Classification Breakdown */}
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <PieChart size={18} color="var(--secondary)" /> Intent Classification Distribution
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {[
              { intent: "SYMPTOMS", pct: 45, color: "#3b82f6" },
              { intent: "PREVENTION", pct: 28, color: "#10b981" },
              { intent: "TRANSMISSION", pct: 15, color: "#06b6d4" },
              { intent: "WARNING_SIGNS", pct: 8, color: "#f59e0b" },
              { intent: "UNSUPPORTED_MEDICAL", pct: 4, color: "#ef4444" },
            ].map((item, idx) => (
              <div key={idx}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.25rem" }}>
                  <span style={{ fontWeight: 600 }}>{item.intent}</span>
                  <span style={{ color: "var(--text-muted)" }}>{item.pct}%</span>
                </div>
                <div style={{ width: "100%", height: "8px", background: "var(--bg-app)", borderRadius: "4px", overflow: "hidden" }}>
                  <div style={{ width: `${item.pct}%`, height: "100%", background: item.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Chart 3 & 4 Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1rem" }}>Risk Classification Ratio</h3>
          <div style={{ display: "flex", alignItems: "center", gap: "2rem", paddingTop: "0.5rem" }}>
            <div style={{ width: "110px", height: "110px", borderRadius: "50%", background: "conic-gradient(#10b981 0% 88%, #ef4444 88% 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: "70px", height: "70px", borderRadius: "50%", background: "var(--bg-surface)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "0.85rem" }}>
                88% Low
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.85rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "#10b981" }} />
                <span>LOW Risk Queries (88%)</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "#ef4444" }} />
                <span>HIGH Risk / Refused (12%)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1rem" }}>Top Knowledge Base Sources</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.88rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>World Health Organization (WHO)</span>
              <strong>64% of citations</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Centers for Disease Control (CDC)</span>
              <strong>28% of citations</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Ministry of Health Guidelines</span>
              <strong>8% of citations</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
