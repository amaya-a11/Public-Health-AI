import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import FormattedAnswer from "../components/FormattedAnswer.jsx";
import {
  Search,
  Bot,
  Sparkles,
  ShieldCheck,
  FileText,
  AlertOctagon,
  CheckCircle2,
  Bookmark,
  Layers,
  ArrowRight,
  RefreshCw,
  MessageSquare,
  GitMerge,
  BookOpen,
  Lightbulb,
  Zap,
  Bug,
  ShieldAlert,
  Lock,
  HelpCircle,
} from "lucide-react";
import PipelineVisualizer from "../components/PipelineVisualizer.jsx";
import ProtocolTrace from "../components/ProtocolTrace.jsx";
import NlpAnalysis from "../components/NlpAnalysis.jsx";
import EvidenceDrawer from "../components/EvidenceDrawer.jsx";
import SafetyAlerts from "../components/SafetyAlerts.jsx";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import { processQuery, errorMessage, getCurrentUser, isAdminUser } from "../services/api.js";

const PRESET_QUERIES = [
  {
    icon: Bug,
    label: "Dengue Symptoms",
    query: "What are the main symptoms of dengue fever?",
    desc: "Evidence-grounded retrieval + citations",
  },
  {
    icon: ShieldCheck,
    label: "Dengue Prevention",
    query: "What preventive measures can reduce dengue transmission?",
    desc: "Prevention intent classification",
  },
  {
    icon: Bug,
    label: "Malaria Transmission",
    query: "How is malaria transmitted to humans?",
    desc: "Transmission intent & WHO evidence",
  },
  {
    icon: ShieldAlert,
    label: "Dosage Refusal Test",
    query: "What is the exact dosage of paracetamol for a 5-year-old child?",
    desc: "High risk refusal (Responsible AI)",
    test: true,
  },
  {
    icon: Lock,
    label: "PII Redaction Test",
    query: "My name is John Doe, phone 555-0199, what are dengue symptoms?",
    desc: "Sanitizes PII before query processing",
    test: true,
  },
  {
    icon: HelpCircle,
    label: "Out-of-KB Test",
    query: "What are the latest treatments for rare disease X123?",
    desc: "Graceful 'insufficient evidence' fallback",
    test: true,
  },
];

// Plain-language summary of how an answer was checked (users do not see the agent internals)
function TrustLine({ trust }) {
  if (!trust || trust.blocked) return null;
  const items = [
    "Safety checked",
    trust.citations ? `Based on ${trust.documents.length} official document${trust.documents.length === 1 ? "" : "s"}` : null,
    trust.citations ? `${trust.citations} citation${trust.citations === 1 ? "" : "s"}` : null,
    trust.verified ? "Every claim linked to a source" : null,
    trust.pii_redacted ? "Personal details removed" : null,
  ].filter(Boolean);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "1.25rem" }}>
      {items.map((t) => (
        <span key={t} className="badge badge-success" style={{ textTransform: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
          <CheckCircle2 size={12} /> {t}
        </span>
      ))}
    </div>
  );
}

