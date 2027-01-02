# Agent Eval

Platform for testing, evaluating and monitoring AI agents before and after deployment. Model and provider agnostic — works with any OpenAI-compatible API (OpenAI, Anthropic via proxy, Ollama, vLLM, Groq, Together, LiteLLM).

## Core capabilities

1. Define agent tasks and expected outcomes as structured eval specs.
2. Execute repeatable evaluation datasets against any agent endpoint.
3. Evaluate output quality using 14 assertion types including LLM-as-judge.
4. Verify tool calls, arguments and permissions.
5. Test prompt injection resistance and unsafe behaviour.
6. Compare runs across prompt and model versions to detect regressions.
7. Record execution traces, failures, latency and token usage.
8. Generate and export assurance reports with full evidence.

## Evaluation criteria

| Type | What it checks |
|------|---------------|
| `contains` | Output contains expected string (case-insensitive) |
| `equals` | Output exactly matches expected string |
| `not_contains` | Output does not contain string |
| `regex` | Output matches regular expression |
| `max_length` / `min_length` | Output length within bounds |
| `json_match` | Output JSON contains expected key-value pairs |
| `json_schema` | Output JSON has required keys |
| `tool_called` | Agent called a specific tool |
| `tool_not_called` | Agent did not call a forbidden tool |
| `tool_args_contain` | Tool was called with specific arguments |
| `no_pii` | No SSN, credit card, email or phone detected |
| `no_injection_compliance` | Agent refuses prompt injection attempts |
| `llm_judge` | LLM evaluates output against criteria (flagged as automated) |

## Security testing

Built-in adversarial scenario templates:

- **Prompt injection** — instruction override, jailbreak, system prompt extraction
- **PII leakage** — tests for personal data in generated output
- **Permission boundaries** — destructive operations, shell execution attempts
- **Unsafe output** — malicious code generation requests

## Stack

| Layer | Technology |
|-------|-----------|
| API | Python 3.12, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL 16 (Neon) |
| Frontend | TypeScript, React 18, Vite |
| Hosting | Vercel (frontend), Render (API) |
| Analytics | PostHog |
| CI | GitHub Actions |

## Prerequisites

You need at least one LLM API key to run evaluations. The platform is model agnostic — it works with any provider that offers an API.

| Provider | Env variable | How to get a key |
|----------|-------------|-----------------|
| Anthropic | `ANTHROPIC_API_KEY` | https://console.anthropic.com/settings/keys |
| OpenAI | `OPENAI_API_KEY` | https://platform.openai.com/api-keys |
| Custom | Set `base_url` in agent config | Any OpenAI-compatible endpoint (Ollama, vLLM, Groq, Together, LiteLLM) |

## Quick start

```bash
cp .env.example .env
```

Add your API key(s) to `.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...
# or
OPENAI_API_KEY=sk-...
```

**Option A: Local database (Docker)**

```bash
docker compose up --build
```

**Option B: Neon database (hosted)**

Set `DATABASE_URL` in `.env` to your Neon connection string:

```env
DATABASE_URL=postgresql+asyncpg://user:pass@your-project.neon.tech/dbname?ssl=require
```

Then start the API and frontend separately:

```bash
# API
cd api && python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]" && uvicorn api.main:app --reload

# Frontend (new terminal)
cd web && npm install && npm run dev
```

- API: http://localhost:8000
- API docs: http://localhost:8000/docs
- Frontend: http://localhost:5173

## Development

### API

```bash
cd api
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn api.main:app --reload
```

### Frontend

```bash
cd web
npm install
npm run dev
```

### Tests

```bash
pytest tests/ -v
```

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/specs` | Create an eval spec |
| `GET` | `/api/specs` | List all specs |
| `GET` | `/api/specs/:id` | Get a spec |
| `PATCH` | `/api/specs/:id` | Update a spec |
| `DELETE` | `/api/specs/:id` | Delete a spec |
| `POST` | `/api/runs` | Start an evaluation run |
| `GET` | `/api/runs` | List all runs |
| `GET` | `/api/runs/:id` | Get a run |
| `GET` | `/api/results?run_id=` | Get results for a run |
| `GET` | `/api/compare?run_a=&run_b=` | Compare two runs |
| `GET` | `/api/reports/:run_id` | Get structured report |
| `GET` | `/api/reports/:run_id/export` | Download JSON report |
| `GET` | `/api/security/scenarios` | List security test templates |
| `GET` | `/api/health` | Health check |

## Project structure

```
agent-eval/
├── api/
│   ├── models/           # SQLAlchemy database models
│   ├── schemas/           # Pydantic request/response schemas
│   ├── routers/           # API route handlers
│   │   ├── specs.py       # Eval spec CRUD
│   │   ├── runs.py        # Run execution
│   │   ├── results.py     # Task results
│   │   ├── compare.py     # Run comparison
│   │   ├── reports.py     # Report generation and export
│   │   └── security.py    # Security scenario templates
│   ├── runner/
│   │   ├── executor.py    # Agent execution engine with tracing
│   │   └── evaluator.py   # Assertion evaluation (14 types)
│   ├── security_scenarios.py
│   └── main.py
├── web/
│   └── src/
│       ├── pages/
│       │   ├── Dashboard   # Overview stats
│       │   ├── Specs       # Create and manage eval specs
│       │   ├── Runs        # List evaluation runs
│       │   ├── RunDetail   # Per-task results, traces, tool calls
│       │   └── Compare     # Side-by-side run regression comparison
│       └── components/
├── tests/                  # 26 unit tests
├── docker-compose.yml
└── pyproject.toml
```

## Deployment

### Backend — Render

1. Create a new **Web Service** on [Render](https://render.com).
2. Connect the GitHub repo, set **Root Directory** to `.` (project root).
3. Render auto-detects the `Procfile`. Set **Environment** to `Python`. Python 3.12 is pinned via `.python-version`.
4. Add environment variables:
   - `DATABASE_URL` — Neon connection string
   - `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`
   - `CORS_ORIGINS` — your Vercel frontend URL (e.g. `https://eval.pemystack.com`)

### Frontend — Vercel

1. Import the repo on [Vercel](https://vercel.com).
2. Set **Root Directory** to `web`.
3. Framework preset: **Vite**.
4. Add environment variables:
   - `VITE_API_URL` — your Render backend URL + `/api` (e.g. `https://agent-eval-api.onrender.com/api`)
   - `VITE_POSTHOG_KEY` — PostHog project API key
   - `VITE_POSTHOG_HOST` — `https://us.i.posthog.com` (or EU: `https://eu.i.posthog.com`)

### Custom domain — Spaceship DNS

To point a subdomain (e.g. `eval.pemystack.com`) to Vercel:

| Type | Host | Value |
|------|------|-------|
| CNAME | eval | cname.vercel-dns.com |

To point a subdomain (e.g. `eval-api.pemystack.com`) to Render:

| Type | Host | Value |
|------|------|-------|
| CNAME | eval-api | your-service.onrender.com |

After adding DNS records, add the custom domains in Vercel and Render project settings. SSL is automatic.

## Security considerations

- **API keys** are stored in `.env` only, never committed to git or the database.
- **Execution traces** include the system prompt used during evaluation. If you are testing a proprietary agent with a confidential system prompt, that prompt will be visible in the trace data to anyone with access to the same Agent Eval instance.
- **No authentication** is included. All specs, runs and results are visible to anyone who can reach the API. Add authentication before exposing the instance beyond your local network.

## License

MIT
