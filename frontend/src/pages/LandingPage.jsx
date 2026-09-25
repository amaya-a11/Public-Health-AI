import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Search,
  Bot,
  FileText,
  Lock,
  Sparkles,
  ArrowRight,
  Activity,
  CheckCircle2,
  AlertCircle,
  Database,
  Users,
  Award,
  Layers,
  Zap,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="landing-page animate-fade-in" style={{ background: "var(--bg-app)", color: "var(--text-main)" }}>
      {/* 1. PUBLIC NAVBAR */}
      <header className="glass-panel" style={{ position: "sticky", top: 0, zIndex: 100, padding: "1rem 2rem" }}>
        <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link to="/" style={{ display: "flex", alignItems: "center", gap: "0.6rem", textDecoration: "none" }}>
            <div style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #2563eb, #0d9488)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              boxShadow: "0 0 15px rgba(37, 99, 235, 0.4)"
            }}>
              <Activity size={22} />
            </div>
            <span style={{ fontSize: "1.3rem", fontWeight: 800, background: "linear-gradient(135deg, #60a5fa, #34d399)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              PUBLICHEALTH-AI
            </span>
            <span className="badge badge-primary" style={{ fontSize: "0.68rem" }}>Platform</span>
          </Link>

          <nav style={{ display: "flex", alignItems: "center", gap: "1.75rem" }}>
            <a href="#features" style={{ color: "var(--text-muted)", fontSize: "0.9rem", fontWeight: 600 }}>Features</a>
            <a href="#how-it-works" style={{ color: "var(--text-muted)", fontSize: "0.9rem", fontWeight: 600 }}>How It Works</a>
            <a href="#knowledge-sources" style={{ color: "var(--text-muted)", fontSize: "0.9rem", fontWeight: 600 }}>Knowledge Base</a>
            <a href="#responsible-ai" style={{ color: "var(--text-muted)", fontSize: "0.9rem", fontWeight: 600 }}>Responsible AI</a>
            <Link to="/login" className="btn btn-secondary btn-sm" style={{ marginLeft: "0.5rem" }}>Log In</Link>
            <Link to="/app/assistant" className="btn btn-primary btn-sm">Try Assistant</Link>
          </nav>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section style={{ padding: "5rem 1.5rem 4rem", position: "relative", overflow: "hidden" }}>
        <div style={{
          position: "absolute",
          top: "-10%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "600px",
          height: "300px",
          background: "radial-gradient(circle, rgba(13,148,136,0.15) 0%, rgba(37,99,235,0.1) 50%, transparent 70%)",
          filter: "blur(60px)",
          pointerEvents: "none"
        }} />

        <div className="container" style={{ textAlign: "center", maxWidth: "900px", margin: "0 auto", position: "relative", zIndex: 1 }}>
          <div className="badge badge-primary" style={{ padding: "0.4rem 1rem", fontSize: "0.82rem", marginBottom: "1.5rem" }}>
            <Sparkles size={14} style={{ marginRight: "0.4rem" }} /> Information Retrieval & Web Analytics Project (IT 3041)
          </div>

          <h1 style={{ fontSize: "3.2rem", fontWeight: 800, lineHeight: 1.15, marginBottom: "1.5rem", letterSpacing: "-0.02em" }}>
            Trusted Public Health Intelligence, <br />
            <span style={{ background: "linear-gradient(135deg, #38bdf8, #34d399)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Powered by Multi-Agent AI
            </span>
          </h1>

          <p style={{ fontSize: "1.15rem", color: "var(--text-muted)", lineHeight: 1.7, marginBottom: "2.5rem", maxWidth: "780px", margin: "0 auto 2.5rem" }}>
            PublicHealth-AI retrieves evidence from verified public-health sources (WHO, CDC) and transforms complex health information into clear, traceable answers with 100% citation grounding.
          </p>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "1rem", flexWrap: "wrap" }}>
            <Link to="/app/assistant" className="btn btn-primary btn-lg" style={{ boxShadow: "0 0 25px rgba(37,99,235,0.4)" }}>
              Explore AI Assistant <ArrowRight size={18} />
            </Link>
            <a href="#how-it-works" className="btn btn-secondary btn-lg">
              Explore How It Works
            </a>
          </div>

          {/* Trust Badges Bar */}
          <div style={{ display: "flex", justifyContent: "center", gap: "2rem", marginTop: "3.5rem", flexWrap: "wrap", borderTop: "1px solid var(--border-color)", paddingTop: "2rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", color: "var(--text-muted)" }}>
              <CheckCircle2 size={16} color="var(--success)" /> Evidence-Grounded
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", color: "var(--text-muted)" }}>
              <CheckCircle2 size={16} color="var(--success)" /> Source-Attributed
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", color: "var(--text-muted)" }}>
              <CheckCircle2 size={16} color="var(--success)" /> Privacy-Aware (PII Redaction)
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", color: "var(--text-muted)" }}>
              <CheckCircle2 size={16} color="var(--success)" /> Responsible AI Guardrails
            </div>
          </div>
        </div>
      </section>

      {/* 3. PROBLEM VS SOLUTION COMPARISON */}
      <section style={{ padding: "4rem 1.5rem", background: "var(--bg-surface)", borderTop: "1px solid var(--border-color)", borderBottom: "1px solid var(--border-color)" }}>
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: "3rem" }}>
            <h2 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.75rem" }}>The Public Health Information Problem</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "1rem" }}>Why traditional search engines fail for public health inquiry</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "2rem" }}>
            {/* Traditional Search Box */}
            <div className="card" style={{ borderLeft: "4px solid var(--danger)", background: "rgba(239, 68, 68, 0.03)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", color: "#fca5a5", fontWeight: 700, marginBottom: "1rem" }}>
                <AlertCircle size={20} /> Traditional Keyword Search
              </div>
              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.8rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>❌ Fragmented search results across hundreds of static PDFs</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>❌ Technical medical jargon difficult for general public to interpret</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>❌ Risk of unverified advice and false medical claims online</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>❌ Generic LLM chatbots hallucinate unsupported medical facts</li>
              </ul>
            </div>

            {/* PublicHealth-AI Solution Box */}
            <div className="card" style={{ borderLeft: "4px solid var(--secondary)", background: "rgba(13, 148, 136, 0.04)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", color: "var(--secondary-glow)", fontWeight: 700, marginBottom: "1rem" }}>
                <ShieldCheck size={20} /> PublicHealth-AI Platform
              </div>
              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.8rem", color: "var(--text-main)", fontSize: "0.9rem" }}>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>✓ Grounded retrieval strictly from WHO and CDC documents</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>✓ Automated Medical NER & Intent classification for key topics</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>✓ Transparent page-level citations for every synthesized answer</li>
                <li style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>✓ Built-in Responsible AI refusal logic for dosage/diagnosis risks</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. KEY FEATURES GRID */}
      <section id="features" style={{ padding: "5rem 1.5rem" }}>
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: "3.5rem" }}>
            <span className="badge badge-primary" style={{ marginBottom: "0.8rem" }}>Platform Features</span>
            <h2 style={{ fontSize: "2.2rem", fontWeight: 800 }}>Designed for Public Health Excellence</h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.5rem" }}>
            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(59, 130, 246, 0.15)", color: "#60a5fa", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <FileText size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>Evidence-Grounded RAG</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>All answers are synthesized purely from indexed public health guidelines with explicit page and document citations.</p>
            </div>

            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(13, 148, 136, 0.15)", color: "var(--secondary)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <Bot size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>Multi-Agent System</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Three specialized agents communicate via HTTP/REST protocol: Query Analysis, Medical Retrieval, and Response Synthesis.</p>
            </div>

            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(139, 92, 246, 0.15)", color: "#a78bfa", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <Activity size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>Medical NER & NLP</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Detects diseases (Dengue, Malaria, TB, COVID), symptoms, intents, and risk levels automatically before searching.</p>
            </div>

            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(245, 158, 11, 0.15)", color: "#fbbf24", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <Lock size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>PII Protection & Privacy</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Sanitizes phone numbers, emails, and personal IDs from queries prior to vector retrieval or LLM submission.</p>
            </div>

            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(239, 68, 68, 0.15)", color: "#fca5a5", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <ShieldCheck size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>Responsible AI Guardrails</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Enforces strict refusal logic for personalized medication dosage or medical diagnosis requests.</p>
            </div>

            <div className="card card-interactive">
              <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: "rgba(6, 182, 212, 0.15)", color: "#38bdf8", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.2rem" }}>
                <Database size={22} />
              </div>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "0.5rem" }}>Evidence Explorer</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Inspect vector search scores, chunk similarity, document page numbers, and original authoritative PDFs.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS (MULTI-AGENT WORKFLOW) */}
      <section id="how-it-works" style={{ padding: "5rem 1.5rem", background: "var(--bg-surface)", borderTop: "1px solid var(--border-color)" }}>
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: "3.5rem" }}>
            <span className="badge badge-success" style={{ marginBottom: "0.8rem" }}>Agentic Architecture</span>
            <h2 style={{ fontSize: "2.2rem", fontWeight: 800 }}>How the Multi-Agent System Operates</h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
            {[
              { step: "01", title: "Query Input", desc: "User inputs a public health question into the assistant." },
              { step: "02", title: "Agent 1 Analysis", desc: "PII is redacted; NER extracts diseases/symptoms; intent & risk evaluated." },
              { step: "03", title: "REST Agent Comm", desc: "Agent 1 issues HTTP POST request to Agent 2 with structured search payload." },
              { step: "04", title: "Agent 2 Retrieval", desc: "Vector store searches indexed WHO/CDC chunks with similarity scoring." },
              { step: "05", title: "Agent 3 RAG", desc: "LLM synthesizes response strictly grounded in retrieved evidence with citations." },
              { step: "06", title: "Guardrail Check", desc: "Responsible AI validates citations, checks disclaimers, and returns final answer." },
            ].map((s, idx) => (
              <div key={idx} className="card" style={{ position: "relative", overflow: "hidden" }}>
                <span style={{ fontSize: "2.5rem", fontWeight: 800, color: "var(--border-highlight)", opacity: 0.25, position: "absolute", top: "10px", right: "15px" }}>
                  {s.step}
                </span>
                <h4 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.5rem" }}>{s.title}</h4>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. AUTHORITATIVE KNOWLEDGE SOURCES */}
      <section id="knowledge-sources" style={{ padding: "4rem 1.5rem" }}>
        <div className="container" style={{ textAlign: "center" }}>
          <h3 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}>Authoritative Knowledge Sources</h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.95rem", marginBottom: "2rem" }}>
            Designed to work directly with verified public-health documentation and guidelines:
          </p>

          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "2.5rem", flexWrap: "wrap" }}>
            <div style={{ padding: "1rem 2rem", background: "var(--bg-surface)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-md)", fontWeight: 700, fontSize: "1.1rem" }}>
              🏛️ World Health Organization (WHO)
            </div>
            <div style={{ padding: "1rem 2rem", background: "var(--bg-surface)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-md)", fontWeight: 700, fontSize: "1.1rem" }}>
              🏢 Centers for Disease Control (CDC)
            </div>
            <div style={{ padding: "1rem 2rem", background: "var(--bg-surface)", border: "1px solid var(--border-color)", borderRadius: "var(--radius-md)", fontWeight: 700, fontSize: "1.1rem" }}>
              📜 Ministry of Health Guidelines
            </div>
          </div>
        </div>
      </section>

      {/* 7. RESPONSIBLE AI STATEMENT */}
      <section id="responsible-ai" style={{ padding: "4rem 1.5rem", background: "rgba(13, 148, 136, 0.05)", borderTop: "1px solid var(--border-color)", borderBottom: "1px solid var(--border-color)" }}>
        <div className="container" style={{ maxWidth: "800px", margin: "0 auto", textAlign: "center" }}>
          <ShieldCheck size={40} color="var(--secondary)" style={{ marginBottom: "1rem" }} />
          <h2 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "1rem" }}>Responsible AI Principles</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.95rem", lineHeight: 1.7, marginBottom: "1.5rem" }}>
            PublicHealth-AI adheres strictly to Responsible AI practices. The system never provides personalized medical diagnosis, prescription, or drug dosage recommendations. If evidence is insufficient, it clearly states fallback limitations instead of hallucinating.
          </p>
          <div className="badge badge-success" style={{ padding: "0.5rem 1.25rem", fontSize: "0.85rem" }}>
            Academic Project — IT 3041 (Information Retrieval and Web Analytics)
          </div>
        </div>
      </section>

      {/* 8. FINAL CTA BANNER */}
      <section style={{ padding: "5rem 1.5rem", textAlign: "center" }}>
        <div className="container" style={{ maxWidth: "700px", margin: "0 auto" }}>
          <h2 style={{ fontSize: "2.4rem", fontWeight: 800, marginBottom: "1rem" }}>Explore Grounded Public Health AI</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "1.05rem", marginBottom: "2rem" }}>
            Test evaluation queries, inspect agent workflows, and view evidence citations live in the dashboard.
          </p>
          <Link to="/app/assistant" className="btn btn-primary btn-lg">
            Open AI Assistant <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* 9. FOOTER */}
      <footer style={{ background: "var(--bg-sidebar)", borderTop: "1px solid var(--border-color)", padding: "3rem 1.5rem 2rem", fontSize: "0.88rem", color: "var(--text-muted)" }}>
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "2rem", marginBottom: "2rem" }}>
            <div>
              <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.5rem" }}>
                PUBLICHEALTH-AI
              </div>
              <p style={{ maxWidth: "320px", fontSize: "0.82rem" }}>
                Evidence-Grounded Public Health Intelligence Platform for Information Retrieval and Web Analytics (IT 3041).
              </p>
            </div>
            <div>
              <h5 style={{ color: "var(--text-main)", marginBottom: "0.75rem" }}>Quick Links</h5>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <Link to="/app/assistant">AI Assistant</Link>
                <Link to="/app/evidence">Evidence Explorer</Link>
                <Link to="/app/knowledge">Knowledge Base</Link>
                <Link to="/app/responsible-ai">Responsible AI</Link>
              </div>
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "1.5rem", textAlign: "center", fontSize: "0.78rem" }}>
            <strong>Academic Disclaimer:</strong> PublicHealth-AI provides evidence-grounded public-health information for educational and informational purposes. It is not a substitute for professional medical advice, diagnosis, or treatment.
          </div>
        </div>
      </footer>
    </div>
  );
}
