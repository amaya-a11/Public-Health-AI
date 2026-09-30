import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, Sparkles, Tags, Info, X, Building2, ChevronDown } from "lucide-react";
import { getPricing, errorMessage } from "../services/api.js";

// Plans page for normal users: what each plan includes and costs. Internal costs, margins and
// deployment details are on the admin version of this page (PlansDeployment).
const CURRENT = "trial"; // every self-registered account starts on the free trial

const FAQ = [
  { q: "What counts as a question?", a: "Every question you send counts once, whatever the answer. Opening an earlier answer again from Recent or History does not count." },
  { q: "What happens if we go over our monthly questions?", a: "Nothing stops working. Extra questions are charged per question at the rate shown under the plans, on the next invoice." },
  { q: "Can we add our own documents?", a: "Yes, from the Professional plan. Your administrator adds approved PDFs (for example local guidelines), and answers can then cite them too." },
  { q: "Is our data used to train AI?", a: "In production, PublicHealth-AI runs on the paid tier of the AI service, which does not use questions to train its models. Personal details are also removed before the AI reads a question, and your history is stored encrypted." },
  { q: "Can the system be installed on our own servers?", a: "Yes, with the Government / private deployment plan: it runs inside your own network or government cloud, so documents and questions never leave it." },
];

function lkr(n) {
  return `LKR ${Math.round(n).toLocaleString()}`;
}

export default function UserPlans() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [yearly, setYearly] = useState(false);
  const [upgrade, setUpgrade] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    getPricing().then(setData).catch((err) => setError(errorMessage(err, "Could not load the plans.")));
  }, []);

  // The upgrade dialog closes with Escape as well as the close button
  useEffect(() => {
    if (!upgrade) return undefined;
    const onKey = (e) => e.key === "Escape" && setUpgrade(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [upgrade]);

  const months = 12 - (data?.annual_discount_months ?? 2);

  const priceOf = (t) => {
    if (!t.price_lkr) return { main: "Free", sub: t.billing };
    if (t.id === "government") return { main: lkr(t.price_lkr), sub: "per month, annual licence", note: t.setup_lkr ? `+ ${lkr(t.setup_lkr)} one-time setup` : "" };
    if (yearly) return { main: lkr((t.price_lkr * months) / 12), sub: "per month, billed yearly", note: `${lkr(t.price_lkr * months)} a year` };
    return { main: lkr(t.price_lkr), sub: "per month" };
  };

  return (
    <div className="plans-page">
      <header className="plans-hero">
        <span className="landing-eyebrow"><Tags size={14} /> Plans & pricing</span>
        <h1>Simple plans for every team</h1>
        <p>Start free. Upgrade when your team needs more questions, more people or its own documents.</p>

        <div className="plans-toggle" role="group" aria-label="Billing period">
          <button type="button" className={!yearly ? "active" : ""} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" className={yearly ? "active" : ""} onClick={() => setYearly(true)}>
            Yearly <span>{data ? `${data.annual_discount_months} months free` : "save"}</span>
          </button>
        </div>
      </header>

      {error && <div className="list-error"><Info size={16} /> {error}</div>}

      {data && (
        <>
          <section className="plans-grid">
            {data.tiers.map((t) => {
              const p = priceOf(t);
              const current = t.id === CURRENT;
              const featured = t.id === "professional";
              return (
                <article key={t.id} className={`plans-card${featured ? " featured" : ""}${current ? " current" : ""}`}>
                  {featured && <span className="landing-popular">Most popular</span>}
                  {current && <span className="plans-current"><CheckCircle2 size={13} /> Your plan</span>}
                  <h2>{t.name}</h2>
                  <p className="plans-audience">{t.audience}</p>
                  <div className="plans-price">
                    <strong>{p.main}</strong>
                    <span>{p.sub}</span>
                    {p.note && <em>{p.note}</em>}
                  </div>
                  <ul className="plans-limits">
                    <li><b>{t.users ? t.users : "Unlimited"}</b> users</li>
                    <li><b>{t.questions ? t.questions.toLocaleString() : "Unlimited"}</b> questions / month</li>
                    <li><b>{t.private_docs == null ? "Unlimited" : t.private_docs || "No"}</b> own documents</li>
                  </ul>
                  <ul className="plans-features">
                    {t.features.map((f) => {
                      const roadmap = f.includes("(roadmap)");
                      return (
                        <li key={f} className={roadmap ? "soon" : ""}>
                          {roadmap ? <Clock size={15} /> : <Check size={15} />}
                          <span>{f.replace(" (roadmap)", "")}{roadmap && <small> coming soon</small>}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {current ? (
                    <button type="button" className="btn btn-secondary plans-cta" disabled>Current plan</button>
                  ) : (
                    <button type="button" className={`btn ${featured ? "btn-primary" : "btn-secondary"} plans-cta`} onClick={() => setUpgrade(t)}>
                      {t.id === "government" ? "Talk to us" : `Upgrade to ${t.name}`}
                    </button>
                  )}
                </article>
              );
            })}
          </section>

          <p className="plans-footnote">
            Prices in Sri Lankan rupees. Above your plan's monthly questions: LKR {data.overage_lkr_per_question} per question.
            {" "}Paying yearly gives {data.annual_discount_months} months free.
          </p>

          <section className="plans-faq">
            <h2>Questions about plans</h2>
            {FAQ.map((f, i) => (
              <div key={f.q} className={`plans-faq-item${openFaq === i ? " open" : ""}`}>
                <button type="button" onClick={() => setOpenFaq(openFaq === i ? -1 : i)} aria-expanded={openFaq === i}>
                  {f.q} <ChevronDown size={17} />
                </button>
                {openFaq === i && <p>{f.a}</p>}
              </div>
            ))}
          </section>
        </>
      )}

      {upgrade && (
        <div className="plans-modal-backdrop" role="presentation" onClick={() => setUpgrade(null)}>
          <div className="plans-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="plans-modal-close" onClick={() => setUpgrade(null)} aria-label="Close"><X size={18} /></button>
            <div className="plans-modal-icon">{upgrade.id === "government" ? <Building2 size={24} /> : <Sparkles size={24} />}</div>
            <h3 id="upgrade-title">{upgrade.id === "government" ? "Private deployment" : `Upgrade to ${upgrade.name}`}</h3>
            <p>
              Plan changes are arranged by the PublicHealth-AI team with your organisation's administrator. Online payment
              is not available in this version, so nothing will be charged from this page.
            </p>
            <p className="home-muted">
              Please ask your administrator to request the <strong>{upgrade.name}</strong> plan
              {upgrade.price_lkr ? ` (${lkr(upgrade.price_lkr)} per month)` : ""}.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setUpgrade(null)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}
