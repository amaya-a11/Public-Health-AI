import React from "react";

export default function SafetyAlerts({ report = {}, analysis = {} }) {
  const safeReport = report || {};
  const safeAnalysis = analysis || {};

  if (!report && !analysis) return null;

  const isSafetyPassed = safeReport?.safety_passed ?? (!safeAnalysis?.is_high_risk);
  const isRefusalTriggered = safeReport?.refusal_triggered ?? Boolean(safeAnalysis?.is_high_risk);
  const riskLevel = (
    safeAnalysis?.risk_level ||
    (safeAnalysis?.is_high_risk ? "HIGH" : "LOW") ||
    "LOW"
  ).toString();
  const warnings = Array.isArray(safeReport?.warnings) ? safeReport.warnings : [];

  return (
    <div className="safety-alerts-card">
      <div className="safety-card-header">
        <h4>🛡️ Responsible AI Guardrails & Compliance</h4>
        <span className={`safety-status-badge ${isSafetyPassed ? "pass" : "alert"}`}>
          {isSafetyPassed ? "Safety Approved" : "Refusal Triggered"}
        </span>
      </div>

      <div className="safety-grid">
        <div className="safety-stat-box">
          <span className="stat-label">PII Redaction</span>
          <span className={`stat-value ${safeAnalysis?.pii_detected ? "warn" : "good"}`}>
            {safeAnalysis?.pii_detected ? "⚠️ PII Masked" : "✅ Clean Input"}
          </span>
        </div>

        <div className="safety-stat-box">
          <span className="stat-label">Citation Grounding</span>
          <span
            className={`stat-value ${
              safeReport?.citation_validation_passed !== false ? "good" : "warn"
            }`}
          >
            {safeReport?.citation_validation_passed !== false ? "✅ Grounded in cited sources" : "⚠️ Check Citations"}
          </span>
        </div>

        <div className="safety-stat-box">
          <span className="stat-label">Risk Rating</span>
          <span
            className={`stat-value risk-${riskLevel.toLowerCase()}`}
          >
            {riskLevel}
          </span>
        </div>

        <div className="safety-stat-box">
          <span className="stat-label">Refusal Logic</span>
          <span className={`stat-value ${isRefusalTriggered ? "warn" : "good"}`}>
            {isRefusalTriggered ? "⛔ Refused (Unsafe)" : "✅ Clear to Respond"}
          </span>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="safety-warnings-box">
          <h5>Compliance Log & Warnings:</h5>
          <ul>
            {warnings.map((w, idx) => (
              <li key={idx}>⚠️ {w}</li>
            ))}
          </ul>
        </div>
      )}

      {safeReport?.disclaimer && (
        <div className="disclaimer-callout">
          <span className="icon">⚕️</span>
          <p className="disclaimer-text">{safeReport.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
