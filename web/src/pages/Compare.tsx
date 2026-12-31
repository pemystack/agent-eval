import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type Run, type CompareResult } from "../api";
import styles from "./Compare.module.css";

export function Compare() {
  const [searchParams] = useSearchParams();
  const [runs, setRuns] = useState<Run[]>([]);
  const [runA, setRunA] = useState(searchParams.get("a") ?? "");
  const [runB, setRunB] = useState(searchParams.get("b") ?? "");
  const [comparison, setComparison] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.runs.list().then(setRuns);
  }, []);

  useEffect(() => {
    if (runA && runB) {
      setLoading(true);
      api.compare
        .get(runA, runB)
        .then(setComparison)
        .finally(() => setLoading(false));
    }
  }, [runA, runB]);

  return (
    <div>
      <h1>Compare Runs</h1>

      <div className={styles.selector}>
        <label className={styles.label}>
          Run A (baseline)
          <select
            className={styles.select}
            value={runA}
            onChange={(e) => setRunA(e.target.value)}
          >
            <option value="">Select a run</option>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id.slice(0, 8)} — {r.status} —{" "}
                {new Date(r.created_at).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <span className={styles.vs}>vs</span>
        <label className={styles.label}>
          Run B (candidate)
          <select
            className={styles.select}
            value={runB}
            onChange={(e) => setRunB(e.target.value)}
          >
            <option value="">Select a run</option>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id.slice(0, 8)} — {r.status} —{" "}
                {new Date(r.created_at).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <p>Loading comparison...</p>}

      {comparison && (
        <>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <span className={styles.summaryValue}>
                {comparison.summary.total_tasks}
              </span>
              <span className={styles.summaryLabel}>Tasks Compared</span>
            </div>
            <div className={styles.summaryCard}>
              <span className={`${styles.summaryValue} ${styles.danger}`}>
                {comparison.summary.regressions}
              </span>
              <span className={styles.summaryLabel}>Regressions</span>
            </div>
            <div className={styles.summaryCard}>
              <span className={`${styles.summaryValue} ${styles.success}`}>
                {comparison.summary.improvements}
              </span>
              <span className={styles.summaryLabel}>Improvements</span>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryValue}>
                {comparison.summary.unchanged}
              </span>
              <span className={styles.summaryLabel}>Unchanged</span>
            </div>
          </div>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Task</th>
                <th>Input</th>
                <th>A Result</th>
                <th>B Result</th>
                <th>A Latency</th>
                <th>B Latency</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {comparison.tasks.map((t) => (
                <tr
                  key={t.task_index}
                  className={
                    t.regression
                      ? styles.regressionRow
                      : t.improvement
                        ? styles.improvementRow
                        : ""
                  }
                >
                  <td>{t.task_index + 1}</td>
                  <td className={styles.inputCell}>{t.input.slice(0, 60)}</td>
                  <td>
                    <span
                      className={
                        t.a_passed ? styles.passTag : styles.failTag
                      }
                    >
                      {t.a_passed ? "PASS" : "FAIL"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        t.b_passed ? styles.passTag : styles.failTag
                      }
                    >
                      {t.b_passed ? "PASS" : "FAIL"}
                    </span>
                  </td>
                  <td>{t.a_latency_ms ? `${t.a_latency_ms}ms` : "—"}</td>
                  <td>{t.b_latency_ms ? `${t.b_latency_ms}ms` : "—"}</td>
                  <td>
                    {t.regression && (
                      <span className={styles.regressionTag}>Regression</span>
                    )}
                    {t.improvement && (
                      <span className={styles.improvementTag}>Improved</span>
                    )}
                    {!t.regression && !t.improvement && (
                      <span className={styles.unchangedTag}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {!runA && !runB && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>Compare evaluation runs</p>
          <p className={styles.emptyDesc}>
            Select two runs to compare results side by side. Identify
            regressions and improvements across model or prompt versions.
          </p>
        </div>
      )}
    </div>
  );
}
