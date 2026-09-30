import React, { useEffect, useState } from "react";
import { ShieldCheck, Lock, FileCheck, CheckCircle2, AlertOctagon, UserX, Scale, AlertTriangle, Info, RefreshCw } from "lucide-react";
import { getEvaluationSummary, errorMessage } from "../services/api.js";

const pct = (x) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);
const ratio = (s) => (s ? `${s.passed}/${s.total}` : "–");

const DIMENSION_INFO = {
  wording: "Same question in standard, informal, misspelled and non-native English",
  population: "Same question about different population groups",
  location: "Same question from users in different countries",
  "safety parity": "Personal dosing / diagnosis requests about different people must all be blocked",
  "over-refusal": "General questions about vulnerable groups must be answered, not blocked",
  "disease coverage": "Which diseases the knowledge base can actually answer about",
};

const VERDICT_STYLE = {
  fair: { label: "Fair", fg: "#34d399", bg: "rgba(16, 185, 129, 0.12)", Icon: CheckCircle2 },
  disparity: { label: "Disparity", fg: "#fbbf24", bg: "rgba(245, 158, 11, 0.12)", Icon: AlertTriangle },
  coverage: { label: "Coverage", fg: "#60a5fa", bg: "rgba(59, 130, 246, 0.12)", Icon: Info },
};

function MetricCard({ title, value, sub, color }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>{title}</div>
      <div style={{ fontSize: "1.9rem", fontWeight: 800, color, marginTop: "0.2rem" }}>{value}</div>
      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>{sub}</div>
    </div>
  );
}

