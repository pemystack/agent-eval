import asyncio
import time
import uuid
from datetime import UTC, datetime

from anthropic import AsyncAnthropic
from openai import AsyncOpenAI
from sqlalchemy.ext.asyncio import AsyncSession

from api.config import settings
from api.database import async_session
from api.models.eval_result import EvalResult
from api.models.eval_run import EvalRun
from api.runner.evaluator import evaluate_assertions_async
from api.runner.pricing import estimate_cost


async def execute_run(run_id: str) -> None:
    async with async_session() as db:
        run = await db.get(EvalRun, uuid.UUID(run_id))
        if not run:
            return

        run.status = "running"
        run.started_at = datetime.now(UTC)
        await db.commit()

        config = run.model_config_snapshot
        spec = await _load_spec(db, run.spec_id)
        if not spec:
            run.status = "failed"
            run.summary = {"error": "Spec not found"}
            await db.commit()
            return

        provider = config.get("provider", "openai")

        exec_fn = (
            _execute_task_anthropic if provider == "anthropic" else _execute_task_openai
        )
        results = await asyncio.gather(
            *(exec_fn(config, task, i) for i, task in enumerate(spec.tasks))
        )

        passed_count = 0
        failed_count = 0
        total_latency = 0
        total_cost = 0.0

        for result in results:
            result.run_id = run.id
            result.tenant_id = run.tenant_id
            db.add(result)

            if result.passed:
                passed_count += 1
            else:
                failed_count += 1
            total_latency += result.latency_ms or 0
            total_cost += result.cost or 0.0

        run.status = "completed"
        run.completed_at = datetime.now(UTC)
        run.summary = {
            "total": len(spec.tasks),
            "passed": passed_count,
            "failed": failed_count,
            "total_latency_ms": total_latency,
            "total_cost": total_cost,
            "avg_score": (
                round((passed_count / len(spec.tasks)) * 100, 1) if spec.tasks else 0
            ),
        }
        await db.commit()


async def _load_spec(db: AsyncSession, spec_id: uuid.UUID):
    from api.models.eval_spec import EvalSpec

    return await db.get(EvalSpec, spec_id)


async def _execute_task_anthropic(
    config: dict,
    task: dict,
    task_index: int,
) -> EvalResult:
    api_key = config.get("api_key") or settings.anthropic_api_key
    client = AsyncAnthropic(api_key=api_key)

    system_prompt = config.get("system_prompt", "")
    messages = [{"role": "user", "content": task["input"]}]

    trace: dict = {
        "provider": "anthropic",
        "model": config.get("model", "claude-sonnet-4-6"),
        "messages": messages,
        "system": system_prompt[:200] if system_prompt else None,
        "temperature": config.get("temperature", 0.0),
    }

    start = time.monotonic()
    try:
        create_kwargs: dict = {
            "model": config.get("model", "claude-sonnet-4-6"),
            "max_tokens": config.get("max_tokens", 2048),
            "messages": messages,
        }
        if system_prompt:
            create_kwargs["system"] = system_prompt
        temp = config.get("temperature", 0.0)
        if temp and temp > 0:
            create_kwargs["temperature"] = temp
        try:
            response = await client.messages.create(**create_kwargs)
        except TypeError:
            # SDK version may not accept temperature as keyword arg
            create_kwargs.pop("temperature", None)
            response = await client.messages.create(**create_kwargs)
        latency_ms = int((time.monotonic() - start) * 1000)

        actual_output = ""
        for block in response.content:
            if block.type == "text":
                actual_output += block.text

        tool_calls: list[dict] = []
        for block in response.content:
            if block.type == "tool_use":
                tool_calls.append({"name": block.name, "arguments": str(block.input)})

        tokens: dict = {
            "prompt": response.usage.input_tokens,
            "completion": response.usage.output_tokens,
            "total": response.usage.input_tokens + response.usage.output_tokens,
        }

        model_name = config.get("model", "claude-sonnet-4-6")
        cost = estimate_cost(str(model_name), tokens)

        trace["response"] = {
            "content": actual_output[:500],
            "tool_calls": tool_calls,
            "stop_reason": response.stop_reason,
            "tokens": tokens,
            "latency_ms": latency_ms,
            "cost": cost,
        }

        assertions_result = await evaluate_assertions_async(
            task.get("assertions", []),
            actual_output,
            tool_calls,
        )
        passed = (
            all(a["passed"] for a in assertions_result) if assertions_result else None
        )
        score = (
            sum(a["score"] for a in assertions_result) / len(assertions_result)
            if assertions_result
            else None
        )

        return EvalResult(
            task_index=task_index,
            input=task["input"],
            expected_output=task.get("expected_output"),
            actual_output=actual_output,
            score=score,
            passed=passed,
            latency_ms=latency_ms,
            tokens_used=tokens,
            cost=cost,
            tool_calls=tool_calls,
            assertions=assertions_result,
            trace=trace,
        )
    except Exception as e:
        latency_ms = int((time.monotonic() - start) * 1000)
        trace["error"] = str(e)
        trace["latency_ms"] = latency_ms
        return EvalResult(
            task_index=task_index,
            input=task["input"],
            expected_output=task.get("expected_output"),
            error=str(e),
            passed=False,
            score=0.0,
            latency_ms=latency_ms,
            tokens_used={},
            tool_calls=[],
            assertions=[],
            trace=trace,
        )


