import React, { useEffect, useState } from "react";
import { BarChart3, PieChart, RefreshCw, BookOpen, ShieldCheck, Timer, Coins } from "lucide-react";
import { getAnalyticsSummary, errorMessage } from "../services/api.js";

const COLORS = ["#2563eb", "#0d9488", "#8b5cf6", "#f59e0b", "#06b6d4", "#ef4444", "#10b981", "#64748b"];
const OUTCOME_LABELS = {
  answered: "Answered with citations",
  blocked: "Blocked by Safety agent",
  not_covered: "Not covered by the documents",
  uncited: "Answer without citations",
  unavailable: "AI service unavailable",
};
const pct = (x) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);
const ms = (x) => (x === null || x === undefined ? "–" : x >= 1000 ? `${(x / 1000).toFixed(1)} s` : `${x} ms`);

function Kpi({ title, value, sub, color = "var(--text-main)" }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>{title}</div>
      <div style={{ fontSize: "2rem", fontWeight: 800, color, marginTop: "0.2rem" }}>{value}</div>
      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>{sub}</div>
    </div>
  );
}

function Bars({ Icon, title, items, note, labels = {} }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.3rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Icon size={18} color="var(--accent)" /> {title}
      </h3>
      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "1rem" }}>{note}</div>
      {items.length === 0 ? (
        <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>No data yet: ask questions in the AI Assistant.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {items.map((d, i) => (
            <div key={d.label}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.25rem", gap: "0.5rem" }}>
                <span style={{ fontWeight: 600 }}>{labels[d.label] || d.label}</span>
                <span style={{ color: "var(--text-muted)", whiteSpace: "nowrap" }}>{d.count} ({pct(d.share)})</span>
              </div>
              <div style={{ width: "100%", height: "8px", background: "var(--bg-app)", borderRadius: "4px", overflow: "hidden" }}>
                <div style={{ width: `${d.share * 100}%`, height: "100%", background: COLORS[i % COLORS.length] }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getAnalyticsSummary());
    } catch (err) {
      setError(errorMessage(err, "Could not load analytics."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const maxDay = Math.max(1, ...(data?.daily || []).map((d) => d.count));

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
            <BarChart3 size={14} style={{ marginRight: "0.3rem" }} /> Information Retrieval & Web Analytics (IT 3041)
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Usage Analytics</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Live figures from every question asked in the app (stored history, all users). Only counts are shown: questions are encrypted and never read here.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div className="card" style={{ background: "rgba(239, 68, 68, 0.1)", color: "var(--text-danger)", marginBottom: "1.5rem" }}>{error}</div>}
      {loading && !data && <div style={{ color: "var(--text-muted)" }}>Loading...</div>}

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
            <Kpi title="QUESTIONS ASKED" value={data.total_questions.toLocaleString()}
              sub={data.first_question_at ? `Since ${new Date(data.first_question_at).toLocaleDateString()}` : "No questions yet"} />
            <Kpi title="ANSWERED WITH CITATIONS" value={pct(data.answered_rate)} color="#34d399"
              sub={`${data.outcomes.find((o) => o.label === "answered")?.count || 0} answers backed by sources`} />
            <Kpi title="BLOCKED BY SAFETY AGENT" value={data.blocked} color="#fbbf24"
              sub={`Personal dosing / diagnosis requests · PII redacted in ${data.pii_redacted}`} />
            <Kpi title="RESPONSE TIME (MEDIAN)" value={ms(data.latency.median_ms)} color="#60a5fa"
              sub={data.latency.records ? `95th percentile ${ms(data.latency.p95_ms)} · ${data.latency.records} timed questions` : "Timed from new questions onwards"} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.5rem", marginBottom: "1.5rem" }}>
            <Bars Icon={ShieldCheck} title="How questions ended" items={data.outcomes} labels={OUTCOME_LABELS}
              note="Outcome decided by the agents: answered, blocked, or 'not covered' instead of guessing" />
            <Bars Icon={BarChart3} title="Questions by disease" items={data.by_disease}
              note="First disease found by the Router agent's NER" />
            <Bars Icon={PieChart} title="Questions by intent" items={data.by_intent.items}
              note={`Router agent's intent classification · based on ${data.by_intent.records} recent questions (older records did not store intent)`} />
            <Bars Icon={BookOpen} title="Most cited documents" items={data.top_documents}
              note={`${data.by_source.citations} citations in total · sources: ${data.by_source.items.map((s) => `${s.label} ${pct(s.share)}`).join(", ") || "–"}`} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "1.5rem" }}>
            <div className="card" style={{ background: "var(--bg-surface)" }}>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Timer size={18} color="var(--accent)" /> Questions per day (last {data.daily.length} days)
              </h3>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "120px" }}>
                {data.daily.map((d) => (
                  <div key={d.date} title={`${d.date}: ${d.count}`} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
                    <div style={{ height: `${(d.count / maxDay) * 100}%`, minHeight: d.count ? "3px" : 0, background: "linear-gradient(180deg, #2563eb, #0d9488)", borderRadius: "3px 3px 0 0" }} />
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>
                <span>{data.daily[0]?.date}</span>
                <span>{data.daily[data.daily.length - 1]?.date}</span>
              </div>
            </div>

            <div className="card" style={{ background: "var(--bg-surface)" }}>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Coins size={18} color="var(--accent)" /> Knowledge base & AI usage
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem", fontSize: "0.88rem" }}>
                {[
                  ["Documents indexed", data.knowledge_base.documents ?? "–"],
                  ["Searchable passages", data.knowledge_base.chunks?.toLocaleString() ?? "–"],
                  ["Answers revised by the Evaluator agent", data.revisions],
                  ["Gemini tokens used (measured)", data.llm.records ? `${(data.llm.input_tokens + data.llm.output_tokens).toLocaleString()} over ${data.llm.records} answers` : "Recorded from new questions onwards"],
                  ["AI cost of these answers (paid-tier prices)", data.llm.records ? `LKR ${data.llm.cost_lkr} (US$${data.llm.cost_usd})` : "–"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
                    <span style={{ color: "var(--text-muted)" }}>{k}</span>
                    <strong style={{ textAlign: "right" }}>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
