const BASE = import.meta.env.VITE_API_URL || "/api";

export function getApiKey(): string {
  return localStorage.getItem("agent-eval-api-key") || "";
}

export function setApiKey(key: string) {
  localStorage.setItem("agent-eval-api-key", key);
}

export function clearApiKey() {
  localStorage.removeItem("agent-eval-api-key");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const key = getApiKey();
  if (!key) {
    window.location.href = "/";
    return new Promise(() => {}); // never resolves — page is redirecting
  }
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": key,
    },
    ...init,
  });
  if (res.status === 401) {
    clearApiKey();
    window.location.href = "/";
    return new Promise(() => {});
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status}: ${body}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface Spec {
  id: string;
  name: string;
  description: string;
  agent_config: Record<string, unknown>;
  tasks: Array<Record<string, unknown>>;
  created_at: string;
  updated_at: string;
}

export interface Run {
  id: string;
  spec_id: string;
  status: string;
  model_config_snapshot: Record<string, unknown>;
  summary: {
    total?: number;
    passed?: number;
    failed?: number;
    total_latency_ms?: number;
    total_cost?: number;
    avg_score?: number;
  };
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface Result {
  id: string;
  run_id: string;
  task_index: number;
  input: string;
  expected_output: string | null;
  actual_output: string | null;
  score: number | null;
  passed: boolean | null;
  error: string | null;
  latency_ms: number | null;
  tokens_used: Record<string, number>;
  cost: number | null;
  tool_calls: Array<{ name: string; arguments: string }>;
  assertions: Array<{
    type: string;
    expected: unknown;
    passed: boolean;
    score: number;
    reason?: string;
    automated?: boolean;
  }>;
  trace: Record<string, unknown>;
}

export interface TaskComparison {
  task_index: number;
  input: string;
  a_passed: boolean | null;
  b_passed: boolean | null;
  a_score: number | null;
  b_score: number | null;
  a_latency_ms: number | null;
  b_latency_ms: number | null;
  regression: boolean;
  improvement: boolean;
}

export interface CompareResult {
  run_a: Run;
  run_b: Run;
  tasks: TaskComparison[];
  summary: {
    total_tasks: number;
    regressions: number;
    improvements: number;
    unchanged: number;
  };
}

export interface Report {
  spec_name: string;
  run_id: string;
  status: string;
  model: string;
  generated_at: string;
  summary: Run["summary"];
  results: Result[];
}

export async function verifyApiKey(key: string): Promise<boolean> {
  const res = await fetch(`${BASE}/auth/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": key },
  });
  return res.ok;
}

export const api = {
  specs: {
    list: () => request<Spec[]>("/specs"),
    get: (id: string) => request<Spec>(`/specs/${id}`),
    create: (data: Partial<Spec>) =>
      request<Spec>("/specs", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<void>(`/specs/${id}`, { method: "DELETE" }),
  },
  runs: {
    list: (specId?: string) =>
      request<Run[]>(`/runs${specId ? `?spec_id=${specId}` : ""}`),
    get: (id: string) => request<Run>(`/runs/${id}`),
    create: (specId: string, overrides?: { model?: string; provider?: string; temperature?: number; system_prompt?: string }) =>
      request<Run>("/runs", {
        method: "POST",
        body: JSON.stringify({
          spec_id: specId,
          ...overrides,
        }),
      }),
    delete: (id: string) =>
      request<void>(`/runs/${id}`, { method: "DELETE" }),
  },
  results: {
    list: (runId: string) => request<Result[]>(`/results?run_id=${runId}`),
  },
  compare: {
    get: (runA: string, runB: string) =>
      request<CompareResult>(`/compare?run_a=${runA}&run_b=${runB}`),
  },
  reports: {
    get: (runId: string) => request<Report>(`/reports/${runId}`),
    exportUrl: (runId: string) => `${BASE}/reports/${runId}/export`,
  },
  security: {
    scenarios: () =>
      request<Record<string, { count: number; tasks: Array<Record<string, unknown>> }>>(
        "/security/scenarios"
      ),
  },
};
