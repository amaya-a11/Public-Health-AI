import React from "react";
import { ShieldAlert, Users, Database, FileText, Settings, Activity, Lock } from "lucide-react";
import { getCurrentUser } from "../services/api.js";

export default function AdminPanel() {
  const user = getCurrentUser();

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-danger" style={{ marginBottom: "0.5rem" }}>
          <ShieldAlert size={14} style={{ marginRight: "0.3rem" }} /> System Administration
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Admin Command Center</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Role-based access control, document ingestion management, user roles, and safety audit logs.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <Users size={24} color="#60a5fa" style={{ marginBottom: "0.5rem" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>User Management</h3>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>Active Users: 12 | Admin Roles: 2</p>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <Database size={24} color="var(--secondary-glow)" style={{ marginBottom: "0.5rem" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Vector Index Control</h3>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>Chunks: 156 | Status: Ready</p>
        </div>

        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <Lock size={24} color="#fbbf24" style={{ marginBottom: "0.5rem" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Safety Refusal Logs</h3>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>Total Refusals: 114 | PII Redactions: 89</p>
        </div>
      </div>

      <div className="card" style={{ background: "var(--bg-surface)" }}>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem" }}>System Audit Logs</h3>
        <div style={{ fontSize: "0.82rem", fontFamily: "var(--font-mono)", background: "var(--bg-app)", padding: "1rem", borderRadius: "var(--radius-sm)", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <div>[2026-08-16 14:22:01] INFO | publichealth_ai | Agent 1 Query Analysis completed (Intent: SYMPTOMS, Risk: LOW)</div>
          <div>[2026-08-16 14:22:02] INFO | publichealth_ai | Agent 2 Retrieval returned 5 evidence chunks from WHO index</div>
          <div>[2026-08-16 14:22:03] INFO | publichealth_ai | Agent 3 Response generated with 3 verified citations</div>
          <div>[2026-08-16 14:22:04] INFO | publichealth_ai | Guardrails validated citations and attached public health disclaimer</div>
        </div>
      </div>
    </div>
  );
}
