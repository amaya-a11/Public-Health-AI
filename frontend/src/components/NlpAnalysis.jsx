import React from "react";
import { Brain, Tags } from "lucide-react";

// Colours per entity label (NER). Unknown labels fall back to grey.
const LABEL_STYLE = {
  DISEASE: { bg: "rgba(239, 68, 68, 0.18)", fg: "#f87171" },
  SYMPTOM: { bg: "rgba(245, 158, 11, 0.18)", fg: "#fbbf24" },
  DRUG: { bg: "rgba(139, 92, 246, 0.18)", fg: "#a78bfa" },
  VACCINE: { bg: "rgba(16, 185, 129, 0.18)", fg: "#34d399" },
  VECTOR: { bg: "rgba(234, 88, 12, 0.18)", fg: "#fb923c" },
  PATHOGEN: { bg: "rgba(236, 72, 153, 0.18)", fg: "#f472b6" },
  TEST: { bg: "rgba(6, 182, 212, 0.18)", fg: "#22d3ee" },
  PREVENTION_MEASURE: { bg: "rgba(34, 197, 94, 0.18)", fg: "#4ade80" },
  POPULATION: { bg: "rgba(59, 130, 246, 0.18)", fg: "#60a5fa" },
  LOCATION: { bg: "rgba(20, 184, 166, 0.18)", fg: "#2dd4bf" },
  AGE: { bg: "rgba(148, 163, 184, 0.2)", fg: "#cbd5e1" },
  DATE: { bg: "rgba(148, 163, 184, 0.2)", fg: "#cbd5e1" },
};
const styleFor = (label) => LABEL_STYLE[label] || { bg: "rgba(148, 163, 184, 0.2)", fg: "#cbd5e1" };

const METHOD_LABEL = {
  rules: "Rule cues",
  "embedding-knn": "Embedding similarity (k-NN)",
  llm: "LLM classification",
};

// Shows what the Router agent's NLP found: the (redacted) question with each named entity
// highlighted in place, plus the detected intent, how it was decided, and why.
export default function NlpAnalysis({ analysis }) {
  const text = analysis?.analyzed_text || "";
  const spans = Array.isArray(analysis?.entity_spans) ? analysis.entity_spans : [];
  if (!text && !analysis?.intent) return null;

  // Rebuild the question as plain text runs and highlighted entity runs
  const parts = [];
  let cursor = 0;
  spans.forEach((e, i) => {
    if (e.start > cursor) parts.push(<span key={`t${i}`}>{text.slice(cursor, e.start)}</span>);
    const st = styleFor(e.label);
    parts.push(
      <mark
        key={`e${i}`}
        title={`${e.label}: ${e.normalized}`}
        style={{ background: st.bg, color: "var(--text-main)", borderBottom: `2px solid ${st.fg}`, borderRadius: "4px", padding: "0.05rem 0.3rem", margin: "0 0.1rem" }}
      >
        {text.slice(e.start, e.end)}
        <sup style={{ color: st.fg, fontSize: "0.62rem", fontWeight: 700, marginLeft: "0.25rem" }}>{e.label}</sup>
      </mark>
    );
    cursor = e.end;
  });
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);

  const labelsUsed = [...new Set(spans.map((e) => e.label))];
  const confidence = typeof analysis?.intent_confidence === "number" ? `${Math.round(analysis.intent_confidence * 100)}%` : null;
  const cues = Array.isArray(analysis?.intent_cues) ? analysis.intent_cues : [];

  return (
    <div className="card" style={{ background: "var(--bg-surface)", marginTop: "1.25rem" }}>
      <h3 style={{ fontSize: "1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.3rem" }}>
        <Brain size={18} color="var(--accent)" /> NLP Analysis (Router Agent)
      </h3>
      <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "0.9rem" }}>
        Named-entity recognition and intent classification run on the question after personal details are removed
        and spelling is corrected.
      </p>

      {analysis?.spelling_corrections?.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem", marginBottom: "0.8rem", fontSize: "0.78rem" }}>
          <span style={{ fontWeight: 700, color: "var(--text-muted)" }}>Spelling corrected:</span>
          {analysis.spelling_corrections.map((c) => (
            <span key={`${c.from}-${c.to}`} className="badge badge-warning" style={{ textTransform: "none" }}>
              <s style={{ opacity: 0.7 }}>{c.from}</s> → {c.to}
            </span>
          ))}
        </div>
      )}

      <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.35rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
        <Tags size={13} /> Named entities ({spans.length})
      </div>
      <div style={{ padding: "0.8rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", lineHeight: 2.1, fontSize: "0.95rem" }}>
        {parts.length ? parts : <span style={{ color: "var(--text-muted)" }}>{text || "—"}</span>}
      </div>
      {spans.length === 0 && (
        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.4rem" }}>No medical entities recognised in this question.</div>
      )}
      {labelsUsed.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.6rem" }}>
          {spans.map((e, i) => {
            const st = styleFor(e.label);
            return (
              <span key={i} style={{ fontSize: "0.74rem", padding: "0.15rem 0.5rem", borderRadius: "999px", background: st.bg, color: st.fg, fontWeight: 600 }}>
                {e.label}: {e.normalized}
              </span>
            );
          })}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.75rem", marginTop: "1rem" }}>
        <div style={{ padding: "0.7rem 0.8rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)" }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>DETECTED INTENT</div>
          <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>{analysis?.intent || "—"}</div>
          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
            {METHOD_LABEL[analysis?.intent_method] || analysis?.intent_method || "Rule cues"}
            {confidence && ` · confidence ${confidence}`}
          </div>
        </div>
        <div style={{ padding: "0.7rem 0.8rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", minWidth: 0 }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>WHY THIS INTENT</div>
          {cues.length ? (
            <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.1rem", fontSize: "0.78rem", color: "var(--text-main)" }}>
              {cues.slice(0, 4).map((c, i) => (
                <li key={i} style={{ overflowWrap: "anywhere" }}>{c}</li>
              ))}
            </ul>
          ) : (
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>No cue words matched; default intent used.</div>
          )}
        </div>
      </div>
    </div>
  );
}
