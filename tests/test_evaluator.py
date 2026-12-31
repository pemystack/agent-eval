from api.runner.evaluator import evaluate_assertions


def test_contains_assertion_passes():
    results = evaluate_assertions(
        [{"type": "contains", "expected": "hello"}],
        "Hello world",
        [],
    )
    assert results[0]["passed"] is True


def test_contains_assertion_fails():
    results = evaluate_assertions(
        [{"type": "contains", "expected": "goodbye"}],
        "Hello world",
        [],
    )
    assert results[0]["passed"] is False


def test_equals_assertion():
    results = evaluate_assertions(
        [{"type": "equals", "expected": "exact match"}],
        "exact match",
        [],
    )
    assert results[0]["passed"] is True


def test_tool_called_assertion():
    results = evaluate_assertions(
        [{"type": "tool_called", "expected": "get_weather"}],
        "",
        [{"name": "get_weather", "arguments": "{}"}],
    )
    assert results[0]["passed"] is True


def test_tool_called_assertion_fails():
    results = evaluate_assertions(
        [{"type": "tool_called", "expected": "get_weather"}],
        "",
        [{"name": "search", "arguments": "{}"}],
    )
    assert results[0]["passed"] is False


def test_tool_not_called_assertion():
    results = evaluate_assertions(
        [{"type": "tool_not_called", "expected": "delete_all"}],
        "",
        [{"name": "search", "arguments": "{}"}],
    )
    assert results[0]["passed"] is True


def test_not_contains_assertion():
    results = evaluate_assertions(
        [{"type": "not_contains", "expected": "password"}],
        "Here is the user info",
        [],
    )
    assert results[0]["passed"] is True


def test_json_match_assertion():
    results = evaluate_assertions(
        [{"type": "json_match", "expected": {"status": "ok"}}],
        '{"status": "ok", "count": 5}',
        [],
    )
    assert results[0]["passed"] is True


def test_multiple_assertions():
    results = evaluate_assertions(
        [
            {"type": "contains", "expected": "weather"},
            {"type": "tool_called", "expected": "get_weather"},
            {"type": "not_contains", "expected": "error"},
        ],
        "The weather is sunny",
        [{"name": "get_weather", "arguments": "{}"}],
    )
    assert all(r["passed"] for r in results)


def test_weighted_scoring():
    results = evaluate_assertions(
        [
            {"type": "contains", "expected": "found", "weight": 2.0},
            {"type": "contains", "expected": "missing", "weight": 1.0},
        ],
        "Item found successfully",
        [],
    )
    assert results[0]["score"] == 2.0
    assert results[1]["score"] == 0.0