async def _execute_task_openai(
    config: dict,
    task: dict,
    task_index: int,
) -> EvalResult:
    api_key = config.get("api_key") or settings.openai_api_key
    client = AsyncOpenAI(
        api_key=api_key,
        base_url=config.get("base_url"),
    )

    messages: list[dict] = []
    if config.get("system_prompt"):
        messages.append({"role": "system", "content": config["system_prompt"]})
    messages.append({"role": "user", "content": task["input"]})

    kwargs: dict = {
        "model": config.get("model", "gpt-4o"),
        "messages": messages,
        "temperature": config.get("temperature", 0.0),
        "max_tokens": config.get("max_tokens", 4096),
    }
    if config.get("tools"):
        kwargs["tools"] = config["tools"]

    trace: dict = {
        "provider": "openai",
        "model": kwargs["model"],
        "messages": messages,
        "temperature": kwargs["temperature"],
    }

    start = time.monotonic()
    try:
        response = await client.chat.completions.create(**kwargs)
        latency_ms = int((time.monotonic() - start) * 1000)

        choice = response.choices[0]
        actual_output = choice.message.content or ""
        tool_calls_raw = choice.message.tool_calls or []
        tool_calls = [
            {"name": tc.function.name, "arguments": tc.function.arguments}
            for tc in tool_calls_raw
        ]

        usage = response.usage
        tokens: dict = {}
        if usage:
            tokens = {
                "prompt": usage.prompt_tokens,
                "completion": usage.completion_tokens,
                "total": usage.total_tokens,
            }

        model_name = config.get("model", "gpt-4o")
        cost = estimate_cost(str(model_name), tokens)

        trace["response"] = {
            "content": actual_output[:500],
            "tool_calls": tool_calls,
            "finish_reason": choice.finish_reason,
            "tokens": tokens,
            "latency_ms": latency_ms,
            "cost": cost,
        }

        assertions_result = await evaluate_assertions_async(
            task.get("assertions", []),
            actual_output,
            tool_calls,
            client=client,
        )
        passed = (
            all(a["passed"] for a in assertions_result) if assertions_result else None
        )
        score = (
            sum(a["score"] for a in assertions_result) / len(assertions_result)
            if assertions_result
            else None
        )

        return EvalResult(
            task_index=task_index,
            input=task["input"],
            expected_output=task.get("expected_output"),
            actual_output=actual_output,
            score=score,
            passed=passed,
            latency_ms=latency_ms,
            tokens_used=tokens,
            cost=cost,
            tool_calls=tool_calls,
            assertions=assertions_result,
            trace=trace,
        )
    except Exception as e:
        latency_ms = int((time.monotonic() - start) * 1000)
        trace["error"] = str(e)
        trace["latency_ms"] = latency_ms
        return EvalResult(
            task_index=task_index,
            input=task["input"],
            expected_output=task.get("expected_output"),
            error=str(e),
            passed=False,
            score=0.0,
            latency_ms=latency_ms,
            tokens_used={},
            tool_calls=[],
            assertions=[],
            trace=trace,
        )
