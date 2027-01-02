import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, type Run, type Result } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import styles from "./RunDetail.module.css";

export function RunDetail() {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const [run, setRun] = useState<Run | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTask, setExpandedTask] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(() => {
    if (!runId) return;
    Promise.all([api.runs.get(runId), api.results.list(runId)])
      .then(([r, res]) => {
        setRun(r);
        setResults(res);
      })
      .finally(() => setLoading(false));
  }, [runId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const isActive = run?.status === "pending" || run?.status === "running";
    if (isActive) {
      intervalRef.current = setInterval(fetchData, 2000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [run?.status, fetchData]);

  const handleRerun = async () => {
    if (!run) return;
    const config = run.model_config_snapshot as Record<string, unknown>;
    const newRun = await api.runs.create(run.spec_id, {
      model: config.model as string,
      provider: config.provider as string,
      temperature: config.temperature as number,
      system_prompt: config.system_prompt as string | undefined,
    });
    navigate(`/runs/${newRun.id}`);
  };

  const handleDelete = async () => {
    if (!run) return;
    await api.runs.delete(run.id);
    navigate("/runs");
  };

  if (loading) return <p>Loading...</p>;
  if (!run) return <p>Run not found.</p>;

  const passRate =
    run.summary.total && run.summary.total > 0
      ? Math.round(((run.summary.passed ?? 0) / run.summary.total) * 100)
      : 0;

  return (
    <div>
      <div className={styles.breadcrumb}>
        <Link to="/runs">Runs</Link>
        <span>/</span>
        <span>{run.id.slice(0, 8)}</span>
      </div>

      <div className={styles.header}>
        <div>
          <h1>
            Run <code>{run.id.slice(0, 8)}</code>
          </h1>
          <StatusBadge status={run.status} />
        </div>
        <div className={styles.headerActions}>
          <button className="btn btn-primary" onClick={handleRerun}>
            Rerun
          </button>
          <a
            href={api.reports.exportUrl(run.id)}
            className="btn btn-outline"
            download
          >
            Export Report
          </a>
          <button className="btn btn-danger" onClick={handleDelete}>
            Delete
          </button>
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{run.summary.total ?? 0}</span>
          <span className={styles.summaryLabel}>Total Tasks</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={`${styles.summaryValue} ${styles.passed}`}>
            {run.summary.passed ?? 0}
          </span>
          <span className={styles.summaryLabel}>Passed</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={`${styles.summaryValue} ${styles.failed}`}>
            {run.summary.failed ?? 0}
          </span>
          <span className={styles.summaryLabel}>Failed</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{passRate}%</span>
          <span className={styles.summaryLabel}>Pass Rate</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>
            {run.summary.total_latency_ms
              ? `${(run.summary.total_latency_ms / 1000).toFixed(1)}s`
              : "-"}
          </span>
          <span className={styles.summaryLabel}>Total Time</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>
            {run.summary.total_cost != null && run.summary.total_cost > 0
              ? `$${run.summary.total_cost.toFixed(4)}`
              : "-"}
          </span>
          <span className={styles.summaryLabel}>Est. Cost</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>
            {(run.model_config_snapshot as Record<string, unknown>).model as string}
          </span>
          <span className={styles.summaryLabel}>Model</span>
        </div>
      </div>

      {!!(run.model_config_snapshot as Record<string, unknown>).system_prompt && (
        <div className={styles.promptSection}>
          <h3>System Prompt</h3>
          <pre className={styles.promptPre}>
            {(run.model_config_snapshot as Record<string, unknown>).system_prompt as string}
          </pre>
        </div>
      )}

      <h2>Task Results</h2>

      <div className={styles.taskList}>
        {results.map((result) => (
          <div
            key={result.id}
            className={`${styles.taskCard} ${result.passed ? styles.taskPassed : styles.taskFailed}`}
          >
            <div
              className={styles.taskHeader}
              onClick={() =>
                setExpandedTask(
                  expandedTask === result.task_index ? null : result.task_index
                )
              }
            >
              <div className={styles.taskInfo}>
                <span className={styles.taskIndex}>
                  Task {result.task_index + 1}
                </span>
                <span
                  className={
                    result.passed ? styles.passLabel : styles.failLabel
                  }
                >
                  {result.passed ? "PASS" : "FAIL"}
                </span>
                {result.score != null && (
                  <span className={styles.scoreLabel}>
                    Score: {result.score.toFixed(2)}
                  </span>
                )}
              </div>
              <div className={styles.taskMeta}>
                {result.latency_ms != null && (
                  <span>{result.latency_ms}ms</span>
                )}
                {result.tokens_used.total != null && (
                  <span>{result.tokens_used.total} tokens</span>
                )}
                <span className={styles.expandIcon}>
                  {expandedTask === result.task_index ? "−" : "+"}
                </span>
              </div>
            </div>

            {expandedTask === result.task_index && (
              <div className={styles.taskBody}>
                <div className={styles.section}>
                  <h4>Input</h4>
                  <pre className={styles.pre}>{result.input}</pre>
                </div>

                {result.expected_output && (
                  <div className={styles.section}>
                    <h4>Expected Output</h4>
                    <pre className={styles.pre}>{result.expected_output}</pre>
                  </div>
                )}

                {result.actual_output && (
                  <div className={styles.section}>
                    <h4>Actual Output</h4>
                    <pre className={styles.pre}>{result.actual_output}</pre>
                  </div>
                )}

                {result.error && (
                  <div className={styles.section}>
                    <h4>Error</h4>
                    <div className={styles.errorBox}>{result.error}</div>
                  </div>
                )}

                {result.assertions.length > 0 && (
                  <div className={styles.section}>
                    <h4>Assertions</h4>
                    <div className={styles.assertionList}>
                      {result.assertions.map((a, i) => (
                        <div
                          key={i}
                          className={`${styles.assertionRow} ${a.passed ? styles.assertionPassed : styles.assertionFailed}`}
                        >
                          <span className={styles.assertionType}>
                            {a.type}
                          </span>
                          <span className={styles.assertionExpected}>
                            {typeof a.expected === "string"
                              ? a.expected
                              : JSON.stringify(a.expected)}
                          </span>
                          <span
                            className={
                              a.passed ? styles.passLabel : styles.failLabel
                            }
                          >
                            {a.passed ? "PASS" : "FAIL"}
                          </span>
                          {a.reason && (
                            <span className={styles.assertionReason}>
                              {a.reason}
                            </span>
                          )}
                          {a.automated && (
                            <span className={styles.automatedTag}>
                              automated
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.tool_calls.length > 0 && (
                  <div className={styles.section}>
                    <h4>Tool Calls</h4>
                    <div className={styles.toolCallList}>
                      {result.tool_calls.map((tc, i) => (
                        <div key={i} className={styles.toolCall}>
                          <span className={styles.toolName}>{tc.name}</span>
                          <pre className={styles.pre}>{tc.arguments}</pre>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.trace &&
                  Object.keys(result.trace).length > 0 && (
                    <details className={styles.traceSection}>
                      <summary className={styles.traceSummary}>
                        Execution Trace
                      </summary>
                      <pre className={styles.pre}>
                        {JSON.stringify(result.trace, null, 2)}
                      </pre>
                    </details>
                  )}

                {result.tokens_used &&
                  Object.keys(result.tokens_used).length > 0 && (
                    <div className={styles.tokenBar}>
                      <span>
                        Prompt: {result.tokens_used.prompt ?? "-"}
                      </span>
                      <span>
                        Completion: {result.tokens_used.completion ?? "-"}
                      </span>
                      <span>Total: {result.tokens_used.total ?? "-"}</span>
                    </div>
                  )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
