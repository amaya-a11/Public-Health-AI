import React from "react";

export default function PipelineVisualizer({ steps = [], analysis = {}, responseModel = "" }) {
  const safeSteps = Array.isArray(steps) ? steps : [];
  if (safeSteps.length === 0 && (!analysis || Object.keys(analysis).length === 0)) return null;

  // Icon by agent (the route varies, so a step number no longer identifies the agent)
  const AGENT_ICONS = { router: "📥", safety: "🛡️", retrieval: "🔍", generator: "🤖", evaluator: "✅" };
  const getStepIcon = (name = "", status) => {
    if (status === "skipped") return "⏭️";
    if (status === "failed") return "❌";
    if (status === "blocked") return "🚫";
    if (status === "no_results") return "⚠️";
    const key = Object.keys(AGENT_ICONS).find((k) => name.toLowerCase().includes(k));
    return key ? AGENT_ICONS[key] : "⚙️";
  };

  const safeRiskLevel = (
    analysis?.risk_level ||
    (analysis?.is_high_risk ? "HIGH" : "LOW") ||
    "LOW"
  ).toString();

  // All entity names found by NER, e.g. "dengue, fever, children"
  const allEntities = Object.values(analysis?.entities || {}).flat();
  const diseaseText = allEntities.length > 0 ? allEntities.join(", ") : "None found";

  // Colours per agent decision/status
  const STATUS_STYLE = {
    completed: { fg: "#34d399", bg: "rgba(16, 185, 129, 0.12)", label: "done" },
    blocked: { fg: "#f87171", bg: "rgba(239, 68, 68, 0.12)", label: "blocked" },
    no_results: { fg: "#fbbf24", bg: "rgba(245, 158, 11, 0.12)", label: "no evidence" },
    warning: { fg: "#fbbf24", bg: "rgba(245, 158, 11, 0.12)", label: "sent back" },
    skipped: { fg: "#94a3b8", bg: "rgba(148, 163, 184, 0.10)", label: "skipped" },
    failed: { fg: "#f87171", bg: "rgba(239, 68, 68, 0.12)", label: "failed" },
  };
  const styleOf = (status) => STATUS_STYLE[status] || STATUS_STYLE.completed;
  const ran = safeSteps.filter((s) => s?.status !== "skipped");
  const skipped = safeSteps.filter((s) => s?.status === "skipped");
  const shortName = (n = "") => n.replace(" Agent", "").replace("Response ", "");

  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.9rem" }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>⛓️ Agent Decisions & Route</h3>
        <span className="badge badge-primary">
          {ran.length} agent turns{skipped.length ? ` · ${skipped.length} skipped` : ""}
        </span>
      </div>

      {/* The route the agents chose, e.g. Router → Safety → Evaluator */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.35rem", padding: "0.6rem 0.75rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", marginBottom: "0.9rem", fontSize: "0.82rem" }}>
        <span style={{ color: "var(--text-muted)", fontWeight: 700, marginRight: "0.25rem" }}>Route:</span>
        {ran.map((s, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span style={{ color: "var(--text-dim)" }}>→</span>}
            <span style={{ padding: "0.1rem 0.5rem", borderRadius: "999px", background: styleOf(s.status).bg, color: styleOf(s.status).fg, fontWeight: 700 }}>
              {shortName(s?.name || s?.agent)}
            </span>
          </React.Fragment>
        ))}
        {skipped.length > 0 && (
          <span style={{ color: "var(--text-muted)", marginLeft: "0.5rem" }}>
            (skipped: {skipped.map((s) => shortName(s?.name || s?.agent)).join(", ")})
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {safeSteps.map((s, idx) => {
          const stepNum = s?.step || idx + 1;
          const status = s?.status || "completed";
          const st = styleOf(status);
          const name = s?.name || s?.agent || `Step ${stepNum}`;
          const detail = s?.detail || s?.details || "";
          return (
            <div
              key={`${stepNum}-${name}`}
              style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: "0.75rem", alignItems: "start", padding: "0.65rem 0.8rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderLeft: `3px solid ${st.fg}`, borderRadius: "var(--radius-sm)", opacity: status === "skipped" ? 0.65 : 1 }}
            >
              <span style={{ fontSize: "1.1rem" }}>{getStepIcon(name, status)}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "var(--text-main)" }}>
                  {status === "skipped" ? name : `${stepNum}. ${name}`}
                  {s?.decision && status !== "skipped" && (
                    <code style={{ marginLeft: "0.5rem", fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 500 }}>decision: {s.decision}</code>
                  )}
                </div>
                {detail && <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem", overflowWrap: "anywhere" }}>{detail}</div>}
              </div>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, padding: "0.15rem 0.5rem", borderRadius: "999px", background: st.bg, color: st.fg, whiteSpace: "nowrap", textTransform: "uppercase" }}>
                {st.label}
              </span>
            </div>
          );
        })}
      </div>

      {analysis && Object.keys(analysis).length > 0 && (
        <div className="pipeline-analysis-bar">
          <div className="analysis-item">
            <span className="label">Detected Intent:</span>
            <span className="val intent-tag">{analysis?.intent || "DISEASE_INFORMATION"}</span>
          </div>
          <div className="analysis-item">
            <span className="label">Risk Level:</span>
            <span className={`val risk-tag risk-${safeRiskLevel.toLowerCase()}`}>
              {safeRiskLevel}
            </span>
          </div>
          <div className="analysis-item">
            <span className="label">Medical NER Entities:</span>
            <span className="val entity-tag">
              {diseaseText}
            </span>
          </div>
          <div className="analysis-item">
            <span className="label">PII Status:</span>
            <span className={`val pii-tag ${analysis?.pii_detected ? "pii-alert" : "pii-clean"}`}>
              {analysis?.pii_detected ? "REDACTED" : "CLEAN"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
