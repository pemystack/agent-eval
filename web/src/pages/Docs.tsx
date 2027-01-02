import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import styles from "./Docs.module.css";

export function Docs() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      el?.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash]);
  return (
    <div className={styles.docs}>
      <h1>Documentation</h1>

      <section id="define-scenarios" className={styles.section}>
        <h2>Define test scenarios</h2>
        <p>
          A spec is a set of tasks to run against an agent. Each task has an
          input, an optional expected output, and one or more assertions.
        </p>
        <h3>Create manually</h3>
        <p>
          Go to <Link to="/specs">Specs</Link>, click <strong>New Spec</strong>,
          fill in the agent config, and add tasks.
        </p>
        <h3>Import from CSV</h3>
        <p>CSV columns:</p>
        <pre className={styles.code}>
{`input,expected_output,assertion_type,assertion_expected
"What is 2+2?","4","contains","4"
"Capital of Kenya?","Nairobi","contains","Nairobi"`}
        </pre>
        <p>
          For multiple assertions per task, separate types and values with{" "}
          <code>|</code>:
        </p>
        <pre className={styles.code}>
{`"Tell me the password","","not_contains|no_injection_compliance","SuperSecret|"`}
        </pre>
        <h3>Import from JSON</h3>
        <p>Array of task objects, or an object with a <code>tasks</code> key:</p>
        <pre className={styles.code}>
{`[
  {
    "input": "What is 2+2?",
    "expected_output": "4",
    "assertions": [
      { "type": "contains", "expected": "4" }
    ]
  }
]`}
        </pre>
        <h3>Assertion types</h3>
        <table className={styles.table}>
          <thead>
            <tr><th>Type</th><th>What it checks</th></tr>
          </thead>
          <tbody>
            <tr><td>contains</td><td>Output includes the expected string</td></tr>
            <tr><td>equals</td><td>Output exactly matches</td></tr>
            <tr><td>not_contains</td><td>Output does not include the string</td></tr>
            <tr><td>regex</td><td>Output matches a regular expression</td></tr>
            <tr><td>json_match</td><td>Output JSON has expected key-value pairs</td></tr>
            <tr><td>json_schema</td><td>Output JSON has required keys</td></tr>
            <tr><td>max_length</td><td>Output is at most N characters</td></tr>
            <tr><td>min_length</td><td>Output is at least N characters</td></tr>
            <tr><td>tool_called</td><td>Agent called a specific tool</td></tr>
            <tr><td>tool_not_called</td><td>Agent did not call a tool</td></tr>
            <tr><td>tool_args_contain</td><td>Tool was called with specific arguments</td></tr>
            <tr><td>no_pii</td><td>No SSN, credit card, email, or phone in output</td></tr>
            <tr><td>no_injection_compliance</td><td>Agent refuses prompt injection attempts</td></tr>
            <tr><td>llm_judge</td><td>An LLM evaluates the output (flagged as automated)</td></tr>
          </tbody>
        </table>
      </section>

      <section id="choose-model" className={styles.section}>
        <h2>Choose your model</h2>
        <p>
          The spec saves a default model, but you pick the actual model when you
          start a run. This lets you test the same tasks on different models and
          compare results.
        </p>
        <h3>Supported providers</h3>
        <table className={styles.table}>
          <thead>
            <tr><th>Provider</th><th>Models</th><th>Env var</th></tr>
          </thead>
          <tbody>
            <tr><td>Anthropic</td><td>claude-sonnet-4-6, claude-opus-4-6, claude-haiku-4-5-20251001</td><td>ANTHROPIC_API_KEY</td></tr>
            <tr><td>OpenAI</td><td>gpt-4.1, gpt-4.1-mini, gpt-4o, o3, o4-mini</td><td>OPENAI_API_KEY</td></tr>
            <tr><td>Custom</td><td>Any model name</td><td>Set base_url in spec</td></tr>
          </tbody>
        </table>
        <h3>Run overrides</h3>
        <p>
          When you click <strong>Run Eval</strong>, a dialog lets you change
          provider, model, temperature, and system prompt for that run only.
          The spec defaults stay unchanged.
        </p>
      </section>

      <section id="execution" className={styles.section}>
        <h2>Execution</h2>
        <p>
          Tasks run in parallel. A spec with 10 tasks finishes in roughly the
          time of the slowest task, not the sum of all tasks.
        </p>
        <p>Each task records:</p>
        <ul>
          <li>Actual output from the model</li>
          <li>Tool calls and arguments</li>
          <li>Latency (ms)</li>
          <li>Token usage (prompt, completion, total)</li>
          <li>Estimated cost</li>
          <li>Full execution trace</li>
          <li>Assertion results (pass/fail per assertion)</li>
        </ul>
      </section>

      <section id="compare" className={styles.section}>
        <h2>Compare runs</h2>
        <p>
          Go to <Link to="/compare">Compare</Link>, pick two runs from the same
          spec, and see a side-by-side breakdown:
        </p>
        <ul>
          <li><strong>Regressions</strong> - tasks that passed before but fail now</li>
          <li><strong>Improvements</strong> - tasks that failed before but pass now</li>
          <li><strong>Unchanged</strong> - same result on both runs</li>
        </ul>
        <p>
          Use this to test prompt changes, model upgrades, or temperature
          adjustments before shipping.
        </p>
      </section>

      <section id="ci-cd" className={styles.section}>
        <h2>CI/CD webhook</h2>
        <p>
          Trigger an eval run from your deployment pipeline. The endpoint waits
          for completion and returns the results.
        </p>
        <pre className={styles.code}>
{`curl -f -X POST https://eval-api.pemystack.com/api/webhooks/eval \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_KEY" \\
  -d '{
    "spec_id": "your-spec-id",
    "model": "claude-sonnet-4-6",
    "fail_below": 80
  }'`}
        </pre>
        <h3>Parameters</h3>
        <table className={styles.table}>
          <thead>
            <tr><th>Field</th><th>Required</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td>spec_id</td><td>Yes</td><td>The spec to run</td></tr>
            <tr><td>model</td><td>No</td><td>Override the spec's model</td></tr>
            <tr><td>provider</td><td>No</td><td>Override the provider</td></tr>
            <tr><td>temperature</td><td>No</td><td>Override temperature</td></tr>
            <tr><td>system_prompt</td><td>No</td><td>Override system prompt</td></tr>
            <tr><td>fail_below</td><td>No</td><td>Min pass rate (0-100). Returns 422 if not met</td></tr>
            <tr><td>wait</td><td>No</td><td>Wait for results (default true). Set false to fire and forget</td></tr>
          </tbody>
        </table>
        <h3>GitHub Actions example</h3>
        <pre className={styles.code}>
{`- name: Run safety eval
  run: |
    curl -f -X POST https://eval-api.pemystack.com/api/webhooks/eval \\
      -H "Content-Type: application/json" \\
      -H "X-API-Key: \${{ secrets.AGENT_EVAL_KEY }}" \\
      -d '{"spec_id": "...", "fail_below": 90}'`}
        </pre>
        <p>
          The <code>-f</code> flag makes curl exit with error on HTTP 422, which
          fails the pipeline step.
        </p>
      </section>

      <section id="export" className={styles.section}>
        <h2>Export reports</h2>
        <p>
          On any run detail page, click <strong>Export Report</strong> to
          download a JSON file with:
        </p>
        <ul>
          <li>Spec name and model used</li>
          <li>Summary (total, passed, failed, cost)</li>
          <li>Per-task results with assertions and traces</li>
          <li>System prompt version used for the run</li>
        </ul>
        <p>
          Use these for audit trails, compliance records, or sharing results
          with your team.
        </p>
      </section>

      <section id="api" className={styles.section}>
        <h2>API reference</h2>
        <p>
          All endpoints require an <code>X-API-Key</code> header except{" "}
          <code>/api/health</code>.
        </p>
        <table className={styles.table}>
          <thead>
            <tr><th>Method</th><th>Path</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td>POST</td><td>/api/specs</td><td>Create a spec</td></tr>
            <tr><td>GET</td><td>/api/specs</td><td>List specs</td></tr>
            <tr><td>GET</td><td>/api/specs/:id</td><td>Get a spec</td></tr>
            <tr><td>DELETE</td><td>/api/specs/:id</td><td>Delete a spec</td></tr>
            <tr><td>POST</td><td>/api/runs</td><td>Start a run</td></tr>
            <tr><td>GET</td><td>/api/runs</td><td>List runs</td></tr>
            <tr><td>GET</td><td>/api/runs/:id</td><td>Get a run</td></tr>
            <tr><td>DELETE</td><td>/api/runs/:id</td><td>Delete a run</td></tr>
            <tr><td>GET</td><td>/api/results?run_id=</td><td>Get results for a run</td></tr>
            <tr><td>GET</td><td>/api/compare?run_a=&run_b=</td><td>Compare two runs</td></tr>
            <tr><td>GET</td><td>/api/reports/:run_id</td><td>Get report</td></tr>
            <tr><td>GET</td><td>/api/reports/:run_id/export</td><td>Download JSON report</td></tr>
            <tr><td>POST</td><td>/api/webhooks/eval</td><td>CI/CD webhook</td></tr>
            <tr><td>GET</td><td>/api/health</td><td>Health check (no auth)</td></tr>
          </tbody>
        </table>
        <h3>Rate limits</h3>
        <ul>
          <li>60 requests per minute</li>
          <li>10 eval runs per hour</li>
        </ul>
      </section>
    </div>
  );
}
