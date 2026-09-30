import React, { useEffect, useState } from "react";
import { Tags, Server, Coins, Users, Target, RefreshCw, CheckCircle2, ExternalLink, Building2 } from "lucide-react";
import { getCommercialPlan, getPricing, errorMessage, getCurrentUser, isAdminUser } from "../services/api.js";

const lkr = (x) => (x === null || x === undefined ? "–" : `LKR ${Number(x).toLocaleString("en-LK", { maximumFractionDigits: 2 })}`);
const usd = (x, digits = 2) => (x === null || x === undefined ? "–" : `US$${Number(x).toFixed(digits)}`);
const num = (x) => (x === null || x === undefined ? "Unlimited" : Number(x).toLocaleString());

function Stat({ title, value, sub, color }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)" }}>
      <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>{title}</div>
      <div style={{ fontSize: "1.6rem", fontWeight: 800, color, marginTop: "0.2rem" }}>{value}</div>
      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>{sub}</div>
    </div>
  );
}

function Section({ Icon, title, children, note }) {
  return (
    <div className="card" style={{ background: "var(--bg-surface)", marginBottom: "1.5rem" }}>
      <h2 style={{ fontSize: "1.15rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.4rem" }}>
        <Icon size={20} color="var(--accent)" /> {title}
      </h2>
      {note && <p style={{ fontSize: "0.83rem", color: "var(--text-muted)", marginBottom: "1rem" }}>{note}</p>}
      {children}
    </div>
  );
}

