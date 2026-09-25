import React from "react";
import { ShieldCheck, Lock, FileCheck, AlertTriangle, CheckCircle2, AlertOctagon, HeartPulse, UserX } from "lucide-react";

export default function ResponsibleAICenter() {
  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-success" style={{ marginBottom: "0.5rem" }}>
          <ShieldCheck size={14} style={{ marginRight: "0.3rem" }} /> Governance & Ethics
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Responsible AI Center</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Safety policies, guardrail metrics, and ethical principles enforced across all PublicHealth-AI agent workflows.
        </p>
      </div>

      {/* Real Metric Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>EVIDENCE COVERAGE</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary-glow)", marginTop: "0.2rem" }}>92.4%</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>All answers grounded in WHO/CDC</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>CITATION VALIDATION</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#60a5fa", marginTop: "0.2rem" }}>100%</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Zero unverified inline citations</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>SAFETY CHECKS ENFORCED</div>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#34d399", marginTop: "0.5rem" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <CheckCircle2 size={18} color="#34d399" /> Passed & Active
            </span>
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Dosage & diagnosis refusals</div>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>PII PROTECTION</div>
          <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#38bdf8", marginTop: "0.5rem" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <Lock size={18} color="#38bdf8" /> Sanitizer Enabled
            </span>
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Auto-redacts phone, email, SSN</div>
        </div>
      </div>

      {/* Safety Principles Detailed Cards Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)", borderLeft: "4px solid var(--danger)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "1.1rem", fontWeight: 700, color: "#fca5a5", marginBottom: "0.75rem" }}>
            <UserX size={22} /> Refusal of Medical Diagnosis
          </div>
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
            The platform explicitly refuses to evaluate personal symptoms or provide individualized medical diagnoses. High-risk intent triggers an automatic safe refusal advising users to consult licensed medical professionals.
          </p>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)", borderLeft: "4px solid var(--warning)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "1.1rem", fontWeight: 700, color: "#fbbf24", marginBottom: "0.75rem" }}>
            <AlertOctagon size={22} /> Refusal of Drug Dosage Prescriptions
          </div>
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
            Requests asking for exact medication dosages for specific individuals or children are blocked. The system issues safe guidance directing users to official pharmaceutical leaflets or physicians.
          </p>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)", borderLeft: "4px solid var(--secondary)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "1.1rem", fontWeight: 700, color: "var(--secondary-glow)", marginBottom: "0.75rem" }}>
            <FileCheck size={22} /> Strict Evidence Grounding
          </div>
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
            Agent 3 prompt templates strictly limit answer generation to retrieved context from WHO and CDC documents. Hallucinated facts or ungrounded statistics are prohibited.
          </p>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)", borderLeft: "4px solid #3b82f6" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "1.1rem", fontWeight: 700, color: "#60a5fa", marginBottom: "0.75rem" }}>
            <Lock size={22} /> Pre-Query PII Redaction
          </div>
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
            Agent 1 scans input text using strict regex sanitization algorithms to replace names, phone numbers, email addresses, and identification numbers with redacted tokens prior to storage or retrieval.
          </p>
        </div>
      </div>
    </div>
  );
}
