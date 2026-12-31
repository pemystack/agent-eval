import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Run } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import styles from "./Runs.module.css";

export function Runs() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRuns = useCallback(() => {
    api.runs.list().then(setRuns).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  useEffect(() => {
    const hasRunning = runs.some(
      (r) => r.status === "pending" || r.status === "running"
    );
    if (hasRunning) {
      intervalRef.current = setInterval(fetchRuns, 2000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [runs, fetchRuns]);

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <h1>Eval Runs</h1>

      {runs.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No runs yet</p>
          <p className={styles.emptyDesc}>
            Run an eval spec to see results here. Each run executes your test
            scenarios against an agent and records the results.
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {runs.map((run) => (
            <Link
              key={run.id}
              to={`/runs/${run.id}`}
              className={styles.run}
            >
              <div className={styles.runHeader}>
                <div className={styles.runInfo}>
                  <code>{run.id.slice(0, 8)}</code>
                  <StatusBadge status={run.status} />
                  {run.model_config_snapshot && (
                    <span className={styles.model}>
                      {(run.model_config_snapshot as Record<string, unknown>).model as string}
                    </span>
                  )}
                </div>
                <div className={styles.runMeta}>
                  {run.summary.total != null && (
                    <span>
                      <span className={styles.passed}>
                        {run.summary.passed}
                      </span>
                      {" / "}
                      <span className={styles.failed}>
                        {run.summary.failed}
                      </span>
                      {" of "}
                      {run.summary.total}
                    </span>
                  )}
                  {run.summary.total_latency_ms != null && (
                    <span>
                      {(run.summary.total_latency_ms / 1000).toFixed(1)}s
                    </span>
                  )}
                  <span>{new Date(run.created_at).toLocaleString()}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
