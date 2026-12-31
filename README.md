# Agent Eval

Platform for testing, evaluating and monitoring AI agents before and after deployment.

## What it does

- **Define** agent tasks and expected outcomes as structured eval specs
- **Execute** repeatable evaluation datasets against any OpenAI-compatible agent
- **Evaluate** output quality, task completion and tool call correctness
- **Compare** model and prompt versions side by side
- **Monitor** traces, failures, latency and cost across runs
- **Report** quality scores and risk assessments

## Stack

| Layer | Technology |
|-------|-----------|
| API | Python 3.12, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL 16 + pgvector |
| Frontend | TypeScript, React 18, Vite |
| Infra | Docker Compose |
| CI | GitHub Actions |
| Observability | OpenTelemetry |

## Quick start

```bash
cp .env.example .env
# Add your API keys to .env

docker compose up --build
```

- API: http://localhost:8000
- API docs: http://localhost:8000/docs
- Frontend: http://localhost:5173

## Development

### API (Python)

```bash
cd api
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn main:app --reload
```

### Frontend (React)

```bash
cd web
npm install
npm run dev
```

## Project structure

```
agent-eval/
├── api/                  # FastAPI backend
│   ├── models/           # SQLAlchemy database models
│   ├── schemas/          # Pydantic request/response schemas
│   ├── routers/          # API route handlers
│   ├── runner/           # Agent execution engine
│   └── main.py           # App entrypoint
├── web/                  # React frontend
│   └── src/
│       ├── pages/        # Dashboard, Specs, Runs, Results
│       └── components/   # Shared UI components
├── alembic/              # Database migrations
├── docker-compose.yml
└── pyproject.toml
```

## License

MIT
