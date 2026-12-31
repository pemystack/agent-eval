const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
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
  }>;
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
    create: (specId: string) =>
      request<Run>("/runs", {
        method: "POST",
        body: JSON.stringify({ spec_id: specId }),
      }),
  },
  results: {
    list: (runId: string) => request<Result[]>(`/results?run_id=${runId}`),
  },
};
