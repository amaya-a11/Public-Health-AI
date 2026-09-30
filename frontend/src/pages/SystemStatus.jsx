import React, { useState, useEffect } from "react";
import { Activity, CheckCircle2, XCircle, Database, Bot, Cpu, RefreshCw, Layers } from "lucide-react";
import { getSystemHealth, errorMessage } from "../services/api.js";

const OK = { fg: "#34d399", bg: "rgba(16, 185, 129, 0.12)" };
const BAD = { fg: "#f87171", bg: "rgba(239, 68, 68, 0.12)" };

function StatusBadge({ status }) {
  const ok = status === "ok";
  const s = ok ? OK : BAD;
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.15rem 0.55rem", borderRadius: "999px", background: s.bg, color: s.fg, fontWeight: 700, fontSize: "0.75rem" }}>
      <Icon size={12} /> {ok ? "Operational" : status}
    </span>
  );
}

function ServiceCard({ Icon, name, status, lines }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "rgba(59, 130, 246, 0.15)", color: "var(--text-primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={20} />
        </div>
        <StatusBadge status={status} />
      </div>
      <h4 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.3rem" }}>{name}</h4>
      {lines.filter(Boolean).map((l) => (
        <div key={l} style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{l}</div>
      ))}
    </div>
  );
}

export default function SystemStatus() {
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");

  const runCheck = async () => {
    setLoading(true);
    setError("");
    try {
      setHealth(await getSystemHealth());
    } catch (err) {
      setError(errorMessage(err, "Health check failed: the backend may be offline."));
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, []);

  const svc = health?.services || {};
  const agents = health?.agents || [];
  const healthy = health?.status === "ok";

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-success" style={{ marginBottom: "0.5rem" }}>
            <Activity size={14} style={{ marginRight: "0.3rem" }} /> Infrastructure Monitoring
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>System Status</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Live checks run when this page loads: database ping, vector store contents, and a {health?.protocol || "phai-agent/1.0"} handshake with each agent over HTTP.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={runCheck} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spinner" : ""} /> {loading ? "Checking..." : "Run checks again"}
        </button>
      </div>

      {error && <div className="card" style={{ background: "rgba(239, 68, 68, 0.1)", color: "var(--text-danger)", marginBottom: "1.5rem" }}>{error}</div>}

      {health && (
        <>
          <div className="card" style={{ background: "var(--bg-surface)", borderLeft: `4px solid ${healthy ? "var(--secondary)" : "var(--warning)"}`, marginBottom: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: healthy ? "#10b981" : "#f59e0b" }} />
              <div>
                <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>{healthy ? "All components operational" : "Some components need attention"}</h3>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                  Checked {new Date(health.checked_at).toLocaleTimeString()} · Environment: {health.environment} · Protocol: {health.protocol}
                </p>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
            <ServiceCard Icon={Database} name="MongoDB Atlas" status={svc.mongodb_atlas?.status}
              lines={[svc.mongodb_atlas?.latency_ms !== undefined && `Ping: ${svc.mongodb_atlas.latency_ms} ms`, svc.mongodb_atlas?.detail, "Users, documents, encrypted history"]} />
            <ServiceCard Icon={Layers} name="Vector store" status={svc.vector_store?.status}
              lines={[svc.vector_store?.chunks !== undefined && `${svc.vector_store.chunks.toLocaleString()} passages from ${svc.vector_store.documents} documents`,
                svc.vector_store?.embedding_model && `Embeddings: ${svc.vector_store.embedding_model}`, svc.vector_store?.retrieval]} />
            <ServiceCard Icon={Cpu} name="Gemini LLM" status={svc.gemini?.status}
              lines={[svc.gemini?.detail, "Not called by this check (it would use quota)"]} />
          </div>

          <h2 style={{ fontSize: "1.15rem", fontWeight: 800, marginBottom: "0.8rem" }}>Agents</h2>
          <div className="card" style={{ background: "var(--bg-surface)", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem", textAlign: "left" }}>
              <thead>
                <tr style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--border-color)" }}>
                  {["Agent", "Endpoint", "Contract", "Round trip", "Status", "Check result"].map((h) => (
                    <th key={h} style={{ padding: "0.55rem 0.7rem", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.name} style={{ borderBottom: "1px solid var(--border-color)" }}>
                    <td style={{ padding: "0.55rem 0.7rem", fontWeight: 700, whiteSpace: "nowrap" }}><Bot size={14} style={{ verticalAlign: "-2px" }} /> {a.title}</td>
                    <td style={{ padding: "0.55rem 0.7rem" }}><code>{a.endpoint}</code></td>
                    <td style={{ padding: "0.55rem 0.7rem", whiteSpace: "nowrap" }}>{a.inputs} in / {a.outputs} out</td>
                    <td style={{ padding: "0.55rem 0.7rem" }}>{a.latency_ms} ms</td>
                    <td style={{ padding: "0.55rem 0.7rem" }}><StatusBadge status={a.status} /></td>
                    <td style={{ padding: "0.55rem 0.7rem", color: "var(--text-muted)", fontSize: "0.78rem" }}>{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
