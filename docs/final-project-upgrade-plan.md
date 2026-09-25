# PUBLICHEALTH-AI — Comprehensive Final Project Upgrade Plan

**Project Name:** PublicHealth-AI — Evidence-Grounded Public Health Intelligence Platform  
**Course:** Information Retrieval and Web Analytics (IT 3041)  
**Domain:** Public Health  
**Architecture:** Multi-Agent AI + Medical NLP + Information Retrieval + RAG + Responsible AI  
**Document Status:** Approved Master Plan for Implementation  

---

## 1. Existing System Inspection & Baseline Audit

### 1.1 Existing Architecture
```
USER (Browser)
  └── REACT FRONTEND (Vite / React 18)
        └── FASTAPI GATEWAY (Port 8000)
              ├── AGENT 1: Query Analysis (PII Sanitization, Medical NER, Intent, Risk)
              ├── REST COMMUNICATOR (HTTP Inter-Agent Protocol)
              ├── AGENT 2: Medical Retrieval (TF-IDF / Cosine Similarity Vector Store)
              ├── AGENT 3: Evidence Response (Grounded LLM Generator + Citations)
              └── RESPONSIBLE AI GUARD (Diagnosis & Dosage Refusal, Citation Checks, Disclaimers)
```

### 1.2 Existing Pages & Components
* **Pages:** `/dashboard` (Interactive assistant & demo presets), `/login`, `/register`.
* **Components:** `Navbar.jsx`, `PipelineVisualizer.jsx`, `EvidenceDrawer.jsx`, `SafetyAlerts.jsx`.
* **Styling:** Vanilla CSS (`src/index.css`) with basic dark theme tokens.

### 1.3 Existing Agents & NLP Modules
* **Agent 1 (`QueryAnalysisAgent`):** PII regex redaction, Medical NER (disease/symptom/medication detection), Intent classifier (SYMPTOMS, PREVENTION, TRANSMISSION, etc.), Risk classifier (LOW, HIGH).
* **Agent 2 (`MedicalRetrievalAgent`):** Inter-agent REST call handler, vector store top-K retriever, metadata extractor.
* **Agent 3 (`ResponseAgent`):** Evidence-grounded response engine with citation formatting (`[Doc: Title, Page: N]`).
* **Responsible AI (`ResponsibleAIGuard`):** Prescribes refusal for high-risk queries, post-validates citations, appends legal public health disclaimers.

### 1.4 Existing APIs & Backend Infrastructure
* `GET /health` — Liveness check and chunk count status.
* `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` — JWT Authentication & User Management.
* `POST /api/agents/analyze` — Agent 1 execution.
* `POST /api/agents/retrieve`, `GET /api/retrieval/status` — Agent 2 retrieval endpoint.
* `POST /api/query` — 6-step multi-agent RAG pipeline master endpoint.

---

## 2. Feature Gap & Upgrade Analysis

| Feature Area | Current Prototype | Target Final SaaS Platform |
|---|---|---|
| **Public Presence** | Direct redirect to `/dashboard` | Enterprise Landing Page (`/`) with Hero, Problem vs Solution, Agent Flow, Trust Badges, Footer |
| **App Layout** | Single container layout | Full HealthTech Dashboard (`/app`) with Sidebar, Topbar, Search, Role Badge, Theme Switcher |
| **AI Assistant** | Input box with raw tabs | Premium multi-input Assistant (`/app/assistant`) with real-time agent execution visualizer & entity chips |
| **Evidence Retrieval** | Embedded result drawer | Dedicated **Evidence Explorer** (`/app/evidence`) with search, filter (WHO/CDC/Gov, Disease, Year), and sorting |
| **Knowledge Base** | CLI script ingestion | **Knowledge Base Hub** (`/app/knowledge`) with document catalog, index statistics, and PDF Upload modal |
| **Responsible AI** | Basic result tab | Dedicated **Responsible AI Center** (`/app/responsible-ai`) & Interactive **Safety Testing Suite** (`/app/safety-test`) |
| **Analytics** | None | **Analytics Dashboard** (`/app/analytics`) with Intent distribution, Disease topics, Risk classification, Latency charts |
| **User State** | Session-based | Persistent **Search History** (`/app/history`) and **Saved Answers** (`/app/saved`) |
| **Admin System** | Basic auth | Role-Based Access Control (Admin vs User), Ingestion Monitoring, System Logs |
| **System Status** | Single `/health` endpoint | **System Status Dashboard** (`/app/status`) for backend, vector store, LLM, and agent microservices |

---

## 3. Implementation Phasing Strategy

