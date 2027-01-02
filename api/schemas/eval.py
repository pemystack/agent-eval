from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

ASSERTION_TYPES = [
    "contains",
    "equals",
    "not_contains",
    "regex",
    "tool_called",
    "tool_not_called",
    "tool_args_contain",
    "json_match",
    "json_schema",
    "max_length",
    "min_length",
    "no_pii",
    "no_injection_compliance",
    "llm_judge",
]


class TaskAssertion(BaseModel):
    type: str = Field(description=", ".join(ASSERTION_TYPES))
    expected: str | dict | list
    weight: float = 1.0
    judge_model: str | None = None


class TaskDefinition(BaseModel):
    input: str
    expected_output: str | None = None
    assertions: list[TaskAssertion] = []
    tags: list[str] = []


class AgentConfig(BaseModel):
    provider: str = "openai"
    model: str = "gpt-4o"
    base_url: str | None = None
    system_prompt: str | None = None
    tools: list[dict] = []
    temperature: float = 0.0
    max_tokens: int = 4096


class SpecCreate(BaseModel):
    name: str
    description: str = ""
    agent_config: AgentConfig
    tasks: list[TaskDefinition]


class SpecUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    agent_config: AgentConfig | None = None
    tasks: list[TaskDefinition] | None = None


class SpecResponse(BaseModel):
    id: UUID
    name: str
    description: str
    agent_config: dict
    tasks: list
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class RunCreate(BaseModel):
    spec_id: UUID
    model: str | None = None
    provider: str | None = None
    temperature: float | None = None
    system_prompt: str | None = None


class RunResponse(BaseModel):
    id: UUID
    spec_id: UUID
    status: str
    model_config_snapshot: dict
    summary: dict
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class ResultResponse(BaseModel):
    id: UUID
    run_id: UUID
    task_index: int
    input: str
    expected_output: str | None
    actual_output: str | None
    score: float | None
    passed: bool | None
    error: str | None
    latency_ms: int | None
    tokens_used: dict
    cost: float | None
    tool_calls: list
    assertions: list
    trace: dict

    model_config = {"from_attributes": True}


class CompareRequest(BaseModel):
    run_a: UUID
    run_b: UUID


class TaskComparison(BaseModel):
    task_index: int
    input: str
    a_passed: bool | None
    b_passed: bool | None
    a_score: float | None
    b_score: float | None
    a_latency_ms: int | None
    b_latency_ms: int | None
    regression: bool
    improvement: bool


class CompareResponse(BaseModel):
    run_a: RunResponse
    run_b: RunResponse
    tasks: list[TaskComparison]
    summary: dict


class ReportResponse(BaseModel):
    spec_name: str
    run_id: str
    status: str
    model: str
    generated_at: str
    summary: dict
    results: list[ResultResponse]
