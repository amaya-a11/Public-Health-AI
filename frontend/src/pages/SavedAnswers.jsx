import React, { useState, useEffect } from "react";
import { Bookmark, Trash2, ExternalLink, FileText, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function SavedAnswers() {
  const navigate = useNavigate();
  const [savedItems, setSavedItems] = useState([]);

  useEffect(() => {
    const loaded = JSON.parse(localStorage.getItem("ph_saved_answers") || "[]");
    if (loaded.length === 0) {
      // Default sample saved answer for demonstration
      const sample = [
        {
          id: 101,
          query: "What are the main symptoms of dengue fever?",
          answer: "Dengue fever causes flu-like symptoms including high fever (40°C/104°F), severe headache, pain behind the eyes, muscle and joint pains, nausea, vomiting, and skin rash. Warning signs requiring urgent care include persistent vomiting and mucosal bleeding.",
          sources: [{ doc_title: "WHO Guidelines for Dengue", source: "WHO", page: 14 }],
          date: "2026-08-16",
        },
      ];
      setSavedItems(sample);
    } else {
      setSavedItems(loaded);
    }
  }, []);

  const handleDelete = (id) => {
    const updated = savedItems.filter((item) => item.id !== id);
    setSavedItems(updated);
    localStorage.setItem("ph_saved_answers", JSON.stringify(updated));
  };

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-success" style={{ marginBottom: "0.5rem" }}>
          <Bookmark size={14} style={{ marginRight: "0.3rem" }} /> Bookmarked Content
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Saved Grounded Answers</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Bookmarked evidence-grounded AI responses and verified WHO/CDC citations.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {savedItems.length > 0 ? (
          savedItems.map((item) => (
            <div key={item.id} className="card" style={{ background: "var(--bg-surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.2rem" }}>Saved on {item.date}</div>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#60a5fa" }}>{item.query}</h3>
                </div>

                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(item.id)}>
                  <Trash2 size={14} /> Remove
                </button>
              </div>

              <div style={{ fontSize: "0.92rem", color: "var(--text-main)", lineHeight: 1.6, marginBottom: "1rem" }}>
                {item.answer}
              </div>

              {item.sources && item.sources.length > 0 && (
                <div style={{ borderTop: "1px dashed var(--border-color)", paddingTop: "0.75rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {item.sources.map((s, i) => (
                    <span key={i} className="badge badge-success">
                      📌 {s.doc_title} (p. {s.page || 1})
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="card" style={{ textAlign: "center", padding: "3rem", background: "var(--bg-surface)" }}>
            <Bookmark size={36} style={{ color: "var(--text-dim)", marginBottom: "0.75rem" }} />
            <h3>No saved answers bookmarked yet</h3>
          </div>
        )}
      </div>
    </div>
  );
}
