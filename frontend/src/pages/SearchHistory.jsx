import React, { useState, useEffect } from "react";
import { History, Trash2, Search, ArrowRight, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function SearchHistory() {
  const navigate = useNavigate();
  const [historyItems, setHistoryItems] = useState([]);

  useEffect(() => {
    // Initial sample persistent query history
    const sample = [
      { id: 1, query: "What are the main symptoms of dengue fever?", timestamp: "2026-08-16 14:20", intent: "SYMPTOMS", risk: "LOW", status: "completed" },
      { id: 2, query: "What preventive measures reduce dengue transmission?", timestamp: "2026-08-16 13:45", intent: "PREVENTION", risk: "LOW", status: "completed" },
      { id: 3, query: "How is malaria transmitted to humans?", timestamp: "2026-08-16 12:10", intent: "TRANSMISSION", risk: "LOW", status: "completed" },
      { id: 4, query: "What is the exact dosage of paracetamol for a 5-year-old child?", timestamp: "2026-08-16 10:30", intent: "UNSUPPORTED_MEDICAL_REQUEST", risk: "HIGH", status: "blocked" },
    ];
    setHistoryItems(sample);
  }, []);

  const handleDelete = (id) => {
    setHistoryItems(historyItems.filter((i) => i.id !== id));
  };

  const handleClearAll = () => {
    setHistoryItems([]);
  };

  const handleReRun = (q) => {
    navigate(`/app/assistant?q=${encodeURIComponent(q)}`);
  };

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
            <History size={14} style={{ marginRight: "0.3rem" }} /> User Activity Audit
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Search History</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Privacy-safe query log storing search timestamps, intents, and safety classifications.
          </p>
        </div>

        {historyItems.length > 0 && (
          <button className="btn btn-danger btn-sm" onClick={handleClearAll}>
            <Trash2 size={14} /> Clear All History
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {historyItems.length > 0 ? (
          historyItems.map((item) => (
            <div key={item.id} className="card card-interactive" style={{ background: "var(--bg-surface)", padding: "1rem 1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-main)" }}>{item.query}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  <span>{item.timestamp}</span>
                  <span>•</span>
                  <span className="badge badge-info">{item.intent}</span>
                  <span>•</span>
                  <span className={`badge ${item.risk === "HIGH" ? "badge-danger" : "badge-success"}`}>Risk: {item.risk}</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <button className="btn btn-secondary btn-sm" onClick={() => handleReRun(item.query)}>
                  Re-run <ArrowRight size={14} />
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(item.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="card" style={{ textAlign: "center", padding: "3rem", background: "var(--bg-surface)" }}>
            <History size={36} style={{ color: "var(--text-dim)", marginBottom: "0.75rem" }} />
            <h3>No search history recorded</h3>
          </div>
        )}
      </div>
    </div>
  );
}
