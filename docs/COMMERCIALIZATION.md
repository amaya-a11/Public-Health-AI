# PublicHealth-AI: Commercialisation Plan

Pricing model, target market and deployment plan. Every cost figure is **measured or taken from a published
price list**, and the calculation is in code so it can be rerun when prices change:

| What | Where |
|---|---|
| Token measurement | `backend/scripts/measure_costs.py` → `backend/evaluation/results/cost_latest.json` |
| Prices, tiers, cost model | `backend/app/services/commercial.py` |
| API | `GET /api/v1/commercial/plan` |
| In the app | **Plans & Deployment** page (`/app/plans`) |

Prices checked **30 September 2026**. Exchange rate: **US$1 = LKR 340** (Central Bank of Sri Lanka indicative
rate was LKR 336.66 on 30 June 2026, rounded up for safety).

---

## 1. Target market

PublicHealth-AI answers public-health questions from approved WHO, CDC and Ministry of Health documents, with
page citations and safety guardrails. It is a decision-support tool for professionals, not a consumer
diagnosis app.

| Segment | Need | Example buyer |
|---|---|---|
| Government health services | Consistent, guideline-based answers across districts; outbreak information | Ministry of Health, provincial health departments, MOH offices |
| Hospitals and private health networks | Quick reference to national and WHO guidelines for staff | Private hospital groups, teaching hospitals |
| Research organisations and universities | Searching large guideline collections with sources | Medical faculties, research institutes |
| NGOs and international programmes | Evidence for health-education material and programmes | Dengue / malaria control programmes, NGOs |
| Emergency and outbreak response | Fast answers during outbreaks | Epidemiology units, disaster-response teams |

**Business model:** B2B / B2G SaaS subscription, plus licensed private deployment for government.
**Revenue streams:** subscriptions, private-deployment licences and setup fees, integration and customisation,
training and support.

**Value to customers:** answers in seconds instead of searching guideline PDFs of up to 800 pages; every
answer cites its page; only approved official sources; unsafe requests (personal dosing, self-diagnosis) are
blocked; cost is under one rupee per question.

---

## 2. What one question costs (measured)

Each answered question makes one Gemini generation call (two if the Evaluator agent asks for a revision) and
one or two query embeddings. Blocked and out-of-scope questions never reach the LLM: the Safety and
Retrieval agents route around it.

**Method.** `measure_costs.py` rebuilt the exact prompt the Response Generator sends (same template, real
knowledge-base passages from the documents each question retrieved) for all 27 answerable evaluation
questions, and counted tokens with Gemini's own tokenizer (`count_tokens`). Output tokens were counted on the
real answers from the evaluation run. `--live` mode records Gemini's billed `usage_metadata` instead; the
Generator agent now reports this in every response (`llm_usage`).

| Measured (27 questions) | Mean | 95th percentile |
|---|---|---|
| Input tokens per answer (instructions + ~10 passages + question) | 1,597 | 1,794 |
| Output tokens per answer | 120 | 225 |

