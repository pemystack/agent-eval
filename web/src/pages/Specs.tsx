import { useEffect, useState } from "react";
import { api, type Spec } from "../api";
import styles from "./Specs.module.css";

interface TaskForm {
  input: string;
  expected_output: string;
  assertions: Array<{ type: string; expected: string }>;
}

const EMPTY_TASK: TaskForm = {
  input: "",
  expected_output: "",
  assertions: [{ type: "contains", expected: "" }],
};

const ASSERTION_TYPES = [
  "contains",
  "equals",
  "not_contains",
  "regex",
  "tool_called",
  "tool_not_called",
  "tool_args_contain",
  "json_match",
  "json_schema",
  "max_length",
  "min_length",
  "no_pii",
  "no_injection_compliance",
  "llm_judge",
];

const PROVIDER_MODELS: Record<string, string[]> = {
  openai: ["gpt-4.1", "gpt-4.1-mini", "gpt-4.1-nano", "gpt-4o", "gpt-4o-mini", "o3", "o3-mini", "o4-mini"],
  anthropic: [
    "claude-sonnet-4-6",
    "claude-opus-4-6",
    "claude-haiku-4-5-20251001",
  ],
  custom: [],
};

export function Specs() {
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [runSpec, setRunSpec] = useState<Spec | null>(null);
  const [runProvider, setRunProvider] = useState("anthropic");
  const [runModel, setRunModel] = useState("claude-sonnet-4-6");
  const [runTemperature, setRunTemperature] = useState(0);
  const [runSystemPrompt, setRunSystemPrompt] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [provider, setProvider] = useState("openai");
  const [model, setModel] = useState("gpt-4o");
  const [baseUrl, setBaseUrl] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [temperature, setTemperature] = useState(0);
  const [tasks, setTasks] = useState<TaskForm[]>([{ ...EMPTY_TASK }]);

  useEffect(() => {
    api.specs.list().then(setSpecs).finally(() => setLoading(false));
  }, []);

  const resetForm = () => {
    setName("");
    setDescription("");
    setProvider("openai");
    setModel("gpt-4o");
    setBaseUrl("");
    setSystemPrompt("");
    setTemperature(0);
    setTasks([{ ...EMPTY_TASK, assertions: [{ type: "contains", expected: "" }] }]);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const spec = await api.specs.create({
        name,
        description,
        agent_config: {
          provider,
          model,
          base_url: baseUrl || undefined,
          system_prompt: systemPrompt || undefined,
          temperature,
        },
        tasks: tasks.map((t) => ({
          input: t.input,
          expected_output: t.expected_output || undefined,
          assertions: t.assertions.filter((a) => a.expected),
        })),
      });
      setSpecs((prev) => [spec, ...prev]);
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const openRunDialog = (spec: Spec) => {
    const config = spec.agent_config as Record<string, unknown>;
    setRunProvider((config.provider as string) || "openai");
    setRunModel((config.model as string) || "");
    setRunTemperature((config.temperature as number) ?? 0);
    setRunSystemPrompt((config.system_prompt as string) || "");
    setRunSpec(spec);
  };

  const handleRun = async () => {
    if (!runSpec) return;
    await api.runs.create(runSpec.id, {
      model: runModel,
      provider: runProvider,
      temperature: runTemperature,
      system_prompt: runSystemPrompt || undefined,
    });
    setRunSpec(null);
    window.location.href = "/runs";
  };

  const handleDelete = async (specId: string) => {
    await api.specs.delete(specId);
    setSpecs((prev) => prev.filter((s) => s.id !== specId));
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        let imported: TaskForm[];

        if (file.name.endsWith(".json")) {
          const data = JSON.parse(text);
          const items = Array.isArray(data) ? data : data.tasks ?? [];
          imported = items.map((t: Record<string, unknown>) => ({
            input: String(t.input ?? ""),
            expected_output: String(t.expected_output ?? ""),
            assertions: Array.isArray(t.assertions)
              ? t.assertions.map((a: Record<string, unknown>) => ({
                  type: String(a.type ?? "contains"),
                  expected: String(a.expected ?? ""),
                }))
              : [{ type: "contains", expected: "" }],
          }));
        } else {
          // CSV: columns are input, expected_output, assertion_type, assertion_expected
          const lines = text.split("\n").filter((l) => l.trim());
          const header = (lines[0] ?? "").toLowerCase();
          const hasHeader = header.includes("input");
          const rows = hasHeader ? lines.slice(1) : lines;
          imported = rows.map((row) => {
            const cols = row.match(/(".*?"|[^,]+)/g)?.map((c) =>
              c.replace(/^"|"$/g, "").trim()
            ) ?? [];
            const assertionTypes = (cols[2] ?? "").split("|").filter(Boolean);
            const assertionValues = (cols[3] ?? "").split("|");
            return {
              input: cols[0] ?? "",
              expected_output: cols[1] ?? "",
              assertions: assertionTypes.length > 0
                ? assertionTypes.map((t, i) => ({
                    type: t,
                    expected: assertionValues[i] ?? "",
                  }))
                : [{ type: "contains", expected: "" }],
            };
          });
        }

        if (imported.length > 0) {
          setTasks(imported);
        }
      } catch {
        alert("Failed to parse file. Use JSON or CSV format.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const addTask = () => {
    setTasks((prev) => [
      ...prev,
      { ...EMPTY_TASK, assertions: [{ type: "contains", expected: "" }] },
    ]);
  };

  const removeTask = (index: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  };

  const updateTask = (index: number, field: keyof TaskForm, value: string) => {
    setTasks((prev) =>
      prev.map((t, i) => (i === index ? { ...t, [field]: value } : t))
    );
  };

  const addAssertion = (taskIndex: number) => {
    setTasks((prev) =>
      prev.map((t, i) =>
        i === taskIndex
          ? { ...t, assertions: [...t.assertions, { type: "contains", expected: "" }] }
          : t
      )
    );
  };

  const updateAssertion = (
    taskIndex: number,
    assertionIndex: number,
    field: "type" | "expected",
    value: string
  ) => {
    setTasks((prev) =>
      prev.map((t, i) =>
        i === taskIndex
          ? {
              ...t,
              assertions: t.assertions.map((a, j) =>
                j === assertionIndex ? { ...a, [field]: value } : a
              ),
            }
          : t
      )
    );
  };

  const removeAssertion = (taskIndex: number, assertionIndex: number) => {
    setTasks((prev) =>
      prev.map((t, i) =>
        i === taskIndex
          ? { ...t, assertions: t.assertions.filter((_, j) => j !== assertionIndex) }
          : t
      )
    );
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <div className={styles.header}>
        <h1>Eval Specs</h1>
        <button
          className={styles.createBtn}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? "Cancel" : "New Spec"}
        </button>
      </div>

      {showForm && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formSection}>
            <h3>Spec Details</h3>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                Name
                <input
                  className={styles.input}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className={styles.label}>
                Description
                <input
                  className={styles.input}
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className={styles.formSection}>
            <h3>Default Agent Configuration</h3>
            <div className={styles.fieldRow}>
              <label className={styles.label}>
                Provider
                <select
                  className={styles.input}
                  value={provider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setProvider(p);
                    const models = PROVIDER_MODELS[p];
                    if (models && models.length > 0) {
                      setModel(models[0] ?? "");
                    } else {
                      setModel("");
                    }
                  }}
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="custom">Custom endpoint</option>
                </select>
              </label>
              <label className={styles.label}>
                Model
                {PROVIDER_MODELS[provider]?.length ? (
                  <select
                    className={styles.input}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {PROVIDER_MODELS[provider]?.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={styles.input}
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="model-name"
                  />
                )}
              </label>
              <label className={styles.label}>
                Temperature
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                />
              </label>
            </div>
            {provider === "custom" && (
              <label className={styles.label}>
                Base URL
                <input
                  className={styles.input}
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://your-endpoint.com/v1"
                />
              </label>
            )}
            <label className={styles.label}>
              System Prompt
              <textarea
                className={styles.textarea}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={3}
              />
            </label>
          </div>

          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <h3>Tasks</h3>
              <div className={styles.sectionActions}>
                <label className={styles.importBtn}>
                  Import CSV/JSON
                  <input
                    type="file"
                    accept=".csv,.json"
                    onChange={handleImport}
                    hidden
                  />
                </label>
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={addTask}
                >
                  + Add Task
                </button>
              </div>
            </div>

            {tasks.map((task, ti) => (
              <div key={ti} className={styles.taskCard}>
                <div className={styles.taskHeader}>
                  <span className={styles.taskLabel}>Task {ti + 1}</span>
                  {tasks.length > 1 && (
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => removeTask(ti)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <label className={styles.label}>
                  Input
                  <textarea
                    className={styles.textarea}
                    value={task.input}
                    onChange={(e) => updateTask(ti, "input", e.target.value)}
                    rows={2}
                    required
                  />
                </label>
                <label className={styles.label}>
                  Expected Output
                  <input
                    className={styles.input}
                    type="text"
                    value={task.expected_output}
                    onChange={(e) =>
                      updateTask(ti, "expected_output", e.target.value)
                    }
                  />
                </label>

                <div className={styles.assertionsBlock}>
                  <div className={styles.assertionsHeader}>
                    <span className={styles.assertionsLabel}>Assertions</span>
                    <button
                      type="button"
                      className={styles.addBtn}
                      onClick={() => addAssertion(ti)}
                    >
                      + Add
                    </button>
                  </div>
                  {task.assertions.map((a, ai) => (
                    <div key={ai} className={styles.assertionRow}>
                      <select
                        className={styles.input}
                        value={a.type}
                        onChange={(e) =>
                          updateAssertion(ti, ai, "type", e.target.value)
                        }
                      >
                        {ASSERTION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        className={styles.input}
                        type="text"
                        value={a.expected}
                        onChange={(e) =>
                          updateAssertion(ti, ai, "expected", e.target.value)
                        }
                        placeholder="Expected value"
                      />
                      {task.assertions.length > 1 && (
                        <button
                          type="button"
                          className={styles.removeBtn}
                          onClick={() => removeAssertion(ti, ai)}
                        >
                          x
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={submitting || !name || tasks.every((t) => !t.input)}
          >
            {submitting ? "Creating..." : "Create Spec"}
          </button>
        </form>
      )}

      {specs.length === 0 && !showForm ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>No eval specs yet</p>
          <p className={styles.emptyDesc}>
            Create your first evaluation spec to define what to test against an AI agent.
          </p>
          <button className={styles.createBtn} onClick={() => setShowForm(true)}>
            Create your first spec
          </button>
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
                <button
                  className="btn btn-primary"
                  onClick={() => openRunDialog(spec)}
                >
                  Run Eval
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDelete(spec.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {runSpec && (
        <div className={styles.overlay} onClick={() => setRunSpec(null)}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            <h3>Run: {runSpec.name}</h3>
            <p className={styles.dialogHint}>
              Override the spec defaults for this run. Change the model to compare results across providers.
            </p>
            <div className={styles.fieldRow}>
              <label className={styles.label}>
                Provider
                <select
                  className={styles.input}
                  value={runProvider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setRunProvider(p);
                    const models = PROVIDER_MODELS[p];
                    if (models && models.length > 0) {
                      setRunModel(models[0] ?? "");
                    } else {
                      setRunModel("");
                    }
                  }}
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="custom">Custom endpoint</option>
                </select>
              </label>
              <label className={styles.label}>
                Model
                {PROVIDER_MODELS[runProvider]?.length ? (
                  <select
                    className={styles.input}
                    value={runModel}
                    onChange={(e) => setRunModel(e.target.value)}
                  >
                    {PROVIDER_MODELS[runProvider]?.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={styles.input}
                    type="text"
                    value={runModel}
                    onChange={(e) => setRunModel(e.target.value)}
                    placeholder="model-name"
                  />
                )}
              </label>
            </div>
            <label className={styles.label}>
              Temperature
              <input
                className={styles.input}
                type="number"
                min="0"
                max="2"
                step="0.1"
                value={runTemperature}
                onChange={(e) => setRunTemperature(Number(e.target.value))}
              />
            </label>
            <label className={styles.label}>
              System Prompt
              <textarea
                className={styles.textarea}
                value={runSystemPrompt}
                onChange={(e) => setRunSystemPrompt(e.target.value)}
                rows={3}
              />
            </label>
            <div className={styles.dialogActions}>
              <button className="btn btn-outline" onClick={() => setRunSpec(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleRun}>
                Run
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
