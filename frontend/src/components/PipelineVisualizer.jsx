import React from "react";

export default function PipelineVisualizer({ steps = [], analysis = {}, responseModel = "" }) {
  const safeSteps = Array.isArray(steps) ? steps : [];
  if (safeSteps.length === 0 && (!analysis || Object.keys(analysis).length === 0)) return null;

  const getStepIcon = (stepNum, status) => {
    if (status === "skipped") return "⏭️";
    if (status === "failed") return "❌";
    if (status === "blocked") return "🚫";
    if (status === "no_results") return "⚠️";
    switch (stepNum) {
      case 1:
        return "📥";
      case 2:
        return "🔍";
      case 3:
        return "🌐";
      case 4:
        return "📚";
      case 5:
        return "🤖";
      case 6:
        return "🛡️";
      default:
        return "⚙️";
    }
  };

  const safeRiskLevel = (
    analysis?.risk_level ||
    (analysis?.is_high_risk ? "HIGH" : "LOW") ||
    "LOW"
  ).toString();

  const diseaseEntities = analysis?.entities?.disease;
  const diseaseText =
    Array.isArray(diseaseEntities) && diseaseEntities.length > 0
      ? diseaseEntities.join(", ")
      : (analysis?.disease || "General Health");

  return (
    <div className="pipeline-card">
      <div className="pipeline-header">
        <h3 className="pipeline-title">
          <span className="icon">⛓️</span> Agent Execution Pipeline & Protocol Flow
        </h3>
        <span className="pipeline-badge">{safeSteps.length} Steps Executed</span>
      </div>

      <div className="pipeline-steps-grid">
        {safeSteps.map((s, idx) => {
          const stepNum = s?.step || (idx + 1);
          const status = s?.status || "completed";
          const name = s?.name || s?.agent || `Step ${stepNum}`;
          const detail = s?.detail || s?.details || "";

          return (
            <div
              key={s?.step || s?.agent || idx}
              className={`step-box step-status-${status} ${
                status === "in_progress" ? "step-pulse" : ""
              }`}
            >
              <div className="step-top">
                <span className="step-number">Step {stepNum}</span>
                <span className={`status-pill pill-${status}`}>{status}</span>
              </div>
              <div className="step-main">
                <span className="step-icon">{getStepIcon(stepNum, status)}</span>
                <span className="step-name">{name}</span>
              </div>
              {detail && <p className="step-detail">{detail}</p>}
            </div>
          );
        })}
      </div>

      {analysis && Object.keys(analysis).length > 0 && (
        <div className="pipeline-analysis-bar">
          <div className="analysis-item">
            <span className="label">Detected Intent:</span>
            <span className="val intent-tag">{analysis?.intent || "PUBLIC_HEALTH_ADVISORY"}</span>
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
