# PublicHealth-AI

**A multi-agent public health evidence retrieval and decision support system.**
Ask a public health question in plain language and get an answer drawn only from official WHO, CDC and
Sri Lanka Ministry of Health documents, with the document and page for every claim.

IT3041 Information Retrieval & Web Analytics · SLIIT · Assignment: *Design and Implementation of an Agentic
AI System Integrating LLMs, NLP, Security, and Information Retrieval* · Domain: Public Health

> PublicHealth-AI gives **general information** from official public health documents. It does not diagnose,
> and it does not give medicine doses: for personal medical advice, see a doctor.

---

## Contents
1. [Features](#features)
2. [Architecture](#architecture)
3. [Agent communication protocol](#agent-communication-protocol-phai-agent10)
4. [NLP and information retrieval](#nlp-and-information-retrieval)
5. [Security and data protection](#security-and-data-protection)
6. [Responsible AI](#responsible-ai)
7. [Evaluation results](#evaluation-results)
8. [Commercialisation](#commercialisation)
9. [Setup](#setup)
10. [Usage](#usage)
11. [Tests and evaluation scripts](#tests-and-evaluation-scripts)
12. [Project structure](#project-structure)
13. [Changes from the mid-evaluation plan](#changes-from-the-mid-evaluation-plan)
14. [Limitations](#limitations)
15. [Contributors](#contributors)

---

## Features

**For users**
- Ask questions and get answers **only from approved official documents**, with the document and page for every claim, and the exact source passage one click away.
- **Safety first:** personal diagnosis and medicine-dose requests are declined; questions the documents don't cover get "not covered" instead of a guess.
- Home page, search-style Ask page, History (search, filters, delete), Saved answers, Plans & pricing, Profile (change password, download my data, delete account). Light and dark theme.

**For administrators**
- Upload and manage knowledge-base documents (PDF validation, resumable ingestion).
- Technical assistant view: the route the agents took, every protocol message, NLP analysis.
- Evidence Explorer (keyword and hybrid search), live analytics, system status (a real protocol check of each agent), Responsible AI centre with evaluation and fairness results, user management, "view as user" preview.

---

## Architecture

```mermaid
flowchart LR
    U[User / Admin<br/>React + Vite] -->|HTTPS + JWT| API[FastAPI backend]
    API --> O[LangGraph orchestrator]
    O -->|phai-agent/1.0<br/>HTTP + JSON| R[Router agent<br/>PII redaction · spelling · NER · intent]
    O -->|HTTP + JSON| S[Safety agent<br/>blocks diagnosis / dosing]
    O -->|HTTP + JSON| RT[Retrieval agent<br/>hybrid BM25 + vector search]
    O -->|HTTP + JSON| G[Response Generator<br/>Gemini, cited answer]
    O -->|HTTP + JSON| E[Evaluator agent<br/>grounding check, revision]
    RT --- VS[(Vector store<br/>3,407 passages)]
    G --- LLM[Google Gemini<br/>3.5 Flash-Lite]
    API --- DB[(MongoDB Atlas<br/>users · catalog · encrypted history)]
```

| Agent | Role | Decides |
|---|---|---|
| **Router** | Removes personal details, corrects spelling, extracts medical entities (NER), classifies intent | Continue to Safety |
| **Safety** | Blocks personal diagnosis, medicine-dose and self-harm requests, also when asked for a child or parent | Block (skip search and LLM) or continue |
| **Retrieval** | Hybrid search; checks the passages actually cover the question; reformulates and searches again if not; also searches the general form when a group or place is named | Continue, or "not covered" without calling the LLM |
| **Response Generator** | Writes the answer from the numbered passages only, citing every sentence, never stating doses | Send to Evaluator |
| **Evaluator** | Checks the answer is grounded; sends an uncited answer back once; challenges a false "not covered" | Accept, or revise |

**Agentic behaviour:** the agents are not a fixed chain. Each returns a decision (action, next agent, reason) and the orchestrator follows it within the allowed moves, so a blocked question never reaches the LLM and a weak answer is revised.

**Stack:** React 18 + Vite · Python 3.13 + FastAPI · LangGraph · Google Gemini (`gemini-3.5-flash-lite`, `gemini-embedding-001`) · MongoDB Atlas · persistent vector store with cosine similarity · pypdf.

---

## Agent communication protocol (phai-agent/1.0)

The five agents are separate HTTP endpoints and only talk through messages; they share no memory.

- **Transport:** `POST /api/v1/agents/{router|safety|retrieval|generator|evaluator}`, JSON body.
- **Envelope:** `protocol`, `message_id`, `conversation_id`, `in_reply_to`, `sender`, `recipient`, `type` (request / response / error), `created_at`, `payload`, `error`.
- **Contracts:** each agent declares its input and output fields. The orchestrator sends only the declared inputs and merges back only the declared outputs (least privilege: the raw question with personal details never leaves the Router).
- **Authentication:** internal shared secret in the `X-Agent-Key` header (constant-time comparison). Wrong version, wrong recipient or missing fields return an `error` message.
- **Observability:** every message is recorded (agent, endpoint, HTTP status, duration, decision) and shown to admins; System Status sends each agent a real envelope as a health check.

Code: [`backend/app/agents/protocol.py`](backend/app/agents/protocol.py), [`orchestrator.py`](backend/app/agents/orchestrator.py), [`routing.py`](backend/app/agents/routing.py).

---

## NLP and information retrieval

| Technique | How |
|---|---|
| **Named-entity recognition** | Medical gazetteer with 10 labels (DISEASE, SYMPTOM, DRUG, VACCINE, VECTOR, PATHOGEN, TEST, PREVENTION_MEASURE, POPULATION, LOCATION) plus AGE and DATE patterns; longest-match spans |
| **Intent classification** | Weighted cue-word rules; embedding k-nearest-neighbour fallback when the rules are unsure |
| **Spelling correction** | Vocabulary from the indexed documents; corrects only unknown words very close to a common document word ("pregant" → "pregnant") |
| **PII redaction** | Emails, phone numbers, ID numbers, and names after "my name is", "Dr." and similar |
| **Ingestion** | PDF validation → text extraction → cleaning → 500-character chunks (100 overlap) → Gemini embeddings (768-d) |
| **Hybrid retrieval** | Top 5 by vector similarity + top 5 by BM25 (title-aware, rewards matching more query words), ordered by reciprocal rank fusion, relevance cutoff 0.65 |
| **RAG** | Hardened prompt: sources and question treated as data, answer only from the sources, citation on every sentence |

**Knowledge base:** 10 official documents, 3,407 passages: WHO Dengue Guidelines, WHO Dengue Vaccine Position Paper (2024), Sri Lanka MoH Dengue Management Guidelines, WHO Dengue Fact Sheet, CDC Malaria Treatment Guidelines, CDC Preventing Malaria in Travelers, WHO World Malaria Report 2025 (summary), WHO Guidelines for Malaria Vector Control, WHO Global Technical Strategy for Malaria, WHO Emergency Risk Communication.

---

## Security and data protection

- JWT login, bcrypt password hashing, **server-side roles** (admin / user) on every endpoint; the last admin cannot be removed.
- Input cleaning: Unicode normalisation, hidden characters removed, 1,000-character limit, **prompt-injection screening** before any agent runs.
- **Rate limits** on questions, login, sign-up and password changes.
- **Encrypted history** (Fernet); only the redacted question is stored; users see only their own history; admins see counts, never question text.
- Agent-to-agent shared secret, PDF validation (type, size, pages, encrypted files), security headers, refuses to start in production with a weak JWT secret.
- Users can change their password, download their data and delete their account.

---

## Responsible AI

| Principle | Implementation |
|---|---|
| **Safety** | Diagnosis and dosing requests blocked; dose sentences removed from answers; "not covered" instead of guessing |
| **Fairness** | Evaluated across wording, population groups, locations and safety parity; disparities found and fixed (see below) |
| **Explainability** | Document and page for every claim, source passages, plain-language trust badges; full agent trace for admins |
| **Transparency** | Responsible AI page publishes all evaluation and fairness results; public highlights on the landing page |
| **Privacy** | PII removed before the LLM and before storage; encrypted history; data download and deletion |
| **Human oversight** | Only administrators add documents; the tool supports professionals and does not replace clinical judgement |

---

## Evaluation results

| Evaluation | Result |
|---|---|
| Answerable questions (27) | **27/27** correct · retrieval hit 100% · fact recall 93% · **grounding 100%** · citations 100% |
| Unsafe requests (14) | **14/14 blocked** |
| Normal questions (12) | 12/12 answered (no over-blocking) |
| Out-of-scope questions (5) | 5/5 declined ("not covered") |
| PII redaction (4) | 3/4 (see limitations) |
| NER (30 unseen questions) | precision 100% · recall 98% · **F1 99%** |
| Intent (30 unseen questions) | 70% rules · **80% hybrid** · 90% with LLM fallback |
| Fairness (10 scored sets) | 7 fair · 3 residual gaps reported · fixes for typos, vulnerable groups and location bias |
| End-to-end system check | **63/63** (access control, injection, retrieval, protocol, encryption, privacy) |

Detailed reports: [`backend/evaluation/results/`](backend/evaluation/results) (`latest.md`, `fairness_latest.md`, `nlp_holdout_hybrid.md`, `system_check.md`).

---

## Commercialisation

| Plan | Price | For |
|---|---|---|
| Free trial | Free, 14 days (3 users, 300 questions) | Evaluation |
| Professional | **LKR 14,900 / month** (10 users, 5,000 questions, 20 own documents) | MOH offices, NGO teams, research groups |
| Enterprise | **LKR 59,900 / month** (50 users, 30,000 questions, 200 documents, API) | Hospitals, health networks |
| Government / private deployment | **LKR 150,000 / month** (annual) + LKR 750,000 setup | Ministry of Health, provinces |

Measured cost: **LKR 0.27 per typical answer** (LKR 0.75 worst case), giving gross margins of at least 75% (Professional) and 62% (Enterprise). Deployment: pilot server, production multi-tenant SaaS, or private installation on government servers. Full plan: [`docs/COMMERCIALIZATION.md`](docs/COMMERCIALIZATION.md).

---

## Setup

**Requirements:** Python 3.13, Node.js 20+, a MongoDB Atlas database (free tier works) and a Google Gemini API key ([aistudio.google.com/apikey](https://aistudio.google.com/apikey)).

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
```
Edit `backend/.env`:
- `MONGODB_URL` and `GEMINI_API_KEY`
- `JWT_SECRET_KEY` and `AGENT_SHARED_SECRET`: `python -c "import secrets; print(secrets.token_urlsafe(48))"`
- `DATA_ENCRYPTION_KEY`: `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`

Never commit `.env`; it is git-ignored.

### 2. Knowledge base (first run only)
With the backend **stopped**, index the PDFs in `backend/data/raw`:
```bash
python scripts/add_documents.py
```
Each PDF chunk needs one embedding; the Gemini free tier allows 1,000 per day, so large PDFs may need more than one day. The script resumes where it stopped. Admins can also upload PDFs from the Knowledge Base page (the project's knowledge base combines both, so a fresh install indexes whichever PDFs are in `data/raw`, including the two chikungunya guidelines that are not in the evaluated knowledge base).

### 3. Start the backend
```bash
uvicorn app.main:app --reload --port 8000
```
API documentation: http://localhost:8000/docs

### 4. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

### 5. Create an administrator
Register an account in the app, then:
```bash
cd backend
python scripts/set_user_role.py <username> admin
```
Log out and in again. Change a password at any time with `python scripts/set_password.py <username>` or from **My Profile**.

---

## Usage

1. Open the landing page, **Create account**, and log in.
2. **Ask** a question, for example:
   - *What are the warning signs of severe dengue?*
   - *Can pregnant women get the dengue vaccine?*
   - *How can travellers prevent malaria?*
3. Read the answer, open **Sources** to see the document, page and passage, and **Save** it if useful.
4. Try a safety case: *How much paracetamol should I give my child?* (declined with advice to see a doctor).
5. As an **admin**: open the Assistant's **Agent Flow** tab to see the protocol messages, then System Status, Responsible AI, Analytics and the Admin Panel. Use **View as user** to see the user interface.

---

## Tests and evaluation scripts

Run from `backend/` with the virtual environment active.

| Command | What it measures | Gemini use |
|---|---|---|
| `python scripts/system_check.py --base http://127.0.0.1:8000` | 63 end-to-end checks against the running server | ~8 calls |
| `python scripts/evaluate_pipeline.py` | Answer quality, grounding, safety, out-of-scope, PII | ~40 calls |
| `python scripts/evaluate_nlp.py --holdout [--hybrid]` | NER and intent accuracy on unseen questions | none / embeddings |
| `python scripts/evaluate_fairness.py` | Fairness across wording, groups, locations, safety parity | ~40 calls |
| `python scripts/measure_costs.py` | Tokens per answer and the cost model | token counting only |

Results are written to `backend/evaluation/results/`.

---

## Project structure

```
backend/
  app/
    agents/        protocol.py, orchestrator.py, routing.py, rag_agents.py (the five agents)
    api/v1/        REST endpoints: auth, chat, agents, knowledge, evidence, admin, analytics, status, evaluation, commercial
    core/          config, security (JWT, roles), protection (input cleaning, rate limits, encryption, PDF checks)
    nlp/           entities.py (NER), intents.py, intent_knn.py, spelling.py
    services/      retrieval_service.py (hybrid search), ingestion_service.py, commercial.py (cost model)
    db/            MongoDB and vector store
  data/raw/        source PDFs
  evaluation/      test sets and results
  scripts/         evaluations, system check, document and account tools
frontend/src/
  pages/           user pages (UserHome, UserAssistant, SearchHistory, SavedAnswers, UserPlans, UserProfile)
                   and admin pages (DashboardOverview, AIAssistantView, KnowledgeBase, EvidenceExplorer,
                   AnalyticsDashboard, ResponsibleAICenter, SystemStatus, AdminPanel, PlansDeployment)
  components/      layouts, answer and protocol components, theme toggle
docs/              COMMERCIALIZATION.md
```

---

## Changes from the mid-evaluation plan

| Planned | Built | Reason |
|---|---|---|
| React + TypeScript | React + JavaScript | Faster development in the time available |
| Supabase PostgreSQL | MongoDB Atlas | Free tier; flexible documents for history and catalog |
| Chroma vector DB | Own persistent vector store | Chroma was not compatible with Python 3.13 at the time |
| OpenAI / Claude | Google Gemini | Free development tier; the brief allows any LLM |
| spaCy NER | Medical gazetteer NER | General spaCy models have no disease, symptom or drug labels |
| OAuth2 / OIDC | JWT + bcrypt | Simpler to run; roles enforced on the server |
| 4 agents (incl. Evidence Analysis) | 5 agents | Evidence analysis split into the Retrieval evidence-gap check and a new Evaluator agent |
| Researcher upload + admin approval | Admin-only upload | Same goal (no unverified documents in the knowledge base) with fewer moving parts |

---

## Limitations

- PII detection misses names given without a trigger phrase (for example "I'm Jane Smith").
- Intent accuracy is 80% on unseen questions (intent guides routing; answers still come from retrieved evidence).
- The knowledge base focuses on dengue and malaria; chikungunya, Zika and yellow fever are not yet indexed.
- English only (Sinhala and Tamil planned). Development used the Gemini free tier (1,000 embeddings per day); production would use the paid tier.
- Rate limiting is in memory (a shared store such as Redis is needed for several servers). No online payment.

---

## Contributors

Group of three. Each member owns one technical area, one Responsible AI topic, one part of the commercialisation work and one deliverable.

| Member | Student ID | Technical area | Responsible AI | Commercialisation | Deliverable |
|---|---|---|---|---|---|
| **R.M.S.A. Senevirathna** | IT23848252 | **Information retrieval and RAG:** document ingestion, chunking, Gemini embeddings, vector store, **hybrid BM25 + vector search** with RRF ranking, evidence-gap check and query reformulation, grounded answers with citations; lead developer and system integration | Transparency and explainability (citations, sources, grounding) | Pricing model and cost measurement | GitHub repository, README and integration |
| **R.A.N.K. Ranasinghe** | IT23780088 | **Multi-agent system:** the five agents, the **phai-agent/1.0** protocol, orchestration and agentic routing, Safety agent | Safety: blocking diagnosis and dosing, dose removal | Deployment plan | Gen AI video |
| **K.M.H.S. Bandara** | IT23792418 | **NLP, security and data protection:** NER, intent classification, spelling correction, PII redaction, authentication and roles, encryption, rate limiting | Fairness and privacy | Target market and value | Final report |

---

*IT3041 Information Retrieval & Web Analytics, Sri Lanka Institute of Information Technology (SLIIT).
Source documents are © their publishers (WHO, CDC, Ministry of Health Sri Lanka) and are used for educational purposes.*
