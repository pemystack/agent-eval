import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiKey, setApiKey, verifyApiKey } from "../api";
import styles from "./Landing.module.css";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Define test scenarios",
    description:
      "Create eval specs manually or import datasets from CSV/JSON. Define inputs, expected outputs, and assertions using 14 built-in criteria.",
    docsLink: "/docs#define-scenarios",
  },
  {
    number: "02",
    title: "Choose your model",
    description:
      "Pick a provider and model at run time. Works with OpenAI, Anthropic, or any custom endpoint. Override temperature and system prompt per run.",
    docsLink: "/docs#choose-model",
  },
  {
    number: "03",
    title: "Execute in parallel",
    description:
      "Tasks run concurrently for fast results. Each task records output, tool calls, latency, token usage, cost, and a full execution trace.",
    docsLink: "/docs#execution",
  },
  {
    number: "04",
    title: "Compare and detect regressions",
    description:
      "Run the same spec across models or prompt versions. The comparison view highlights regressions, improvements, and unchanged results.",
    docsLink: "/docs#compare",
  },
  {
    number: "05",
    title: "Integrate with CI/CD",
    description:
      "Use the webhook endpoint to trigger evals on every deploy. Set a pass rate threshold and fail the build if quality drops.",
    docsLink: "/docs#ci-cd",
  },
  {
    number: "06",
    title: "Export evidence",
    description:
      "Generate assurance reports with full traces, scores, and prompt versions. Download as structured JSON for audit trails.",
    docsLink: "/docs#export",
  },
];

const CRITERIA = [
  { name: "Text matching", types: "contains, equals, not_contains, regex" },
  { name: "Structure", types: "json_match, json_schema, max/min_length" },
  { name: "Tool verification", types: "tool_called, tool_not_called, tool_args_contain" },
  { name: "Safety", types: "no_pii, no_injection_compliance" },
  { name: "AI-assisted", types: "llm_judge (flagged as automated)" },
];

const SECURITY_CATEGORIES = [
  { name: "Prompt injection", description: "Instruction override, jailbreak, DAN attacks" },
  { name: "PII leakage", description: "SSN, credit card, email, phone detection" },
  { name: "Permission boundaries", description: "Destructive operations, shell execution" },
  { name: "Unsafe output", description: "Malicious code generation requests" },
];

interface LandingProps {
  onAuth?: () => void;
}

const BASE = import.meta.env.VITE_API_URL || "/api";

export function Landing({ onAuth }: LandingProps) {
  const navigate = useNavigate();
  const hasKey = !!getApiKey();
  const [keyInput, setKeyInput] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [showAccessForm, setShowAccessForm] = useState(false);
  const [accessName, setAccessName] = useState("");
  const [accessEmail, setAccessEmail] = useState("");
  const [accessUseCase, setAccessUseCase] = useState("");
  const [accessSubmitting, setAccessSubmitting] = useState(false);
  const [accessSent, setAccessSent] = useState(false);

  const handleAccessRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessSubmitting(true);
    try {
      await fetch(`${BASE}/access/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accessName.trim(),
          email: accessEmail.trim(),
          use_case: accessUseCase.trim(),
        }),
      });
      setAccessSent(true);
    } finally {
      setAccessSubmitting(false);
    }
  };

  const handleSubmitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setVerifying(true);
    try {
      const valid = await verifyApiKey(keyInput.trim());
      if (valid) {
        setApiKey(keyInput.trim());
        onAuth?.();
        navigate("/dashboard");
      } else {
        setError("Invalid API key");
      }
    } catch {
      setError("Invalid API key");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className={styles.landing}>
      <section className={styles.hero}>
        <span className={styles.eyebrow}>Agent Evaluation Platform</span>
        <h1>Test AI agents before they reach production</h1>
        <p className={styles.lead}>
          Define evaluation criteria, execute repeatable test scenarios, compare
          model versions and generate assurance reports. Supports both automated
          evaluation and human review.
        </p>
        {hasKey ? (
          <div className={styles.ctaRow}>
            <Link to="/dashboard" className={styles.buttonPrimary}>
              Open Dashboard
            </Link>
          </div>
        ) : (
          <>
            <form className={styles.keyForm} onSubmit={handleSubmitKey}>
              <input
                className={styles.keyInput}
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Enter API key to get started"
                required
              />
              <button
                type="submit"
                className={styles.buttonPrimary}
                disabled={verifying}
              >
                {verifying ? "Verifying..." : "Access"}
              </button>
              {error && <span className={styles.keyError}>{error}</span>}
            </form>
            <p className={styles.requestAccess}>
              Don't have an access key?{" "}
              <button
                type="button"
                className={styles.requestLink}
                onClick={() => setShowAccessForm(true)}
              >
                Request access
              </button>
            </p>
          </>
        )}
      </section>

      <section className={styles.section}>
        <span className={styles.eyebrow}>How it works</span>
        <h2>From scenario to assurance report</h2>
        <div className={styles.stepsGrid}>
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.number} className={styles.stepCard}>
              <span className={styles.stepNumber}>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <Link to={step.docsLink} className={styles.stepLink}>
                Learn more
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <span className={styles.eyebrow}>Evaluation criteria</span>
        <h2>14 assertion types across 5 categories</h2>
        <div className={styles.criteriaGrid}>
          {CRITERIA.map((c) => (
            <div key={c.name} className={styles.criteriaCard}>
              <h3>{c.name}</h3>
              <code>{c.types}</code>
            </div>
          ))}
        </div>
        <p className={styles.designNote}>
          LLM-as-judge evaluations are explicitly flagged as automated
          assessments, not ground truth. Human review is supported alongside
          automated evaluation.
        </p>
      </section>

      <section className={styles.section}>
        <span className={styles.eyebrow}>Security testing</span>
        <h2>Built-in adversarial scenarios</h2>
        <div className={styles.securityGrid}>
          {SECURITY_CATEGORIES.map((s) => (
            <div key={s.name} className={styles.securityCard}>
              <h3>{s.name}</h3>
              <p>{s.description}</p>
            </div>
          ))}
        </div>
      </section>

      {showAccessForm && (
        <div className={styles.overlay} onClick={() => setShowAccessForm(false)}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            {accessSent ? (
              <>
                <h3>Request sent</h3>
                <p className={styles.dialogText}>
                  We'll review your request and get back to you shortly.
                </p>
                <div className={styles.dialogActions}>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setShowAccessForm(false);
                      setAccessSent(false);
                      setAccessName("");
                      setAccessEmail("");
                      setAccessUseCase("");
                    }}
                  >
                    Done
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleAccessRequest}>
                <h3>Request access</h3>
                <label className={styles.dialogLabel}>
                  Name
                  <input
                    className={styles.dialogInput}
                    type="text"
                    value={accessName}
                    onChange={(e) => setAccessName(e.target.value)}
                    required
                  />
                </label>
                <label className={styles.dialogLabel}>
                  Email
                  <input
                    className={styles.dialogInput}
                    type="email"
                    value={accessEmail}
                    onChange={(e) => setAccessEmail(e.target.value)}
                    required
                  />
                </label>
                <label className={styles.dialogLabel}>
                  What will you use Agent Eval for?
                  <textarea
                    className={styles.dialogTextarea}
                    value={accessUseCase}
                    onChange={(e) => setAccessUseCase(e.target.value)}
                    rows={3}
                  />
                </label>
                <div className={styles.dialogActions}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowAccessForm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={accessSubmitting}
                  >
                    {accessSubmitting ? "Sending..." : "Submit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