**Provider prices** (paid tier, US$ per million tokens, [ai.google.dev/gemini-api/docs/pricing](https://ai.google.dev/gemini-api/docs/pricing)):

| Model | Input | Output |
|---|---|---|
| gemini-3.5-flash-lite (used) | 0.30 | 2.50 |
| gemini-3.5-flash (not used) | 1.50 | 9.00 |
| Embeddings (Gemini Embedding 2 price used as the upper bound; embedding-001 is no longer listed) | 0.20 | – |

**Unit costs**

| Item | US$ | LKR |
|---|---|---|
| Typical answered question (mean tokens, 1 call) | 0.00078 | **0.27** |
| Worst case (95th-percentile tokens, 2 calls after a revision) | 0.0022 | **0.75** |
| Blocked / out-of-scope question (embedding only) | < 0.00001 | ≈ 0 |
| Indexing one PDF (average 341 chunks × 88 tokens, once) | 0.006 | 2.04 |
| Embedding the whole current knowledge base (10 documents, 287k tokens) | 0.057 | 19.5 |

**Why Flash-Lite:** Flash costs 5× more for input and 3.6× more for output. The evaluation shows Flash-Lite
already answers 27/27 answerable questions with 100% of facts grounded in the cited passages, so the more
expensive model is not needed.

**Why the paid tier in production:** Google's price page states that free-tier content is *"used to improve
our products"* and paid-tier content is not. Users' health questions are personal data, so production must use
the paid tier (development used the free tier). The paid tier also removes the free-tier limits that affected
development (1,000 embeddings/day, 15 requests/minute).

---

## 3. Pricing tiers

The three tiers presented at the mid evaluation, now with prices. Question quotas are fair-use limits that
also cap the variable cost.

| | Free trial | Professional | Enterprise | Government / private deployment |
|---|---|---|---|---|
| **Price** | Free, 14 days | **LKR 14,900 / month** (≈ US$44) | **LKR 59,900 / month** (≈ US$176) | **LKR 150,000 / month** on an annual licence (LKR 1.8M / year) + **LKR 750,000 setup** |
| For | Evaluation | MOH offices, NGO teams, research groups | Hospitals, health networks, institutes | Ministry of Health, provinces, emergency units |
| Users | 3 | 10 | 50 | Unlimited |
| Questions / month | 300 | 5,000 | 30,000 | Unlimited |
| Own documents | – | 20 | 200 | Unlimited |
| Extras | Full safety and citations | History, Responsible AI dashboard, email support | Admin and user roles, REST API, priority support, 99.5% uptime target, audit export (roadmap) | Installed on their servers or government cloud, own source collections, training, dedicated support, Sinhala / Tamil (roadmap) |

Over quota: **LKR 3 per question** (about 4× the worst-case cost). Annual billing: **2 months free**.

**Unit economics** (assuming every question hits the worst-case cost, so margins are a lower bound):

| Tier | Price / month | Max AI cost / month | Gross margin | Customers to cover the production servers |
|---|---|---|---|---|
| Professional | LKR 14,900 | LKR 3,793 | **≥ 75%** | 6 |
| Enterprise | LKR 59,900 | LKR 22,919 | **≥ 62%** | 2 |
| Government | LKR 150,000 | paid by the customer (their own Gemini / Vertex AI account) | – | – |

**Illustrative first-year scenario** (not a forecast): 10 Professional + 2 Enterprise + 1 Government
customer = LKR 418,800 / month revenue, against at most LKR 146,168 / month cost (production servers
LKR 62,400 + worst-case AI cost LKR 83,768). Setup fees, support staff and marketing are not included.

**Pricing rationale.** Prices are value-based but checked against cost. The AI cost is so low (LKR 0.27 per
answer) that it is not what limits pricing; the prices reflect time saved by professionals and the support,
hosting and governance each tier needs. Government pricing is an annual licence because public-sector
buying is budget-based and needs predictable yearly cost.

---

## 4. Deployment plan

Every part runs in a container, and the five agents already communicate over HTTP (`phai-agent/1.0`), so
agents can move to separate servers without code changes.

| Option | For | Stack | Monthly cost |
|---|---|---|---|
| **Pilot / shared SaaS** | Trial and first Professional customers | One server (2 vCPU / 4 GB, US$24) running Docker Compose: React build on Nginx, FastAPI, agent endpoints, vector store on disk. MongoDB Atlas Flex (max US$30). Gemini paid tier. | US$64.80 ≈ LKR 22,032 |
| **Production multi-tenant SaaS** | Professional and Enterprise | Two app servers (4 vCPU / 8 GB, US$48 each) behind a load balancer; agents can run on their own server. MongoDB Atlas M10 with backups (US$56.94). CI/CD from GitHub, HTTPS, uptime monitoring. | US$183.53 ≈ LKR 62,400 |
| **Private / government** | MOH and organisations with data-residency rules | Same containers in the customer's data centre or Lanka Government Cloud; self-hosted MongoDB; customer's own Gemini (Vertex AI) account or an on-premise open-weight model. Documents and questions stay inside their network. | Paid by customer (reference sizing ≈ LKR 42,816) |

Monthly costs include 20% for backups, domain / TLS, monitoring and payment fees. Server prices:
[DigitalOcean](https://www.digitalocean.com/pricing/droplets); database: [MongoDB Atlas](https://www.mongodb.com/pricing).

**Production checklist** (configuration already supported by the code):

- `APP_ENV=production` and `DEBUG=false`: the app then refuses to start with the placeholder JWT secret
- Set `JWT_SECRET_KEY`, `DATA_ENCRYPTION_KEY` (chat history encryption) and `AGENT_SHARED_SECRET` (agent-to-agent authentication) from a secret manager
- HTTPS at the load balancer; security headers are added by the app
- Paid Gemini tier; key stored as a secret
- MongoDB Atlas backups; restrict network access to the app servers

**Scaling path.** Gemini rate limits, not our servers, are the first bottleneck, and the paid tier raises them.
Next steps: move the in-memory rate limiter to Redis so several app servers share it; move the JSON vector store
to a managed vector database (for example Atlas Vector Search) when the document count grows; run the agents as
separately scaled services.

**Rollout.**

1. **Pilot (months 1–3):** free pilots with 2–3 MOH offices or NGO dengue programmes; collect feedback and evaluation data.
2. **Launch (months 4–6):** Professional tier on the production stack; publish the evaluation and fairness results.
3. **Scale (months 7–12):** Enterprise tier and the first government private deployment; Sinhala and Tamil questions.

---

## 5. Risks

| Risk | Mitigation |
|---|---|
| LLM price changes | Cost model is code: change the price constants and the page and margins update. 62–75% margins absorb a large increase. |
| Exchange-rate movement (costs in US$, prices in LKR) | Planning rate rounded up; annual price review; AI cost is under 30% of price even in the worst case. |
| Over-reliance on answers | Tool supports professionals, not diagnosis: personal dosing / diagnosis blocked, every answer cited, "not covered" instead of guessing. |
| Data protection | PII redacted before the LLM, encrypted history, paid tier (no training on prompts), private deployment for sensitive customers. |
| Provider lock-in | The LLM is called in one place (Response Generator agent); a private deployment can swap in Vertex AI or an open-weight model. |
