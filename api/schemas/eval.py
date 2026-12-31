from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class TaskAssertion(BaseModel):
    type: str = Field(
        description="contains, equals, tool_called, json_match"
    )
    expected: str | dict | list
    weight: float = 1.0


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

    model_config = {"from_attributes": True}
