import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Run, type Spec } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import styles from "./Dashboard.module.css";

const ONBOARDING_STEPS = [
  {
    done: false,
    label: "Create an eval spec",
    description: "Define test scenarios and assertions for your agent",
    link: "/specs",
    linkLabel: "Create spec",
  },
  {
    done: false,
    label: "Run an evaluation",
    description: "Execute your scenarios against an agent endpoint",
    link: "/specs",
    linkLabel: "Go to specs",
  },
  {
    done: false,
    label: "Review results",
    description: "Inspect per-task results, traces and tool calls",
    link: "/runs",
    linkLabel: "View runs",
  },
];

export function Dashboard() {
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(() => {
    Promise.all([api.specs.list(), api.runs.list()])
      .then(([s, r]) => {
        setSpecs(s);
        setRuns(r);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const hasActive = runs.some(
      (r) => r.status === "pending" || r.status === "running"
    );
    if (hasActive) {
      intervalRef.current = setInterval(fetchData, 2000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [runs, fetchData]);

  if (loading) return <p>Loading...</p>;

  const recentRuns = runs.slice(0, 10);
  const totalPassed = runs.reduce((sum, r) => sum + (r.summary.passed ?? 0), 0);
  const totalFailed = runs.reduce((sum, r) => sum + (r.summary.failed ?? 0), 0);
  const totalTasks = totalPassed + totalFailed;
  const passRate = totalTasks > 0 ? Math.round((totalPassed / totalTasks) * 100) : 0;

  const steps = ONBOARDING_STEPS.map((step, i) => ({
    ...step,
    done: i === 0 ? specs.length > 0 : i === 1 ? runs.length > 0 : runs.some((r) => r.status === "completed"),
  }));

  const hasData = specs.length > 0 || runs.length > 0;

  return (
    <div>
      <h1>Dashboard</h1>

      {!hasData && (
        <div className={styles.onboarding}>
          <h2>Get started</h2>
          <div className={styles.stepsList}>
            {steps.map((step, i) => (
              <div
                key={i}
                className={`${styles.stepItem} ${step.done ? styles.stepDone : ""}`}
              >
                <span className={styles.stepIndicator}>
                  {step.done ? "✓" : i + 1}
                </span>
                <div className={styles.stepContent}>
                  <strong>{step.label}</strong>
                  <span>{step.description}</span>
                </div>
                {!step.done && (
                  <Link to={step.link} className={styles.stepLink}>
                    {step.linkLabel}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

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
          <span className={`${styles.statValue} ${styles.passed}`}>
            {totalPassed}
          </span>
          <span className={styles.statLabel}>Tasks Passed</span>
        </div>
        <div className={styles.stat}>
          <span className={`${styles.statValue} ${styles.failed}`}>
            {totalFailed}
          </span>
          <span className={styles.statLabel}>Tasks Failed</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{passRate}%</span>
          <span className={styles.statLabel}>Pass Rate</span>
        </div>
      </div>

      {recentRuns.length > 0 && (
        <>
          <h2>Recent Runs</h2>
          <div className={styles.runsList}>
            {recentRuns.map((run) => (
              <Link
                key={run.id}
                to={`/runs/${run.id}`}
                className={styles.runRow}
              >
                <div className={styles.runInfo}>
                  <code>{run.id.slice(0, 8)}</code>
                  <StatusBadge status={run.status} />
                  <span className={styles.runModel}>
                    {(run.model_config_snapshot as Record<string, unknown>)
                      .model as string}
                  </span>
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
                    </span>
                  )}
                  <span>
                    {new Date(run.created_at).toLocaleString()}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