export default function PlansDeployment() {
  // Users see the plans they can buy; admins also see measured costs, margins and deployment
  const isAdmin = isAdminUser(getCurrentUser());
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setPlan(await (isAdmin ? getCommercialPlan() : getPricing()));
    } catch (err) {
      setError(errorMessage(err, "Could not load the commercial plan."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const u = plan?.units;
  const cell = { padding: "0.6rem 0.7rem" };

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-success" style={{ marginBottom: "0.5rem" }}>
            <Tags size={14} style={{ marginRight: "0.3rem" }} /> {isAdmin ? "Commercialisation" : "Plans"}
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>{isAdmin ? "Plans & Deployment" : "Plans & Pricing"}</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", maxWidth: "820px" }}>
            {isAdmin
              ? <>Pricing built from measured costs: the token use of real answers (scripts/measure_costs.py) priced at the
                providers' published rates{plan?.prices_checked && ` (checked ${plan.prices_checked}, US$1 = LKR ${plan.usd_to_lkr})`}.</>
              : "Evidence-based public health answers for your team or organisation. Start with a free trial and upgrade when you need more."}
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div className="card" style={{ background: "rgba(239, 68, 68, 0.1)", color: "var(--text-danger)", marginBottom: "1.5rem" }}>{error}</div>}
      {loading && !plan && <div style={{ color: "var(--text-muted)" }}>Loading...</div>}

      {plan && (
        <>
          {/* Unit costs (admin) */}
          {u && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
            <Stat title="COST PER ANSWER (TYPICAL)" value={lkr(u.question_lkr)} color="var(--secondary-glow)"
              sub={`${usd(u.question_usd, 5)} · ${Math.round(u.tokens.input_mean)} input + ${Math.round(u.tokens.output_mean)} output tokens`} />
            <Stat title="COST PER ANSWER (WORST CASE)" value={lkr(u.question_worst_lkr)} color="#fbbf24"
              sub={`Longest 5% of prompts + one Evaluator revision · ${usd(u.question_worst_usd, 5)}`} />
            <Stat title="COST TO INDEX ONE PDF" value={lkr(u.document_lkr)} color="#60a5fa"
              sub={`Average ${Math.round(u.knowledge_base.chunks_per_document)} chunks × ${Math.round(u.knowledge_base.tokens_per_chunk)} tokens, embedded once`} />
            <Stat title="BLOCKED / OUT-OF-SCOPE" value="≈ LKR 0" color="#a78bfa"
              sub="Safety and Retrieval agents skip the LLM, so refusals cost only one embedding" />
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "-0.9rem", marginBottom: "1.5rem" }}>
            Measured {u.measured ? `on ${u.questions_measured} evaluation questions (${u.method === "live" ? "Gemini billing data" : "exact prompts counted by Gemini"}), ${new Date(u.measured_at).toLocaleString()}` : "values from 2026-09-30 (run measure_costs.py to refresh)"}.
            Model {plan.llm_prices.chat_model}: US${plan.llm_prices.input_per_m} / US${plan.llm_prices.output_per_m} per million input / output tokens (paid tier:{" "}
            <a href={plan.llm_prices.source} target="_blank" rel="noreferrer">source</a>).
          </p>
          </>}

          {/* Tiers */}
          <Section Icon={Coins} title="Pricing tiers"
            note={isAdmin
              ? `Quotas are fair-use limits that also cap our cost. Above the quota: LKR ${plan.overage_lkr_per_question} per question. Annual billing: ${plan.annual_discount_months} months free. Margins assume every question hits the worst-case cost.`
              : `Prices in Sri Lankan rupees. Above your plan's monthly questions: LKR ${plan.overage_lkr_per_question} per question. Pay yearly and get ${plan.annual_discount_months} months free.`}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1rem" }}>
              {plan.tiers.map((t) => (
                <div key={t.id} style={{ border: `1px solid ${t.id === "professional" ? "var(--secondary)" : "var(--border-color)"}`, borderRadius: "12px", padding: "1.1rem", background: "var(--bg-app)", display: "flex", flexDirection: "column" }}>
                  <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>{t.name}</div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", minHeight: "2.2em" }}>{t.audience}</div>
                  <div style={{ fontSize: "1.55rem", fontWeight: 800, marginTop: "0.5rem", color: "var(--secondary-glow)" }}>
                    {t.price_lkr ? lkr(t.price_lkr) : "Free"}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {t.billing}{t.price_lkr ? ` · ≈ ${usd(t.price_usd, 0)}` : ""}{t.setup_lkr ? ` · setup ${lkr(t.setup_lkr)}` : ""}
                  </div>
                  <div style={{ fontSize: "0.8rem", margin: "0.7rem 0", lineHeight: 1.6 }}>
                    <div><b>{num(t.users)}</b> users · <b>{num(t.questions)}</b> questions/month</div>
                    <div><b>{t.private_docs === null ? "Unlimited" : t.private_docs}</b> private documents</div>
                  </div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: "0.8rem", flex: 1 }}>
                    {t.features.map((f) => (
                      <li key={f} style={{ display: "flex", gap: "0.4rem", marginBottom: "0.3rem", color: f.includes("roadmap") ? "var(--text-muted)" : "var(--text-main)" }}>
                        <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: "0.15rem" }} color={f.includes("roadmap") ? "var(--text-muted)" : "var(--secondary)"} /> {f}
                      </li>
                    ))}
                  </ul>
                  {isAdmin && <div style={{ borderTop: "1px solid var(--border-color)", marginTop: "0.8rem", paddingTop: "0.6rem", fontSize: "0.74rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
                    {t.variable_cost_lkr !== undefined ? (
                      <>
                        <div>Max AI cost: {lkr(t.variable_cost_lkr)}/month</div>
                        {t.gross_margin !== undefined && (
                          <div>Gross margin ≥ <b style={{ color: "var(--secondary-glow)" }}>{Math.round(t.gross_margin * 100)}%</b> · servers covered by {t.breakeven_customers} customers</div>
                        )}
                      </>
                    ) : (
                      <div>Runs on the customer's servers and their own Gemini / Vertex AI account, so AI and hosting costs are theirs.</div>
                    )}
                  </div>}
                </div>
              ))}
            </div>
          </Section>

          {/* Deployment (admin) */}
          {plan.deployments && <Section Icon={Server} title="Deployment options"
            note={`Every component runs as a container, and the agents already talk over HTTP (phai-agent/1.0), so they can be placed on separate servers without code changes. Monthly costs include ${Math.round(plan.overhead * 100)}% for backups, TLS, monitoring and payment fees.`}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1rem" }}>
              {plan.deployments.map((d) => (
                <div key={d.id} style={{ border: "1px solid var(--border-color)", borderRadius: "12px", padding: "1.1rem", background: "var(--bg-app)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "baseline" }}>
                    <div style={{ fontWeight: 800 }}>{d.name}</div>
                    <div style={{ fontWeight: 800, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                      {d.customer_hosted ? "customer pays" : `${usd(d.monthly_usd)}/mo`}
                    </div>
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginBottom: "0.6rem" }}>{d.for}</div>
                  <p style={{ fontSize: "0.82rem", lineHeight: 1.55, marginBottom: "0.6rem" }}>{d.stack}</p>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.76rem" }}>
                    <tbody>
                      {d.items.map((it, i) => (
                        <tr key={i} style={{ borderTop: "1px solid var(--border-color)" }}>
                          <td style={{ padding: "0.3rem 0" }}>
                            {it.label}{" "}
                            <a href={it.source} target="_blank" rel="noreferrer" title="Price source"><ExternalLink size={11} /></a>
                          </td>
                          <td style={{ padding: "0.3rem 0", textAlign: "right", whiteSpace: "nowrap" }}>{usd(it.usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                    {d.customer_hosted ? `Reference sizing ≈ ${lkr(d.monthly_lkr)}/month on the customer's side. ` : `≈ ${lkr(d.monthly_lkr)}/month. `}
                    {d.capacity}
                  </div>
                </div>
              ))}
            </div>
          </Section>}

          {/* Market (admin) */}
          {plan.market && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.25rem" }}>
            {[
              { Icon: Target, title: "Target market", items: plan.market.segments },
              { Icon: Building2, title: `Business model: ${plan.market.model}`, items: plan.market.revenue_streams },
              { Icon: Users, title: "Value for customers", items: plan.market.value },
            ].map(({ Icon, title, items }) => (
              <div key={title} className="card" style={{ background: "var(--bg-surface)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 700, marginBottom: "0.6rem" }}>
                  <Icon size={18} color="var(--accent)" /> {title}
                </div>
                <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.84rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
                  {items.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </div>
            ))}
          </div>}
        </>
      )}
    </div>
  );
}
