# PUBLICHEALTH-AI — Final Upgrade Plan & Architecture Audit

**Project:** PUBLICHEALTH-AI — Evidence-Grounded Public Health Intelligence Platform  
**Course:** Information Retrieval and Web Analytics (IT 3041)  
**Domain:** Public Health  
**Project Type:** Multi-Agent AI + NLP + Information Retrieval + RAG + Responsible AI  
**Document Version:** 1.0.0 (Final Upgrade Specification)

---

## 1. Executive Summary & Audit Overview

This audit documents the current state of the **PUBLICHEALTH-AI** Mid-Evaluation prototype and outlines the detailed technical roadmap to transform it into a university final-year capstone project. 

The existing prototype is fully functional with a 6-step multi-agent RAG pipeline, FastAPI backend, TF-IDF/Vector Store document retrieval system, PII sanitization, Responsible AI refusal guardrails, and a React/Vite dashboard. The final upgrade will build directly upon this solid architecture without breaking existing functionality, preserving all APIs, and elevating the system into an enterprise-grade SaaS public health intelligence platform.

---

## 2. Comprehensive Repository Audit

### 2.1 Frontend Architecture
* **Framework:** React 18 + Vite 6 + React Router DOM v6
* **HTTP Client:** Axios with JWT request interceptor (`localStorage` token management)
* **Current Routes:**
  * `/dashboard` — Main query assistant, preset evaluation triggers, tabbed response/pipeline view.
  * `/login` — User authentication form.
  * `/register` — New account registration form.
* **Current Components:**
  * `Navbar.jsx` — Header with system status indicator and user badge.
  * `PipelineVisualizer.jsx` — 6-step agentic workflow execution tracker.
  * `EvidenceDrawer.jsx` — Retrieved chunk breakdown with similarity bars.
  * `SafetyAlerts.jsx` — PII redaction and Responsible AI guardrail report card.
* **Styling:** Vanilla CSS (`src/index.css`) with custom CSS custom properties (dark theme palette).

### 2.2 Backend Architecture
* **Framework:** FastAPI (Python 3.13) running on Uvicorn
* **Configuration:** `pydantic-settings` (`app/config.py`) loading `.env` variables
* **API Routers & Endpoints:**
  * `GET /health` — Liveness/readiness probe reporting vector store chunk count.
  * `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` — JWT Authentication.
  * `POST /api/agents/analyze` — Agent 1 Query Analysis API.
  * `POST /api/agents/retrieve`, `GET /api/retrieval/status` — Agent 2 Medical Retrieval API.
  * `POST /api/query` — Master 6-step Agentic RAG Pipeline execution gateway.

### 2.3 Multi-Agent System Design
1. **Agent 1 — Query Analysis Agent (`app/agents/query_agent.py`):**
   * PII Sanitization (redacts phone numbers, emails, IDs via regex).
   * Medical NER (extracts diseases like Dengue, Malaria, TB, Influenza, COVID-19, symptoms, and medications).
   * Intent Classification (SYMPTOMS, PREVENTION, TRANSMISSION, TREATMENT_INFORMATION, UNSUPPORTED_MEDICAL_REQUEST, GENERAL_INFORMATION).
   * Risk Classification (LOW, HIGH).
2. **Inter-Agent Communication (`app/agents/communicator.py`):**
   * HTTP REST client connecting Agent 1 to Agent 2 via `POST /api/agents/retrieve`.
3. **Agent 2 — Medical Retrieval Agent (`app/agents/retrieval_agent.py`):**
   * Constructs optimal search queries from NER entities.
   * Queries vector store, retrieves top-K chunks with metadata (source, title, page, topic, disease).
4. **Agent 3 — Evidence-Based Response Agent (`app/agents/response_agent.py`):**
   * Generates grounded LLM answers using retrieved context (supports OpenAI API or structured stub engine).
   * Formats in-text citations (`[Doc: Title, Page: N]`).