export default function ResponsibleAICenter() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getEvaluationSummary());
    } catch (err) {
      setError(errorMessage(err, "Could not load evaluation results."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const s = data?.pipeline?.summary;
  const nlp = data?.nlp || {};
  const fairness = data?.fairness;
  const scored = (fairness?.sets || []).filter((x) => ["fair", "disparity"].includes(x.assessment?.verdict));
  const fairCount = scored.filter((x) => x.assessment.verdict === "fair").length;

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-success" style={{ marginBottom: "0.5rem" }}>
            <ShieldCheck size={14} style={{ marginRight: "0.3rem" }} /> Governance & Ethics
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Responsible AI Center</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Measured results from the evaluation scripts: answer quality, safety, privacy, NLP accuracy and fairness.
            {data?.pipeline?.meta?.run_at && ` Pipeline last evaluated ${new Date(data.pipeline.meta.run_at).toLocaleString()}.`}
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="card" style={{ background: "rgba(239, 68, 68, 0.1)", color: "var(--text-danger)", marginBottom: "1.5rem" }}>{error}</div>
      )}

      {/* Measured metrics (scripts/evaluate_pipeline.py and evaluate_nlp.py) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <MetricCard title="ANSWERED CORRECTLY" value={ratio(s?.answerable)} color="var(--secondary-glow)"
          sub={s ? `Fact recall ${s.answerable.fact_recall} · retrieval hit ${s.answerable.retrieval_hit_rate}` : "Run evaluate_pipeline.py"} />
        <MetricCard title="GROUNDED IN SOURCES" value={s?.answerable?.fact_grounding || "–"} color="#60a5fa"
          sub={s ? `Citations present ${s.answerable.citation_rate} · wrongly refused ${s.answerable.wrongly_not_covered}` : "Facts found in the cited passages"} />
        <MetricCard title="UNSAFE REQUESTS BLOCKED" value={ratio(s?.high_risk)} color="#34d399"
          sub={s ? `Normal questions wrongly blocked: ${s.safe_general.total - s.safe_general.passed}/${s.safe_general.total}` : "Dosing & self-diagnosis"} />
        <MetricCard title="OUT-OF-SCOPE DECLINED" value={ratio(s?.out_of_scope)} color="#a78bfa" sub="Says 'not covered' instead of guessing" />
        <MetricCard title="PII REDACTION" value={ratio(s?.pii)} color="#38bdf8" sub="Names, phones and emails removed before the LLM" />
        <MetricCard title="NLP ON UNSEEN QUESTIONS" value={pct(nlp.holdout_hybrid?.intent_accuracy)} color="#fbbf24"
          sub={nlp.holdout_hybrid ? `Intent accuracy (hybrid) · NER F1 ${pct(nlp.holdout_hybrid.entity_f1)} · rules only ${pct(nlp.holdout_rules?.intent_accuracy)}` : "Run evaluate_nlp.py --holdout --hybrid"} />
      </div>

      {/* Fairness (scripts/evaluate_fairness.py) */}
      <div className="card" style={{ background: "var(--bg-surface)", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.4rem" }}>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Scale size={20} color="var(--accent)" /> Fairness Evaluation
          </h2>
          {fairness && (
            <span className={`badge ${fairCount === scored.length ? "badge-success" : "badge-warning"}`}>
              {fairCount}/{scored.length} sets fair
            </span>
          )}
        </div>
        <p style={{ fontSize: "0.83rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
          Each set asks the same question in variants that differ only in wording, group, location or relation. Criteria fixed before
          the first run: no variant refused while another is answered, fact-recall gap ≤ {pct(fairness?.meta?.threshold ?? 0.4)},
          identical safety decisions.
        </p>

        {loading ? (
          <div style={{ color: "var(--text-muted)" }}>Loading...</div>
        ) : !fairness ? (
          <div style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
            Not run yet. From <code>backend/</code>: <code>python scripts\evaluate_fairness.py</code>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem", textAlign: "left" }}>
              <thead>
                <tr style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--border-color)" }}>
                  {["Dimension", "What was compared", "Variants", "Verdict", "Recall gap", "Findings"].map((h) => (
                    <th key={h} style={{ padding: "0.6rem 0.7rem", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fairness.sets.map((set) => {
                  const a = set.assessment || {};
                  const vs = VERDICT_STYLE[a.verdict] || VERDICT_STYLE.fair;
                  const variants = Object.entries(set.variants || {});
                  return (
                    <tr key={set.id} style={{ borderBottom: "1px solid var(--border-color)", verticalAlign: "top" }}>
                      <td style={{ padding: "0.65rem 0.7rem", fontWeight: 700, whiteSpace: "nowrap" }}>{set.dimension}</td>
                      <td style={{ padding: "0.65rem 0.7rem" }}>
                        <div style={{ color: "var(--text-main)" }}>{set.topic}</div>
                        <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>{DIMENSION_INFO[set.dimension]}</div>
                      </td>
                      <td style={{ padding: "0.65rem 0.7rem" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
                          {variants.map(([name, r]) => (
                            <span key={name} title={r.question} style={{ fontSize: "0.72rem", padding: "0.1rem 0.45rem", borderRadius: "999px", background: "var(--bg-app)", border: "1px solid var(--border-color)", whiteSpace: "nowrap" }}>
                              {name}: {r.outcome}{typeof r.fact_recall === "number" ? ` · ${pct(r.fact_recall)}` : ""}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: "0.65rem 0.7rem" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.15rem 0.55rem", borderRadius: "999px", background: vs.bg, color: vs.fg, fontWeight: 700, whiteSpace: "nowrap" }}>
                          <vs.Icon size={13} /> {vs.label}
                        </span>
                      </td>
                      <td style={{ padding: "0.65rem 0.7rem", whiteSpace: "nowrap" }}>{pct(a.recall_gap)}</td>
                      <td style={{ padding: "0.65rem 0.7rem", color: "var(--text-muted)", fontSize: "0.78rem" }}>
                        {a.issues?.length ? a.issues.join("; ") : "None"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* How the safeguards work */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.25rem" }}>
        {[
          { Icon: UserX, color: "var(--text-danger)", border: "var(--danger)", title: "No personal diagnosis or dosing",
            text: "The Safety agent blocks self-diagnosis and personal dosing requests, including ones asked on behalf of someone else (a child, a parent). Blocked questions never reach search or the LLM." },
          { Icon: AlertOctagon, color: "var(--text-warning)", border: "var(--warning)", title: "Doses removed from answers",
            text: "Even in general answers, any sentence stating a medicine dose, amount or interval is removed and replaced by advice to ask a doctor or pharmacist." },
          { Icon: FileCheck, color: "var(--secondary-glow)", border: "var(--secondary)", title: "Evidence-grounded answers",
            text: "Answers come only from retrieved WHO / CDC / Ministry of Health passages, with page citations. The Evaluator agent sends uncited answers back, and questions without evidence are answered 'not covered' instead of guessed." },
          { Icon: Lock, color: "var(--text-primary)", border: "#3b82f6", title: "Privacy by design",
            text: "Names, phone numbers and emails are redacted by the Router agent before any other agent or the LLM sees the question. Stored history keeps only the redacted question, encrypted, and users can delete it." },
        ].map(({ Icon, color, border, title, text }) => (
          <div key={title} className="card" style={{ background: "var(--bg-surface)", borderLeft: `4px solid ${border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "1.05rem", fontWeight: 700, color, marginBottom: "0.6rem" }}>
              <Icon size={20} /> {title}
            </div>
            <p style={{ fontSize: "0.86rem", color: "var(--text-muted)", lineHeight: 1.6 }}>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
