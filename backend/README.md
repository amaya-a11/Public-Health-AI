# PublicHealth-AI Backend

FastAPI backend: the five agents and the phai-agent/1.0 protocol, NLP, hybrid retrieval, security and
the REST API. The full project description, results and contributors are in the
[main README](../README.md).

## Quick start

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
```

Fill in `.env` (MongoDB URL, Gemini API key, and the generated secrets described in `.env.example`).

### 1. Build the knowledge base (first run only)

With the server stopped:

```bash
python scripts/add_documents.py
```

Indexes the PDFs in `data/raw` (text extraction, 500-character chunks, Gemini embeddings) into
`data/chroma_db/` and the MongoDB catalog. It skips files already indexed and resumes after a Gemini
quota stop.

### 2. Run the API

```bash
uvicorn app.main:app --reload --port 8000
```

- Health: http://127.0.0.1:8000/health
- Interactive API docs: http://127.0.0.1:8000/docs
- Main question endpoint: `POST /api/v1/chat/query` with `{"query": "..."}` (login token required)
- Agent endpoints (internal, `X-Agent-Key` header): `POST /api/v1/agents/{router|safety|retrieval|generator|evaluator}`

### 3. Make an admin

Register in the app, then `python scripts/set_user_role.py <username> admin`.

## Scripts

| Script | Purpose |
|---|---|
| `add_documents.py` | Index the PDFs in `data/raw` |
| `rebuild_vector_store.py` | Rebuild the whole vector store from vetted sources |
| `set_user_role.py` / `set_password.py` | Change a user's role or password |
| `protect_chat_history.py` | Redact and encrypt history saved before encryption was added |
| `system_check.py` | 63 end-to-end checks against a running server |
| `evaluate_pipeline.py`, `evaluate_nlp.py`, `evaluate_fairness.py`, `measure_costs.py` | Evaluations (results in `evaluation/results/`) |

## Layout

| Folder | Contents |
|---|---|
| `app/agents/` | `protocol.py` (messages and contracts), `orchestrator.py` (LangGraph over HTTP), `routing.py`, `rag_agents.py` (the five agents) |
| `app/api/v1/endpoints/` | REST endpoints |
| `app/core/` | Configuration, JWT and roles, input protection, encryption, rate limits |
| `app/nlp/` | NER, intent classification, embedding k-NN, spelling correction |
| `app/services/` | Hybrid retrieval, ingestion, cost model |
| `evaluation/` | Test sets and results |