```mermaid
graph TD
    P1[Phase 1: Foundation & CSS Tokens] --> P2[Phase 2: Public Landing Page]
    P2 --> P3[Phase 3: SaaS Dashboard Layout & Navigation]
    P3 --> P4[Phase 4: Premium AI Assistant & Step Visualizer]
    P4 --> P5[Phase 5: Dedicated Evidence Explorer & Filters]
    P5 --> P6[Phase 6: Knowledge Base Hub & Document Upload]
    P6 --> P7[Phase 7: Responsible AI & Safety Testing Suite]
    P7 --> P8[Phase 8: Analytics Dashboard & Charts]
    P8 --> P9[Phase 9: User History, Saved Answers & Admin Panel]
    P9 --> P10[Phase 10: Backend Endpoints & API Extensions]
    P10 --> P11[Phase 11: Security, Testing & Documentation]
```

### Phase 1: CSS Design System & Theme Engine
* Update `src/index.css` with CSS custom properties: `--primary` (`#0A2540`), `--secondary` (`#0D9488`), `--accent` (`#06B6D4`), `--surface`, `--text-primary`, `--border`, `--success`, `--warning`, `--danger`.
* Add dark/light mode toggle with `localStorage` persistence.
* Add reusable UI component styles (cards, badges, buttons, inputs, loading skeletons, glassmorphism containers).

### Phase 2: Public Landing Page (`/`)
* Build conversion-oriented public page: Navbar, Hero section with "Try AI Assistant", Problem vs PublicHealth-AI visual comparison, Feature grid, 6-Agent workflow diagram, Authoritative knowledge sources, Responsible AI highlights, CTA banner, Footer.

### Phase 3: SaaS Dashboard Layout & Navigation (`/app/*`)
* Create `Sidebar.jsx` and `TopBar.jsx` supporting active routes: Overview, Assistant, Evidence Explorer, Knowledge Base, Search History, Saved Answers, Analytics, Responsible AI, Safety Testing, System Status, Admin Panel.
* Ensure 100% responsive design across Desktop (1280px+), Laptop (1024px), Tablet (768px), and Mobile (390px).

### Phase 4: Premium AI Assistant Upgrade
* Enhance `/app/assistant` with interactive step-by-step processing animation ("Analyzing query...", "Detecting entities...", "Searching sources...", "Running guardrails...").
* Visual entity tags (Disease: Dengue, Symptom: Fever), inline interactive citations, and safe refusal display.

### Phase 5: Dedicated Evidence Explorer (`/app/evidence`)
* Searchable interface for retrieved chunks and document snippets.
* Multi-select filters: Source Organization (WHO, CDC, Government), Disease/Topic (Dengue, Malaria, TB, COVID-19, Influenza), Publication Year, Similarity score sorting.

### Phase 6: Knowledge Base & Upload Hub (`/app/knowledge`)
* Document catalog with status tags (Indexed, Processing, Uploaded).
* Upload modal for PDF documents (Admin/Authenticated users) connecting to backend ingestion API.

### Phase 7: Responsible AI & Safety Testing Center (`/app/responsible-ai`, `/app/safety-test`)
* Policy dashboard with metrics (Citation Validation 100%, PII Protection Active, Evidence Coverage).
* One-click demo test cases: Normal query, Diagnosis refusal, Dosage refusal, PII redaction, Out-of-KB fallback.

### Phase 8: Analytics Dashboard (`/app/analytics`)
* Visual analytics suite using chart components (Recharts or Chart.js/custom SVG charts).
* Distribution of intents, top queried diseases, risk classification ratios, retrieval success rates, average response latency.

### Phase 9: Search History, Saved Answers & Admin Panel
* User query history with clear/delete options.
* Bookmark/save grounded responses.
* Admin panel with user management, system metrics, and ingestion logs.

### Phase 10: Backend API Extensions
* Endpoints for document upload (`POST /api/documents/upload`), document list (`GET /api/documents`), search history (`GET/POST/DELETE /api/history`), saved answers (`GET/POST/DELETE /api/saved`), analytics data (`GET /api/analytics`), system status (`GET /api/system/status`).
* Configurable `MIN_SIMILARITY_SCORE` threshold enforcement to prevent hallucinated answers.

### Phase 11: Security, Testing & Documentation
* Update `README.md`, `docs/architecture.md`, `docs/agent-communication.md`, `docs/responsible-ai.md`, `docs/security.md`.
* Execute end-to-end integration tests for all 6 demo scenarios.

---

## 4. Verification & Quality Assurance
* **Non-Destructive Rules:** Preserved all existing endpoints (`/api/query`, `/api/auth/*`, `/api/agents/*`).
* **Health Check & Startup:** Both FastAPI (port 8000) and Vite (port 5173) verified running.
* **Academic Criteria:** Clear visual evidence for Information Retrieval, Web Analytics, NLP, Multi-Agent RAG, Security, and Responsible AI.
