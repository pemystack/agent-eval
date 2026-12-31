import { useEffect, useState } from "react";
import { api, type Run, type Result } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import styles from "./Runs.module.css";

export function Runs() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    api.runs.list().then(setRuns).finally(() => setLoading(false));
  }, []);

  const toggleExpand = async (runId: string) => {
    if (expandedRun === runId) {
      setExpandedRun(null);
      setResults([]);
      return;
    }
    setExpandedRun(runId);
    const r = await api.results.list(runId);
    setResults(r);
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <h1>Eval Runs</h1>

      {runs.length === 0 ? (
        <p className={styles.empty}>No runs yet. Run an eval spec to see results here.</p>
      ) : (
        <div className={styles.list}>
          {runs.map((run) => (
            <div key={run.id} className={styles.run}>
              <div className={styles.runHeader} onClick={() => toggleExpand(run.id)}>
                <div className={styles.runInfo}>
                  <code>{run.id.slice(0, 8)}</code>
                  <StatusBadge status={run.status} />
                </div>
                <div className={styles.runMeta}>
                  {run.summary.total != null && (
                    <span>
                      <span className={styles.passed}>{run.summary.passed}</span>
                      {" / "}
                      <span className={styles.failed}>{run.summary.failed}</span>
                      {" of "}
                      {run.summary.total}
                    </span>
                  )}
                  <span>{new Date(run.created_at).toLocaleString()}</span>
                </div>
              </div>

              {expandedRun === run.id && (
                <div className={styles.results}>
                  {results.length === 0 ? (
                    <p className={styles.empty}>No results yet.</p>
                  ) : (
                    results.map((result) => (
                      <div
                        key={result.id}
                        className={`${styles.result} ${result.passed ? styles.resultPassed : styles.resultFailed}`}
                      >
                        <div className={styles.resultHeader}>
                          <span>Task {result.task_index + 1}</span>
                          <span>{result.passed ? "PASS" : "FAIL"}</span>
                          {result.latency_ms && <span>{result.latency_ms}ms</span>}
                        </div>
                        <div className={styles.resultBody}>
                          <div>
                            <strong>Input:</strong>
                            <pre>{result.input}</pre>
                          </div>
                          {result.actual_output && (
                            <div>
                              <strong>Output:</strong>
                              <pre>{result.actual_output}</pre>
                            </div>
                          )}
                          {result.error && (
                            <div className={styles.error}>
                              <strong>Error:</strong> {result.error}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
