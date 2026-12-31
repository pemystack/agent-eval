import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Run, type Spec } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import styles from "./Dashboard.module.css";

export function Dashboard() {
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.specs.list(), api.runs.list()])
      .then(([s, r]) => {
        setSpecs(s);
        setRuns(r);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading...</p>;

  const recentRuns = runs.slice(0, 5);
  const totalPassed = runs.reduce((sum, r) => sum + (r.summary.passed ?? 0), 0);
  const totalFailed = runs.reduce((sum, r) => sum + (r.summary.failed ?? 0), 0);

  return (
    <div>
      <h1>Dashboard</h1>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{specs.length}</span>
          <span className={styles.statLabel}>Eval Specs</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{runs.length}</span>
          <span className={styles.statLabel}>Total Runs</span>
        </div>
        <div className={styles.stat}>
          <span className={`${styles.statValue} ${styles.passed}`}>{totalPassed}</span>
          <span className={styles.statLabel}>Tasks Passed</span>
        </div>
        <div className={styles.stat}>
          <span className={`${styles.statValue} ${styles.failed}`}>{totalFailed}</span>
          <span className={styles.statLabel}>Tasks Failed</span>
        </div>
      </div>

      <h2>Recent Runs</h2>
      {recentRuns.length === 0 ? (
        <p className={styles.empty}>
          No runs yet. <Link to="/specs">Create a spec</Link> to get started.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Run</th>
              <th>Status</th>
              <th>Passed</th>
              <th>Failed</th>
              <th>Latency</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {recentRuns.map((run) => (
              <tr key={run.id}>
                <td><code>{run.id.slice(0, 8)}</code></td>
                <td><StatusBadge status={run.status} /></td>
                <td>{run.summary.passed ?? "—"}</td>
                <td>{run.summary.failed ?? "—"}</td>
                <td>{run.summary.total_latency_ms ? `${run.summary.total_latency_ms}ms` : "—"}</td>
                <td>{new Date(run.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
