import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, BookOpen, FileText, SlidersHorizontal, Sparkles, KeyRound } from "lucide-react";
import { browseEvidence, searchEvidence, errorMessage } from "../services/api.js";

const PAGE_SIZE = 20;
const selectStyle = {
  background: "var(--bg-input)",
  border: "1px solid var(--border-color)",
  color: "var(--text-main)",
  borderRadius: "var(--radius-sm)",
  padding: "0.5rem 0.75rem",
  fontSize: "0.82rem",
  outline: "none",
  maxWidth: "260px",
};

export default function EvidenceExplorer() {
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") || "");
  const [mode, setMode] = useState("keyword"); // keyword = BM25 (no quota) | hybrid = the Retrieval agent's search
  const [docId, setDocId] = useState("");
  const [source, setSource] = useState("");
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState({ chunks: [], total: 0 });
  const [documents, setDocuments] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = async (nextOffset = 0) => {
    setLoading(true);
    setError("");
    try {
      if (mode === "hybrid" && searchTerm.trim()) {
        const data = await searchEvidence(searchTerm.trim(), 10);
        const chunks = data.evidence
          .map((e) => ({ id: e.id, text: e.text, score: e.similarity_score, ...e.metadata }))
          .filter((c) => (!docId || c.doc_id === docId) && (!source || c.source === source));
        setResult({ chunks, total: chunks.length });
      } else {
        const data = await browseEvidence({ q: searchTerm.trim(), docId, source, limit: PAGE_SIZE, offset: nextOffset });
        setResult(data);
        setDocuments(data.documents || []);
        setSources(data.sources || []);
      }
      setOffset(nextOffset);
    } catch (err) {
      setError(errorMessage(err, "Search failed."));
    } finally {
      setLoading(false);
    }
  };

  // Load the filters and the first page; re-run when a filter changes
  useEffect(() => {
    run(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, source, mode]);

  const onSubmit = (e) => {
    e.preventDefault();
    run(0);
  };

  const scoreLabel = (c) => {
    if (c.score === null || c.score === undefined) return null;
    return mode === "hybrid" ? `${Math.round(c.score * 100)}% similarity` : `BM25 ${c.score.toFixed(2)}`;
  };

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
          <BookOpen size={14} style={{ marginRight: "0.3rem" }} /> Information Retrieval Component
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Evidence Explorer</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Search and browse the passages actually indexed from the knowledge-base documents: the same evidence the Retrieval agent gives the AI.
        </p>
      </div>

      <form onSubmit={onSubmit} className="card" style={{ marginBottom: "1.5rem", background: "var(--bg-surface)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
          <div style={{ position: "relative", flex: "1 1 280px" }}>
            <Search size={16} style={{ position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-dim)" }} />
            <input
              type="text"
              placeholder={mode === "hybrid" ? "Ask a question, e.g. Can pregnant women get the dengue vaccine?" : "Keywords, e.g. dengue warning signs (empty = browse)"}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-md)", padding: "0.6rem 1rem 0.6rem 2.4rem", fontSize: "0.88rem", color: "var(--text-main)", outline: "none" }}
            />
          </div>
          <select value={mode} onChange={(e) => setMode(e.target.value)} style={selectStyle} title="Search method">
            <option value="keyword">Keyword search (BM25)</option>
            <option value="hybrid">Hybrid search (BM25 + vectors)</option>
          </select>
          <select value={docId} onChange={(e) => setDocId(e.target.value)} style={selectStyle}>
            <option value="">All documents ({documents.length})</option>
            {documents.map((d) => (
              <option key={d.doc_id} value={d.doc_id}>{d.title} ({d.chunks})</option>
            ))}
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value)} style={selectStyle}>
            <option value="">All sources</option>
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
            <SlidersHorizontal size={14} /> Search
          </button>
        </div>
        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.6rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
          {mode === "hybrid" ? <Sparkles size={13} /> : <KeyRound size={13} />}
          {mode === "hybrid"
            ? "Hybrid: embeds your question with Gemini and combines vector similarity with keyword ranking (uses embedding quota)."
            : "Keyword: BM25 ranking over all passages, no AI call. Leave empty to browse a document page by page."}
        </div>
      </form>

      {error && <div className="card" style={{ background: "rgba(239, 68, 68, 0.1)", color: "var(--text-danger)", marginBottom: "1rem" }}>{error}</div>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", fontSize: "0.85rem", color: "var(--text-muted)", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          {loading ? "Searching..." : <>Showing <strong>{result.chunks.length ? offset + 1 : 0}–{offset + result.chunks.length}</strong> of <strong>{result.total.toLocaleString()}</strong> passage(s)</>}
        </div>
        {mode === "keyword" && result.total > PAGE_SIZE && (
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button className="btn btn-secondary btn-sm" disabled={loading || offset === 0} onClick={() => run(Math.max(0, offset - PAGE_SIZE))}>Previous</button>
            <button className="btn btn-secondary btn-sm" disabled={loading || offset + PAGE_SIZE >= result.total} onClick={() => run(offset + PAGE_SIZE)}>Next</button>
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1rem" }}>
        {result.chunks.length > 0 ? (
          result.chunks.map((item) => (
            <div key={item.id} className="card" style={{ background: "var(--bg-surface)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", marginBottom: "0.75rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem", flexWrap: "wrap" }}>
                    <span className="badge badge-primary">{item.source}</span>
                    {item.disease && <span className="badge badge-info">{item.disease}</span>}
                    <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>Page {item.page_number}</span>
                  </div>
                  <h3 style={{ fontSize: "1.02rem", fontWeight: 700, color: "var(--text-main)" }}>{item.title}</h3>
                </div>
                {scoreLabel(item) && (
                  <div style={{ fontSize: "0.85rem", fontWeight: 800, color: "var(--secondary-glow)", whiteSpace: "nowrap" }}>{scoreLabel(item)}</div>
                )}
              </div>
              <div style={{ fontSize: "0.9rem", color: "var(--text-main)", lineHeight: 1.6, background: "var(--bg-app)", padding: "0.85rem 1rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-color)", marginBottom: "0.5rem", whiteSpace: "pre-wrap" }}>
                {item.text}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Passage ID: {item.id}{item.filename ? ` · ${item.filename}` : ""}</div>
            </div>
          ))
        ) : (
          !loading && (
            <div className="card" style={{ textAlign: "center", padding: "3rem", background: "var(--bg-surface)" }}>
              <FileText size={40} style={{ color: "var(--text-dim)", marginBottom: "1rem" }} />
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "0.5rem" }}>No matching passages</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>Try other keywords or remove a filter.</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