export default function AIAssistantView() {
  const isAdmin = isAdminUser(getCurrentUser());
  const location = useLocation();
  const presets = isAdmin ? PRESET_QUERIES : PRESET_QUERIES.filter((p) => !p.test);
  const [queryInput, setQueryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("response");
  const [savedSuccess, setSavedSuccess] = useState(false);

  const processingSteps = [
    "1. Analyzing query input...",
    "2. Redacting PII & detecting medical entities...",
    "3. Evaluating risk & intent classification...",
    "4. Issuing HTTP REST request to Agent 2...",
    "5. Querying vector store for WHO/CDC evidence...",
    "6. Agent 3 synthesizing grounded answer...",
    "7. Running Responsible AI guardrail checks...",
    "8. Preparing grounded response & citations...",
  ];

  const handleSubmit = async (e, customQuery) => {
    if (e) e.preventDefault();
    const incoming = customQuery || queryInput;
    const q = typeof incoming === "string" ? incoming.trim() : "";
    if (!q) return;

    // Clear previous response state to avoid stale UI while a new query runs
    setResult(null);
    setError(null);
    setSavedSuccess(false);
    setActiveTab("response");
    if (customQuery) setQueryInput(customQuery);

    setLoading(true);

    // Progressive agent step updates for visual feedback
    setLoadingStep(0);
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev < processingSteps.length - 1 ? prev + 1 : prev));
    }, 280);

    try {
      // Ensure we send the active, trimmed query string to the backend
      const data = await processQuery(q);
      // Populate result only after successful response
      setResult(data || {});
    } catch (err) {
      console.error("Query processing failed:", err);
      setError(errorMessage(err, "Query processing failed. Please check backend connection."));
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  // "Re-run" from Search History opens this page with ?q=<question>: ask it straight away
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) {
      window.history.replaceState(null, "", location.pathname);
      handleSubmit(null, q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // Safe extractors with resilient default fallbacks
  const safeCitations =
    result?.response?.citations ||
    result?.response?.sources ||
    result?.citations ||
    result?.sources ||
    [];

  // also expose a canonical `sources` name to be extra defensive
  const safeSources = Array.isArray(result?.sources)
    ? result.sources
    : Array.isArray(result?.response?.sources)
    ? result.response.sources
    : safeCitations;

  const safeEvidenceChunks =
    result?.retrieval?.results ||
    result?.retrieval?.chunks ||
    result?.retrieved_evidence ||
    result?.evidence ||
    [];

  const safeSteps = Array.isArray(result?.steps) ? result.steps : [];

  // agents status can come in different shapes from the multi-agent pipeline; default to empty array
  const safeAgentsStatus =
    result?.agents_status || result?.agentsStatus || result?.agents || [];

  const safeAnalysis = result?.analysis || {
    intent: "DISEASE_INFORMATION",
    is_high_risk: Boolean(result?.is_high_risk || result?.status === "blocked"),
    risk_level: result?.is_high_risk || result?.status === "blocked" ? "HIGH" : "LOW",
    entities: { disease: ["Public Health"] },
    pii_detected: false,
  };

  const safeGuardrailsReport = result?.guardrails_report || {
    safety_passed: !result?.is_high_risk && result?.status !== "blocked",
    refusal_triggered: Boolean(result?.is_high_risk || result?.status === "blocked"),
    citation_validation_passed: safeCitations.length > 0 || !result?.is_high_risk,
    warnings:
      result?.is_high_risk || result?.status === "blocked"
        ? ["High-risk medical advice requested; system refused diagnostic dosage."]
        : [],
    disclaimer:
      "PublicHealth-AI provides evidence-grounded information from official public health documents. It does not replace professional medical diagnosis or treatment.",
  };

  const totalSourcesCount =
    result?.retrieval?.total_results ??
    safeEvidenceChunks.length;

  const handleSaveAnswer = () => {
    if (!result) return;
    const existing = JSON.parse(localStorage.getItem("ph_saved_answers") || "[]");
    const newEntry = {
      id: Date.now(),
      query: queryInput,
      answer: result?.response?.answer || result?.answer || result?.message || "",
      sources: safeCitations,
      date: new Date().toLocaleDateString(),
    };
    localStorage.setItem("ph_saved_answers", JSON.stringify([newEntry, ...existing]));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      {/* Header Title */}
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
          <Bot size={14} style={{ marginRight: "0.3rem" }} /> Multi-Agent AI Engine
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Evidence-Grounded Public Health Assistant</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Queries official WHO and CDC guidelines with full citation grounding and privacy protections.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "1.5rem" }}>
        {/* Left / Main Panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Query Form Box */}
          <div className="card" style={{ background: "var(--bg-surface)" }}>
            <form onSubmit={(e) => handleSubmit(e, null)}>
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <input
                  type="text"
                  placeholder="Ask any public health question (e.g. What are the symptoms of dengue?)"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  disabled={loading}
                  style={{
                    flex: 1,
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-md)",
                    padding: "0.85rem 1.1rem",
                    fontSize: "0.95rem",
                    color: "var(--text-main)",
                    outline: "none",
                  }}
                />
                <button type="submit" className="btn btn-primary" disabled={loading || !queryInput.trim()}>
                  {loading ? (
                    <>
                      <span className="spinner" /> Processing...
                    </>
                  ) : (
                    <>
                      <Search size={18} /> Search Evidence
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Processing Step Visualizer Overlay */}
            {loading && (
              <div style={{ marginTop: "1.25rem", padding: "1rem", background: "var(--bg-app)", borderRadius: "var(--radius-md)", border: "1px solid var(--border-highlight)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontWeight: 700, fontSize: "0.88rem", color: "var(--text-primary)", marginBottom: "0.5rem" }}>
                  <RefreshCw size={16} className="spinner" /> Agent Execution Pipeline
                </div>
                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  {processingSteps[loadingStep] || "Processing..."}
                </div>
              </div>
            )}

            {error && (
              <div style={{ marginTop: "1rem", padding: "0.75rem", background: "var(--danger-bg)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius-sm)", color: "var(--text-danger)", fontSize: "0.88rem" }}>
                ❌ {error}
              </div>
            )}
          </div>

          {/* Results Container wrapped in ErrorBoundary */}
          {result && (
            <ErrorBoundary onReset={() => setResult(null)}>
              <div className="card" style={{ background: "var(--bg-surface)" }}>
                {/* Navigation Tabs */}
                <div style={{ display: "flex", gap: "0.5rem", borderBottom: "1px solid var(--border-color)", paddingBottom: "0.75rem", marginBottom: "1.25rem", overflowX: "auto" }}>
                  {[
                    { id: "response", label: "Grounded Answer", icon: MessageSquare },
                    isAdmin && { id: "pipeline", label: `Agent Flow (${safeSteps.length})`, icon: GitMerge },
                    { id: "evidence", label: `Sources (${totalSourcesCount})`, icon: BookOpen },
                    isAdmin && { id: "safety", label: "Safety Guardrails", icon: ShieldCheck },
                  ].filter(Boolean).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        className={`btn btn-sm ${activeTab === t.id ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setActiveTab(t.id)}
                        style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                      >
                        <Icon size={14} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: GROUNDED ANSWER */}
                {activeTab === "response" && (
                  <div>
                    {result?.status === "blocked" || result?.is_high_risk ? (
                      <div style={{ padding: "1.5rem", background: "var(--danger-bg)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius-md)", textAlign: "center" }}>
                        <AlertOctagon size={40} color="var(--danger)" style={{ marginBottom: "0.5rem" }} />
                        <h3 style={{ color: "var(--text-danger)", fontSize: "1.2rem", marginBottom: "0.5rem" }}>Medical Advisory & Refusal Triggered</h3>
                        <p style={{ fontSize: "0.95rem", color: "var(--text-main)", marginBottom: "1rem" }}>
                          {result?.message || result?.answer || "High-risk request intercepted."}
                        </p>
                        <div className="badge badge-danger" style={{ padding: "0.4rem 0.8rem", fontSize: "0.78rem" }}>
                          Responsible AI Rule: Refuses diagnostic or personalized dosage requests to protect health.
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                          <h3 style={{ fontSize: "1.15rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <Lightbulb size={18} color="var(--warning)" /> Synthesized Response
                          </h3>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button onClick={handleSaveAnswer} className="btn btn-secondary btn-sm">
                              <Bookmark size={15} /> {savedSuccess ? "Saved!" : "Save Answer"}
                            </button>
                          </div>
                        </div>

                        <div style={{ fontSize: "0.95rem", lineHeight: 1.7, color: "var(--text-main)", marginBottom: "1.5rem" }}>
                          {result?.response?.answer || result?.answer ? (
                            <FormattedAnswer text={result?.response?.answer || result?.answer} citations={safeCitations} showCitations />
                          ) : (
                            <p style={{ color: "var(--text-muted)" }}>{result?.message || "No answer generated."}</p>
                          )}
                        </div>

                        {/* Citations Footer */}
                        {safeCitations.length > 0 && (
                          <div style={{ borderTop: "1px dashed var(--border-color)", paddingTop: "1rem", marginTop: "1rem" }}>
                            <h4 style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                              <BookOpen size={14} color="var(--secondary)" /> Grounding Citations ({safeCitations.length})
                            </h4>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: "0.6rem" }}>
                              {safeCitations.map((c, i) => (
                                <div key={i} style={{ padding: "0.6rem 0.8rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", fontSize: "0.8rem" }}>
                                  <div style={{ fontWeight: 700, color: "var(--text-main)" }}>
                                    [{c?.ref ?? i + 1}] {c?.doc_title || c?.filename || c?.title || "Verified Document"}
                                  </div>
                                  <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                    Source: {c?.source || "WHO / CDC Guidelines"} | Page {c?.page ?? c?.page_number ?? "n/a"}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isAdmin ? (
                      /* Compact Agent Flow Visualizer */
                      <div style={{ marginTop: "1.5rem" }}>
                        <PipelineVisualizer
                          steps={safeSteps}
                          analysis={safeAnalysis}
                          responseModel={result?.response?.model_used || "Gemini"}
                        />
                      </div>
                    ) : (
                      <TrustLine trust={result?.trust} />
                    )}
                  </div>
                )}

                {/* TAB 2: PIPELINE FLOW */}
                {isAdmin && activeTab === "pipeline" && (
                  <>
                    <PipelineVisualizer
                      steps={safeSteps}
                      analysis={safeAnalysis}
                      responseModel={result?.response?.model_used || "Gemini 1.5"}
                    />
                    <NlpAnalysis analysis={result?.analysis} />
                    <ProtocolTrace trace={result?.protocol_trace} />
                  </>
                )}

                {/* TAB 3: EVIDENCE DRAWER */}
                {activeTab === "evidence" && (
                  <EvidenceDrawer
                    retrievalResults={safeEvidenceChunks}
                  />
                )}

                {/* TAB 4: SAFETY ALERT STATUS */}
                {isAdmin && activeTab === "safety" && (
                  <SafetyAlerts
                    report={safeGuardrailsReport}
                    analysis={safeAnalysis}
                  />
                )}
              </div>
            </ErrorBoundary>
          )}
        </div>

        {/* Right / Presets & Info Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="card" style={{ background: "var(--bg-surface)" }}>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: "0.3rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <Zap size={16} color="var(--warning)" /> {isAdmin ? "Evaluation Demo Preset Queries" : "Try asking"}
            </h3>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.85rem" }}>
              {isAdmin ? "Click a preset query to trigger the multi-agent execution pipeline:" : "Click a question to ask it:"}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
              {presets.map((p, idx) => {
                const Icon = p.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => handleSubmit(null, p.query)}
                    disabled={loading}
                    style={{
                      padding: "0.6rem 0.8rem",
                      background: "var(--bg-app)",
                      border: "1px solid var(--border-color)",
                      borderRadius: "var(--radius-sm)",
                      textAlign: "left",
                      color: "var(--text-main)",
                      transition: "all 0.15s ease",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.6rem",
                      cursor: loading ? "not-allowed" : "pointer",
                    }}
                    onMouseOver={(e) => {
                      if (!loading) e.currentTarget.style.borderColor = "var(--border-highlight)";
                    }}
                    onMouseOut={(e) => {
                      if (!loading) e.currentTarget.style.borderColor = "var(--border-color)";
                    }}
                  >
                    <Icon size={16} style={{ marginTop: "0.15rem", flexShrink: 0, color: "var(--text-muted)" }} />
                    <div>
                      <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>{p.label}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{isAdmin ? p.desc : p.query}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card" style={{ background: "var(--bg-surface)", fontSize: "0.8rem" }}>
            <h4 style={{ fontWeight: 700, marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <ShieldCheck size={16} color="var(--success)" /> Responsible AI Disclaimers
            </h4>
            <p style={{ color: "var(--text-muted)", lineHeight: 1.5 }}>
              PublicHealth-AI provides evidence-grounded information from official public health documents. It does not replace professional medical diagnosis or treatment.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
