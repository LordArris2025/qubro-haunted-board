import type { CompleteRequest, CompleteResponse, DuelStartRequest, DuelStartResponse, ErrorResponse, InitResponse, ProgressRequest, ProgressResponse } from '../shared/api';

async function request<T>(path: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, { ...init, signal: controller.signal });
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const message = (data as ErrorResponse | null)?.message ?? `HTTP ${res.status}`;
      throw new Error(message);
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const getInit = (): Promise<InitResponse> => request<InitResponse>('/api/init');
/** The splash card only looks: it must not count as coming back to an unfinished duel. */
export const peekInit = (): Promise<InitResponse> => request<InitResponse>('/api/init?peek=1');
/** Short timeout on purpose: if it fails the duel still opens, so a bad connection never blocks play. */
export const startDuel = (body: DuelStartRequest): Promise<DuelStartResponse> => request<DuelStartResponse>('/api/duel-start', json(body), 4000);
export const saveProgress = (body: ProgressRequest): Promise<ProgressResponse> => request<ProgressResponse>('/api/progress', json(body));
export const completeRun = (body: CompleteRequest): Promise<CompleteResponse> => request<CompleteResponse>('/api/complete', json(body));
