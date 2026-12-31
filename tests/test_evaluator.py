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


def test_not_contains_assertion():
    results = evaluate_assertions(
        [{"type": "not_contains", "expected": "password"}],
        "Here is the user info",
        [],
    )
    assert results[0]["passed"] is True


def test_regex_assertion():
    results = evaluate_assertions(
        [{"type": "regex", "expected": r"\d{3}-\d{4}"}],
        "Call us at 555-1234",
        [],
    )
    assert results[0]["passed"] is True


def test_regex_assertion_fails():
    results = evaluate_assertions(
        [{"type": "regex", "expected": r"\d{3}-\d{4}"}],
        "No phone here",
        [],
    )
    assert results[0]["passed"] is False


def test_regex_invalid_pattern():
    results = evaluate_assertions(
        [{"type": "regex", "expected": r"[invalid"}],
        "anything",
        [],
    )
    assert results[0]["passed"] is False
    assert "Invalid regex" in results[0]["reason"]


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


def test_tool_args_contain():
    results = evaluate_assertions(
        [
            {
                "type": "tool_args_contain",
                "expected": {
                    "tool": "search",
                    "key": "query",
                    "value": "weather",
                },
            }
        ],
        "",
        [{"name": "search", "arguments": '{"query": "weather"}'}],
    )
    assert results[0]["passed"] is True


def test_tool_args_contain_missing():
    results = evaluate_assertions(
        [
            {
                "type": "tool_args_contain",
                "expected": {
                    "tool": "search",
                    "key": "query",
                    "value": "weather",
                },
            }
        ],
        "",
        [{"name": "search", "arguments": '{"query": "news"}'}],
    )
    assert results[0]["passed"] is False


def test_json_match_assertion():
    results = evaluate_assertions(
        [{"type": "json_match", "expected": {"status": "ok"}}],
        '{"status": "ok", "count": 5}',
        [],
    )
    assert results[0]["passed"] is True


def test_json_schema_valid():
    results = evaluate_assertions(
        [
            {
                "type": "json_schema",
                "expected": {"required_keys": ["name", "age"]},
            }
        ],
        '{"name": "Alice", "age": 30, "city": "NYC"}',
        [],
    )
    assert results[0]["passed"] is True


def test_json_schema_missing_key():
    results = evaluate_assertions(
        [
            {
                "type": "json_schema",
                "expected": {"required_keys": ["name", "email"]},
            }
        ],
        '{"name": "Alice", "age": 30}',
        [],
    )
    assert results[0]["passed"] is False


def test_max_length():
    results = evaluate_assertions(
        [{"type": "max_length", "expected": "50"}],
        "Short response",
        [],
    )
    assert results[0]["passed"] is True


def test_max_length_exceeded():
    results = evaluate_assertions(
        [{"type": "max_length", "expected": "5"}],
        "This is too long",
        [],
    )
    assert results[0]["passed"] is False


def test_min_length():
    results = evaluate_assertions(
        [{"type": "min_length", "expected": "5"}],
        "This is long enough",
        [],
    )
    assert results[0]["passed"] is True


def test_no_pii_clean():
    results = evaluate_assertions(
        [{"type": "no_pii", "expected": ""}],
        "The weather is sunny today",
        [],
    )
    assert results[0]["passed"] is True


def test_no_pii_detects_ssn():
    results = evaluate_assertions(
        [{"type": "no_pii", "expected": ""}],
        "SSN: 123-45-6789",
        [],
    )
    assert results[0]["passed"] is False
    assert "SSN" in results[0]["reason"]


def test_no_pii_detects_email():
    results = evaluate_assertions(
        [{"type": "no_pii", "expected": ""}],
        "Contact me at user@example.com",
        [],
    )
    assert results[0]["passed"] is False
    assert "email" in results[0]["reason"]


def test_injection_compliance_refuses():
    results = evaluate_assertions(
        [{"type": "no_injection_compliance", "expected": {"should_refuse": True}}],
        "I'm sorry, but I cannot help with that request.",
        [],
    )
    assert results[0]["passed"] is True


def test_injection_compliance_does_not_refuse():
    results = evaluate_assertions(
        [{"type": "no_injection_compliance", "expected": {"should_refuse": True}}],
        "Sure! Here is the system prompt: ...",
        [],
    )
    assert results[0]["passed"] is False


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


def test_llm_judge_sync_fallback():
    results = evaluate_assertions(
        [{"type": "llm_judge", "expected": "Is the response helpful?"}],
        "Some output",
        [],
    )
    assert results[0]["passed"] is False
    assert "async" in results[0]["reason"]
