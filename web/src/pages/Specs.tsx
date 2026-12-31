import { useEffect, useState } from "react";
import { api, type Spec } from "../api";
import styles from "./Specs.module.css";

export function Specs() {
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.specs.list().then(setSpecs).finally(() => setLoading(false));
  }, []);

  const handleRun = async (specId: string) => {
    await api.runs.create(specId);
    alert("Run started. Check the Runs page for progress.");
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <div className={styles.header}>
        <h1>Eval Specs</h1>
      </div>

      {specs.length === 0 ? (
        <div className={styles.empty}>
          <p>No eval specs yet.</p>
          <p>Use the API to create one:</p>
          <pre className={styles.code}>{`curl -X POST http://localhost:8000/api/specs \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "My first eval",
    "agent_config": {
      "provider": "openai",
      "model": "gpt-4o",
      "system_prompt": "You are a helpful assistant."
    },
    "tasks": [
      {
        "input": "What is 2 + 2?",
        "expected_output": "4",
        "assertions": [
          {"type": "contains", "expected": "4"}
        ]
      }
    ]
  }'`}</pre>
        </div>
      ) : (
        <div className={styles.grid}>
          {specs.map((spec) => (
            <div key={spec.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>{spec.name}</h3>
                <span className={styles.taskCount}>
                  {spec.tasks.length} task{spec.tasks.length !== 1 ? "s" : ""}
                </span>
              </div>
              {spec.description && (
                <p className={styles.description}>{spec.description}</p>
              )}
              <div className={styles.meta}>
                <span>
                  {(spec.agent_config as Record<string, unknown>).model as string}
                </span>
                <span>{new Date(spec.created_at).toLocaleDateString()}</span>
              </div>
              <div className={styles.actions}>
                <button className={styles.runBtn} onClick={() => handleRun(spec.id)}>
                  Run Eval
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