### 2.4 Responsible AI & Security Layer
* **Guardrails (`app/responsible_ai/guardrails.py`):**
  * Refuses personalized medical diagnoses and drug dosage calculations.
  * Post-validates citations against retrieved chunks.
  * Appends mandatory medical disclaimers to all outputs.
* **Security (`app/security/`):**
  * Passlib password hashing (`pbkdf2_sha256` / `bcrypt`).
  * PyJWT token generation and verification.
  * PII redaction before vector store querying or LLM prompt generation.
  * Pydantic request input validation.

### 2.5 Knowledge Base & Retrieval System
* **Knowledge Sources:** Official WHO Guidelines (Dengue, Malaria), CDC datasets, public health documents.
* **Vector Store:** `NumpyVectorStore` (`app/retrieval/vector_store.py`) backed by TF-IDF / cosine similarity and serializable to `embeddings.npy`, `metadata.json`, and `texts.json`.
* **Ingestion Script:** `backend/scripts/ingest_documents.py` (PDF extraction via `pypdf`, cleaning, chunking, and indexing).

---

## 3. Comparative Evaluation & Upgrade Scope

| Area | Current Mid-Evaluation State | Targeted Final Project State |
|---|---|---|
| **Public Presence** | Direct redirect to `/dashboard` | Enterprise Landing Page with Hero, Features, Workflow, and Disclaimers |
| **App Layout** | Single container page | Modern SaaS Layout (Sidebar + Top Bar + View Router + Theme Switcher) |
| **Evidence Access** | Embedded tab inside query response | Dedicated **Evidence Explorer** with search, multi-filters, sorting, and metadata |
| **Knowledge Management** | Manual CLI script execution | **Knowledge Base Hub** with UI stats, document list, and Admin Document Upload |
| **Responsible AI** | Result tab with basic checks | Dedicated **Responsible AI Center** + Interactive **Safety Testing Center** |
| **Analytics** | None | **Analytics Dashboard** with intent breakdown, risk metrics, and query distributions |
| **User Features** | Session-only query results | Persistent **Search History** and **Saved Answers** |
| **Admin System** | Basic auth without roles | Role-Based Access Control (Admin vs User), Ingestion Status, and System Logs |
| **UI Aesthetics** | Basic dark theme | Modern Health-Tech SaaS Design System (CSS tokens, dark/light mode, micro-animations) |

---

## 4. Key Strengths to Preserve
1. **Working 6-Step Multi-Agent Pipeline:** The flow (`Input -> Query Analysis -> REST Communication -> Medical Retrieval -> Evidence Response -> Guardrails`) is rock-solid and must remain intact.
2. **Robust Responsible AI Rules:** Safe refusal logic for dosage/diagnosis queries is working as required by academic standards.
3. **No External API Hard Dependency:** The fallback stub generator ensures demo reliability even without active OpenAI API keys.
4. **Clean Code Structure:** Modular separation of agents, NLP modules, retrieval components, security layers, and API endpoints.

---

## 5. Architectural Upgrade Specifications

### 5.1 Frontend Design System (`src/index.css`)
* Establish CSS variables for:
  * Primary: Deep Medical Blue (`#0A2540` / `#1E3A8A`)
  * Secondary: Healthcare Green / Teal (`#0D9488` / `#10B981`)
  * Accent: Soft Cyan (`#06B6D4`)
  * Background Light / Dark modes (`#F8FAFC` vs `#0B0F19`)
  * Glassmorphism cards, subtle borders, card hover lift, skeleton animations.

