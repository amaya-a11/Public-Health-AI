import React, { useState, useEffect } from "react";
import { BookOpen, Upload, FileText, CheckCircle2, RefreshCw, AlertCircle, Plus, Layers, Trash2, Pencil } from "lucide-react";
import { getCurrentUser, isAdminUser, errorMessage, getDocuments, uploadDocument, deleteDocument, updateDocument } from "../services/api.js";

// Suggested topics for the Upload and Edit dialogs; topics already used by indexed documents are added too.
const DEFAULT_TOPICS = [
  "Dengue",
  "Malaria",
  "Chikungunya",
  "Tuberculosis",
  "Influenza",
  "COVID-19",
  "Emergency Risk Communication",
  "General",
];

// Trim and collapse spaces, and reuse an existing topic's spelling when only the case differs,
// so "dengue " and "Dengue" don't become two different topics.
function normalizeTopic(value, knownTopics) {
  const cleaned = String(value || "").trim().replace(/\s+/g, " ");
  const match = knownTopics.find((t) => t.toLowerCase() === cleaned.toLowerCase());
  return match || cleaned;
}

export default function KnowledgeBase() {
  const user = getCurrentUser();
  const isAdmin = isAdminUser(user);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteMessage, setDeleteMessage] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null); // { id, title, source, topic, year }
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Upload Form Inputs
  const [docTitle, setDocTitle] = useState("");
  const [docSource, setDocSource] = useState("WHO");
  const [docTopic, setDocTopic] = useState("Dengue");
  const [docYear, setDocYear] = useState("2024");
  const [selectedFile, setSelectedFile] = useState(null);

  const [documents, setDocuments] = useState([]);
  const topicOptions = [...new Set([...DEFAULT_TOPICS, ...documents.map((d) => d.topic).filter(Boolean)])];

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
          year: d.year || (d.uploaded_at ? new Date(d.uploaded_at).getFullYear() : "–"),
          pages: d.page_count || 0,
          chunks: d.indexed_chunks ?? d.chunk_count ?? 0, // what is actually searchable
          status: d.status || "Indexed",
          indexedDate: d.uploaded_at ? d.uploaded_at.split("T")[0] : "–",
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
    const topic = normalizeTopic(docTopic, topicOptions);
    if (!topic) {
      setUploadError("Please enter a topic / disease.");
      return;
    }

    setUploading(true);
    setUploadError("");

    try {
      await uploadDocument(selectedFile, {
        title: docTitle || selectedFile.name.replace(".pdf", ""),
        source: docSource,
        topic,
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
      setUploadError(errorMessage(err, "Upload failed. Please ensure you are logged in and uploading a valid PDF."));
    } finally {
      setUploading(false);
    }
  };

  const openEdit = (doc) => {
    setEditError("");
    setEditingDoc({ id: doc.id, title: doc.title, source: doc.source, topic: doc.topic, year: String(doc.year ?? "") });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingDoc.title.trim()) {
      setEditError("Title cannot be empty.");
      return;
    }
    if (!/^\d{4}$/.test(editingDoc.year.trim())) {
      setEditError("Year must be a 4-digit number, e.g. 2024.");
      return;
    }
    setSavingEdit(true);
    setEditError("");
    try {
      const { id, ...fields } = editingDoc;
      fields.topic = normalizeTopic(fields.topic, topicOptions);
      await updateDocument(id, fields);
      setDeleteMessage({ type: "success", text: `Updated "${fields.title.trim()}". New answers will cite the updated details.` });
      setEditingDoc(null);
      await loadDocuments();
    } catch (err) {
      const statusCode = err.response?.status;
      setEditError(
        statusCode === 401 || statusCode === 403
          ? "Only admins can edit documents. Please log in with an admin account."
          : errorMessage(err, "Could not save changes.")
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (doc) => {
    const confirmed = window.confirm(
      `Delete "${doc.title}"?

It will be removed from the catalog and the vector index, so the AI assistant ` +
        "will no longer use it in answers. This cannot be undone; you would need to upload the PDF again."
    );
    if (!confirmed) return;
    setDeletingId(doc.id);
    setDeleteMessage(null);
    try {
      const res = await deleteDocument(doc.id);
      setDeleteMessage({
        type: "success",
        text: `Deleted "${doc.title}" (${res?.chunks_removed ?? 0} vector chunks removed).`,
      });
      await loadDocuments();
    } catch (err) {
      const statusCode = err.response?.status;
      const detail =
        statusCode === 401 || statusCode === 403
          ? "Only admins can delete documents. Please log in with an admin account."
          : errorMessage(err, "Could not delete document.");
      setDeleteMessage({ type: "error", text: detail });
    } finally {
      setDeletingId(null);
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
        <div style={{ padding: "0.85rem 1.25rem", background: "var(--success-bg)", border: "1px solid var(--success-border)", borderRadius: "var(--radius-md)", color: "var(--text-success)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.9rem" }}>
          <CheckCircle2 size={18} /> Document successfully processed and added to vector index!
        </div>
      )}

      {deleteMessage && (
        <div
          style={{
            padding: "0.85rem 1.25rem",
            background: deleteMessage.type === "success" ? "var(--success-bg)" : "rgba(239, 68, 68, 0.1)",
            border: `1px solid ${deleteMessage.type === "success" ? "var(--success-border)" : "rgba(239, 68, 68, 0.35)"}`,
            borderRadius: "var(--radius-md)",
            color: deleteMessage.type === "success" ? "#34d399" : "#f87171",
            marginBottom: "1.5rem",
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
            fontSize: "0.9rem",
          }}
        >
          {deleteMessage.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />} {deleteMessage.text}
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
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-primary)", marginTop: "0.2rem" }}>
            {documents.reduce((sum, d) => sum + d.pages, 0)}
          </div>
        </div>
        <div className="card" style={{ background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 700 }}>SEARCHABLE PASSAGES</div>
          <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-success)", marginTop: "0.2rem" }}>
            {documents.reduce((sum, d) => sum + d.chunks, 0).toLocaleString()}
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem" }}>Hybrid search: BM25 keywords + Gemini vectors</div>
        </div>
      </div>

      {/* Document Processing Pipeline Visualizer Banner */}
      <div className="card" style={{ marginBottom: "1.5rem", background: "var(--bg-surface)" }}>
        <h3 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: "0.85rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Layers size={17} color="var(--accent)" /> Automated Document Ingestion Pipeline
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.5rem", textAlign: "center", fontSize: "0.78rem" }}>
          {[
            "1. PDF validation (type, size, pages)",
            "2. Text extraction (pypdf)",
            "3. Cleaning",
            "4. Chunking (500 chars, 100 overlap)",
            "5. Metadata tags",
            "6. Gemini embedding (768-d)",
            "7. Vector store + BM25 index",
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
                {isAdmin && <th style={{ padding: "0.75rem 1rem", textAlign: "right" }}>Actions</th>}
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
                    {doc.status === "NOT_INDEXED" ? (
                      <span className="badge badge-danger" title="Listed in the catalog but its passages are missing from the search index (e.g. lost in a rebuild). Delete it and upload it again.">
                        Not indexed
                      </span>
                    ) : (
                      <span className="badge badge-success" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                        <CheckCircle2 size={12} /> {doc.status}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td style={{ padding: "0.85rem 1rem", textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEdit(doc)}
                        disabled={deletingId !== null}
                        title="Edit this document's title, source, topic and year"
                        style={{ marginRight: "0.5rem" }}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(doc)}
                        disabled={deletingId !== null}
                        title="Delete this document from the knowledge base"
                      >
                        <Trash2 size={14} /> {deletingId === doc.id ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* EDIT DOCUMENT MODAL */}
      {editingDoc && isAdmin && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: "1.5rem" }}>
          <div className="card animate-fade-in" style={{ maxWidth: "520px", width: "100%", background: "var(--bg-surface)" }}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 800, marginBottom: "0.5rem" }}>Edit Document Details</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
              Changes the catalog entry and the source details shown in citations. The PDF content is not re-processed.
            </p>

            {editError && (
              <div style={{ padding: "0.6rem 0.8rem", background: "var(--danger-bg)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius-sm)", color: "var(--text-danger)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                {editError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Document Title</label>
                <input
                  type="text"
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  required
                  style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.75rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Source Org</label>
                  <input
                    type="text"
                    list="kb-source-options"
                    value={editingDoc.source}
                    onChange={(e) => setEditingDoc({ ...editingDoc, source: e.target.value })}
                    required
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  />
                  <datalist id="kb-source-options">
                    <option value="WHO" />
                    <option value="CDC" />
                    <option value="Ministry of Health Sri Lanka" />
                    <option value="Government" />
                  </datalist>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Topic / Disease</label>
                  <input
                    type="text"
                    list="kb-topic-options"
                    maxLength={60}
                    value={editingDoc.topic}
                    onChange={(e) => setEditingDoc({ ...editingDoc, topic: e.target.value })}
                    required
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  />
                  <datalist id="kb-topic-options">
                    {topicOptions.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: 600 }}>Year</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={editingDoc.year}
                    onChange={(e) => setEditingDoc({ ...editingDoc, year: e.target.value })}
                    required
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1rem" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingDoc(null)} disabled={savingEdit}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? <><span className="spinner" /> Saving...</> : <><Pencil size={16} /> Save Changes</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPLOAD DOCUMENT MODAL */}
      {showUploadModal && isAdmin && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: "1.5rem" }}>
          <div className="card animate-fade-in" style={{ maxWidth: "520px", width: "100%", background: "var(--bg-surface)" }}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 800, marginBottom: "0.5rem" }}>Upload Health Document</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
              Upload a public health PDF guideline to extract, chunk, and index into the vector store.
            </p>

            {uploadError && (
              <div style={{ padding: "0.6rem 0.8rem", background: "var(--danger-bg)", border: "1px solid var(--danger-border)", borderRadius: "var(--radius-sm)", color: "var(--text-danger)", fontSize: "0.85rem", marginBottom: "1rem" }}>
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
                  <input
                    type="text"
                    list="kb-upload-topic-options"
                    placeholder="Type or pick a topic"
                    value={docTopic}
                    onChange={(e) => setDocTopic(e.target.value)}
                    maxLength={60}
                    required
                    style={{ width: "100%", background: "var(--bg-input)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-sm)", padding: "0.65rem", color: "var(--text-main)", outline: "none" }}
                  />
                  <datalist id="kb-upload-topic-options">
                    {topicOptions.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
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
