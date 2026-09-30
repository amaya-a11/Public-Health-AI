import React, { useState } from "react";
import { ArrowRight, ArrowLeft, ChevronDown, ChevronRight, Network } from "lucide-react";

// Shows the HTTP messages the orchestrator and the agents exchanged (PHAI Agent Protocol).
// Each row is one request/reply pair; expanding it shows both JSON envelopes.
export default function ProtocolTrace({ trace = [] }) {
  const [open, setOpen] = useState(null);
  const safeTrace = Array.isArray(trace) ? trace : [];
  if (safeTrace.length === 0) return null;

  const totalMs = safeTrace.reduce((sum, t) => sum + (t?.duration_ms || 0), 0);
  const protocol = safeTrace[0]?.request?.protocol || "phai-agent/1.0";

  const fieldList = (payload) => Object.keys(payload || {}).join(", ") || "—";

  return (
    <div className="card" style={{ background: "var(--bg-surface)", marginTop: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.4rem" }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Network size={18} color="var(--accent)" /> Agent Messages (HTTP / JSON)
        </h3>
        <span className="badge badge-primary">
          {protocol} · {safeTrace.length} exchanges · {totalMs} ms
        </span>
      </div>
      <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "0.9rem" }}>
        The orchestrator sends each agent an HTTP request carrying only the fields that agent needs, and merges only the
        fields it returns. Click a row to see both JSON messages.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {safeTrace.map((t, i) => {
          const isOpen = open === i;
          const ok = t?.response?.type === "response" && t?.http_status === 200;
          return (
            <div key={t?.request?.message_id || i} style={{ border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", background: "var(--bg-app)" }}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                style={{ width: "100%", display: "grid", gridTemplateColumns: "auto 1fr auto", gap: "0.75rem", alignItems: "center", padding: "0.65rem 0.8rem", background: "transparent", border: "none", color: "var(--text-main)", cursor: "pointer", textAlign: "left" }}
              >
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>
                    {t?.step}. {t?.title}{" "}
                    <code style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 500 }}>{t?.endpoint}</code>
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "flex", flexWrap: "wrap", gap: "0.2rem 1rem", marginTop: "0.2rem" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <ArrowRight size={12} /> sent: {fieldList(t?.request?.payload)}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <ArrowLeft size={12} /> returned: {fieldList(t?.response?.payload)}
                    </span>
                  </div>
                  {t?.decision?.action && (
                    <div style={{ fontSize: "0.75rem", marginTop: "0.25rem", color: "var(--text-main)" }}>
                      <strong>decision:</strong> {t.decision.action} → {t.decision.next === "end" ? "finish" : t.decision.next}
                    </div>
                  )}
                </div>
                <span className={`badge ${ok ? "badge-success" : "badge-danger"}`} style={{ whiteSpace: "nowrap" }}>
                  {t?.http_status} · {t?.duration_ms} ms
                </span>
              </button>

              {isOpen && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "0.6rem", padding: "0 0.8rem 0.8rem" }}>
                  {[
                    ["Request (orchestrator → agent)", t?.request],
                    ["Reply (agent → orchestrator)", t?.response],
                  ].map(([label, body]) => (
                    <div key={label} style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.3rem" }}>{label}</div>
                      <pre style={{ margin: 0, padding: "0.6rem", fontSize: "0.72rem", lineHeight: 1.45, background: "var(--bg-surface)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", color: "var(--text-main)", overflowX: "auto", maxHeight: "320px", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {JSON.stringify(body, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