### 5.2 New Frontend Views
1. **Landing Page (`/`):** Hero, Problem statement vs Traditional search, Multi-Agent workflow, Knowledge sources, Responsible AI highlights, CTA.
2. **Dashboard Overview (`/app`):** High-level summary cards (Total Queries, Documents Indexed, Retrieval Rate, Safety Score), recent queries, quick actions.
3. **AI Assistant (`/app/assistant`):** Premium query engine with real-time agent workflow step indicators, structured response layout, citations, entity tags.
4. **Evidence Explorer (`/app/evidence`):** Document search, filter by Source (WHO/CDC/Gov), Topic (Dengue, Malaria, TB, COVID), Year, and similarity score sorting.
5. **Knowledge Base (`/app/knowledge`):** Indexing status, document catalog, PDF page count, upload document modal (Admin).
6. **Responsible AI Center (`/app/responsible-ai`):** Safety metrics, policy breakdown, PII redaction logs.
7. **Safety Testing Center (`/app/safety-test`):** One-click execution of 6 standard demo test cases (Normal query, Diagnosis refusal, Dosage refusal, PII redaction, Out-of-KB fallback, Out-of-domain request).
8. **Analytics Dashboard (`/app/analytics`):** Visual distribution of query intents, disease topics, risk levels, and system latency.
9. **Search History & Saved Answers (`/app/history`, `/app/saved`):** Persistent storage of user queries and saved evidence responses.
10. **System Status (`/app/status`):** Real-time monitoring of backend, vector store, LLM, and agent endpoints.
11. **Commercialization & About (`/app/commercialization`, `/app/about`):** SaaS market positioning, target audience (Hospitals/NGOs), pricing model, team details.

### 5.3 Backend Enhancements
1. **Admin & Upload Endpoints:** `POST /api/documents/upload`, `GET /api/documents`
2. **History & Saved Endpoints:** `GET/POST/DELETE /api/history`, `GET/POST/DELETE /api/saved`
3. **Analytics Endpoint:** `GET /api/analytics`
4. **Enhanced Medical NER & Intent:** Support for outbreak information, warning sign detection, and organization tags.
5. **Strict Similarity Threshold:** Enforce `MIN_SIMILARITY_SCORE` to prevent low-confidence hallucinations and return standard fallback message when evidence is insufficient.

---

## 6. Recommended Implementation Order

```mermaid
graph TD
    P1[Phase 1: Project Audit & Planning] --> P2[Phase 2: Design System & CSS Variables]
    P2 --> P3[Phase 3: Landing Page & Public Routes]
    P3 --> P4[Phase 4: SaaS Dashboard & Navigation]
    P4 --> P5[Phase 5: Refined AI Assistant & Agent Steps]
    P5 --> P6[Phase 6: Dedicated Evidence Explorer]
    P6 --> P7[Phase 7: Knowledge Base & Upload System]
    P7 --> P8[Phase 8: Responsible AI & Safety Testing Center]
    P8 --> P9[Phase 9: Analytics, History & Saved Answers]
    P9 --> P10[Phase 10: System Status & Security Polish]
    P10 --> P11[Phase 11: Testing & Documentation]
```

1. **Phase 1: Project Audit & Plan** — Completed (`docs/final-upgrade-plan.md`).
2. **Phase 2: Design System & Theme Engine** — Centralized CSS variables, typography, dark/light mode toggle.
3. **Phase 3: Landing Page** — Build conversion-focused public landing page.
4. **Phase 4: Main Layout & Navigation** — Implement responsive Sidebar + Topbar layout.
5. **Phase 5: AI Assistant Redesign** — Elevate query interface with live agentic step visualizer and structured output cards.
6. **Phase 6: Evidence Explorer & Knowledge Base** — Search, filter, and document upload views.
7. **Phase 7: Responsible AI & Safety Testing** — Interactive safety evaluation suite.
8. **Phase 8: Analytics & User Features** — History, saved answers, and chart metrics.
9. **Phase 9: Backend API Extensions** — Upload endpoints, history persistence, analytics provider.
10. **Phase 10: Final Verification & Documentation** — Test suite, README update, and architecture diagrams.

---

## 7. Next Steps & Approval Request

With the project audit completed and documented in `docs/final-upgrade-plan.md`, the next phase will begin upon user confirmation. All work will adhere strictly to non-destructive refactoring rules.
