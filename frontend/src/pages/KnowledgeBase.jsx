import React, { useState, useEffect } from "react";
import { BookOpen, Upload, FileText, CheckCircle2, RefreshCw, AlertCircle, Plus, Layers, Trash2 } from "lucide-react";
import { getCurrentUser, getDocuments, uploadDocument, deleteDocument } from "../services/api.js";

export default function KnowledgeBase() {
  const user = getCurrentUser();
  // Determine admin role defensively: from user object or localStorage fallbacks
  let detectedRole = null;
  try {
    const stored = localStorage.getItem("ph_user");
    const parsed = stored ? JSON.parse(stored) : null;
    detectedRole = user?.role || parsed?.role || localStorage.getItem("user_role") || localStorage.getItem("ph_user_role");
  } catch (e) {
    detectedRole = user?.role || localStorage.getItem("user_role") || localStorage.getItem("ph_user_role");
  }
  const isAdmin = typeof detectedRole === "string" && detectedRole.toLowerCase().includes("admin");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Upload Form Inputs
  const [docTitle, setDocTitle] = useState("");
  const [docSource, setDocSource] = useState("WHO");
  const [docTopic, setDocTopic] = useState("Dengue");
  const [docYear, setDocYear] = useState("2024");
  const [selectedFile, setSelectedFile] = useState(null);

  const [documents, setDocuments] = useState([]);

  const loadDocuments = async () => {
    setLoadingDocs(true);
    try {
      const data = await getDocuments();
      if (data && data.documents) {
        const mapped = data.documents.map((d, index) => ({
          id: d.doc_id || `doc_${index}`,
          title: d.title || d.filename || "Health Document",
          source: d.source || "WHO",
          topic: d.topic || d.disease || "Public Health",
          year: d.year || (d.uploaded_at ? new Date(d.uploaded_at).getFullYear() : "2024"),
          pages: d.page_count || 12,
          chunks: d.chunk_count || 24,
          status: d.status || "Indexed",
          indexedDate: d.uploaded_at ? d.uploaded_at.split("T")[0] : "2026-09-01",
        }));
        setDocuments(mapped);
      }
    } catch (err) {
      console.error("Failed to load documents:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError("Please select a PDF file.");
      return;
    }

    setUploading(true);
    setUploadError("");

    try {
      await uploadDocument(selectedFile, {
        title: docTitle || selectedFile.name.replace(".pdf", ""),
        source: docSource,
        topic: docTopic,
        year: docYear,
      });

      setUploadSuccess(true);
      setShowUploadModal(false);
      setDocTitle("");
      setSelectedFile(null);
      await loadDocuments();
      setTimeout(() => setUploadSuccess(false), 5000);
    } catch (err) {
      console.error("Upload error:", err);
      setUploadError(err.response?.data?.detail || "Upload failed. Please ensure you are logged in and uploading a valid PDF.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId) => {
    if (!window.confirm("Are you sure you want to remove this document from the catalog and vector index?")) return;
    try {
      await deleteDocument(docId);
      await loadDocuments();
    } catch (err) {
      alert(err.response?.data?.detail || "Could not delete document.");
    }
  };

  return (
    <div style={{ maxWidth: "1250px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <div className="badge badge-primary" style={{ marginBottom: "0.5rem" }}>
            <BookOpen size={14} style={{ marginRight: "0.3rem" }} /> Document Repository
          </div>
          <h1 style={{ fontSize: "1.8rem", fontWeight: 800 }}>Public Health Knowledge Base</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Official WHO, CDC, and government public health guidelines indexed in the vector store.
          </p>
        </div>

        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowUploadModal(true)}>
            <Plus size={18} /> Upload Document
          </button>
        )}
      </div>

      {uploadSuccess && (
        <div style={{ padding: "0.85rem 1.25rem", background: "var(--success-bg)", border: "1px solid var(--success-border)", borderRadius: "var(--radius-md)", color: "#34d399", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.9rem" }}>
          <CheckCircle2 size={18} /> Document successfully processed and added to vector index!
        </div>
      )}

      {/* Overview Metric Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>TOTAL DOCUMENTS INDEXED</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-main)", marginTop: "0.2rem" }}>{documents.length}</div>
        </div>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>TOTAL VECTOR CHUNKS</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--secondary-glow)", marginTop: "0.2rem" }}>
            {documents.reduce((sum, d) => sum + d.chunks, 0)}
          </div>
        </div>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>TOTAL PAGES PROCESSED</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "#60a5fa", marginTop: "0.2rem" }}>
            {documents.reduce((sum, d) => sum + d.pages, 0)}
          </div>
        </div>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>INDEXING PIPELINE STATUS</div>
          <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#34d399", marginTop: "0.6rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#34d399" }} /> 100% Operational
          </div>
        </div>
      </div>

      {/* Document Processing Pipeline Visualizer Banner */}
      <div className="card" style={{ marginBottom: "1.5rem", background: "var(--bg-surface)" }}>
        <h3 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: "0.85rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Layers size={17} color="var(--accent)" /> Automated Document Ingestion Pipeline
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.5rem", textAlign: "center", fontSize: "0.78rem" }}>
          {[
            "1. PDF Input",
            "2. Text Extraction",
            "3. Cleaning",
            "4. Chunking (500ch)",
            "5. Metadata Tags",
            "6. TF-IDF Embedding",
            "7. Vector Store",
          ].map((s, idx) => (
            <div key={idx} style={{ padding: "0.5rem", background: "var(--bg-app)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", fontWeight: 600, color: "var(--text-main)" }}>
              {s}
            </div>
          ))}
        </div>
      </div>

      {/* Document Catalog Table */}
      <div className="card" style={{ background: "var(--bg-surface)", overflow: "hidden" }}>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem" }}>Indexed Document Catalog</h3>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-color)", color: "var(--text-muted)" }}>
                <th style={{ padding: "0.75rem 1rem" }}>Document Title</th>
                <th style={{ padding: "0.75rem 1rem" }}>Source</th>
                <th style={{ padding: "0.75rem 1rem" }}>Topic</th>
                <th style={{ padding: "0.75rem 1rem" }}>Year</th>
                <th style={{ padding: "0.75rem 1rem" }}>Pages</th>
                <th style={{ padding: "0.75rem 1rem" }}>Chunks</th>
                <th style={{ padding: "0.75rem 1rem" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id} style={{ borderBottom: "1px solid var(--border-color)", transition: "background 0.15s" }}>
                  <td style={{ padding: "0.85rem 1rem", fontWeight: 600, color: "var(--text-main)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <FileText size={16} color="var(--accent)" />
                      {doc.title}
                    </div>
                  </td>
                  <td style={{ padding: "0.85rem 1rem" }}><span className="badge badge-primary">{doc.source}</span></td>
                  <td style={{ padding: "0.85rem 1rem" }}><span className="badge badge-info">{doc.topic}</span></td>
                  <td style={{ padding: "0.85rem 1rem", color: "var(--text-muted)" }}>{doc.year}</td>
                  <td style={{ padding: "0.85rem 1rem", color: "var(--text-muted)" }}>{doc.pages}</td>
                  <td style={{ padding: "0.85rem 1rem", fontWeight: 700, color: "var(--secondary-glow)" }}>{doc.chunks}</td>
                  <td style={{ padding: "0.85rem 1rem" }}>
                    <span className="badge badge-success" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <CheckCircle2 size={12} /> {doc.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* UPLOAD DOCUMENT MODAL */}
      {showUploadModal && isAdmin && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: "1.5rem" }}>
          <div className="card animate-fade-in" style={{ maxWidth: "520px", width: "100%", background: "var(--bg-surface)" }}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 800, marginBottom: "0.5rem" }}>Upload Health Document</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
              Upload a public health PDF guideline to extract, chunk, and index into the vector store.
            </p>

            {uploadError && (
              <div style={{ padding: "0.6rem 0.8rem", background: "var(--danger-bg)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius-sm)", color: "#fca5a5", fontSize: "0.85rem", marginBottom: "1rem" }}>
                {uploadError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Document Title</label>
                <input
                  type="text"
                  placeholder="e.g. WHO Cholera Outbreak Advisory 2025"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  required
                  style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Source Org</label>
                  <select
                    value={docSource}
                    onChange={(e) => setDocSource(e.target.value)}
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  >
                    <option value="WHO">WHO</option>
                    <option value="CDC">CDC</option>
                    <option value="Government">Government</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Topic / Disease</label>
                  <select
                    value={docTopic}
                    onChange={(e) => setDocTopic(e.target.value)}
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  >
                    <option value="Dengue">Dengue</option>
                    <option value="Malaria">Malaria</option>
                    <option value="Tuberculosis">Tuberculosis</option>
                    <option value="Influenza">Influenza</option>
                    <option value="COVID-19">COVID-19</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Year</label>
                  <input
                    type="text"
                    value={docYear}
                    onChange={(e) => setDocYear(e.target.value)}
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>PDF Document File</label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setSelectedFile(e.target.files[0])}
                  required
                  style={{ width: "100%", background: "var(--bg-input)", border: "1px dashed var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.85rem", color: "var(--text-main)", outline: "none" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1rem" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowUploadModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? <><span className="spinner" /> Indexing...</> : <><Upload size={16} /> Process & Ingest</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
