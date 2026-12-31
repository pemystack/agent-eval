import json


def evaluate_assertions(
    assertions: list[dict],
    actual_output: str,
    tool_calls: list[dict],
) -> list[dict]:
    results = []
    for assertion in assertions:
        result = _evaluate_single(assertion, actual_output, tool_calls)
        results.append(result)
    return results


def _evaluate_single(
    assertion: dict,
    actual_output: str,
    tool_calls: list[dict],
) -> dict:
    assertion_type = assertion.get("type", "")
    expected = assertion.get("expected", "")
    weight = assertion.get("weight", 1.0)

    match assertion_type:
        case "contains":
            passed = str(expected).lower() in actual_output.lower()
        case "equals":
            passed = actual_output.strip() == str(expected).strip()
        case "tool_called":
            called_names = [tc["name"] for tc in tool_calls]
            passed = str(expected) in called_names
        case "tool_not_called":
            called_names = [tc["name"] for tc in tool_calls]
            passed = str(expected) not in called_names
        case "json_match":
            passed = _json_match(actual_output, expected)
        case "not_contains":
            passed = str(expected).lower() not in actual_output.lower()
        case _:
            return {
                "type": assertion_type,
                "expected": expected,
                "passed": False,
                "score": 0.0,
                "reason": f"Unknown assertion type: {assertion_type}",
            }

    return {
        "type": assertion_type,
        "expected": expected,
        "passed": passed,
        "score": weight if passed else 0.0,
    }


def _json_match(actual: str, expected: dict | list | str) -> bool:
    try:
        actual_parsed = json.loads(actual)
    except (json.JSONDecodeError, TypeError):
        return False

    if isinstance(expected, dict):
        if not isinstance(actual_parsed, dict):
            return False
        return all(actual_parsed.get(k) == v for k, v in expected.items())

    return bool(actual_parsed == expected)
