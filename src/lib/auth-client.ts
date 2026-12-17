/** Browser-side helpers for the auth pages. */

export interface ApiResult<T = Record<string, unknown>> {
  status: number;
  data: T & { success?: boolean; error?: string; issues?: { path: string; message: string }[] };
}

export async function postJson<T = Record<string, unknown>>(url: string, body?: unknown): Promise<ApiResult<T>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

/**
 * Where to go after signing in. Only same-site paths are accepted, so a
 * crafted `?next=https://evil.example` link can't redirect elsewhere.
 */
export function safeNextPath(value: string | null | undefined, fallback = '/events'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}

/** Reads `?next=` from the current URL (avoids useSearchParams, which needs a Suspense boundary). */
export function nextFromLocation(fallback = '/events'): string {
  if (typeof window === 'undefined') return fallback;
  return safeNextPath(new URLSearchParams(window.location.search).get('next'), fallback);
}

/**
 * After logging in or signing up: with `?claim=1` (coming from "Save my plan"
 * in the demo), the visitor's demo becomes an event of the account (named by
 * `?name=` when given) and opens;
 * otherwise go to `?next=` or the events list.
 */
export async function destinationAfterSignIn(eventName: string): Promise<string> {
  const params = new URLSearchParams(window.location.search);
  if (params.get('claim') === '1') {
    const name = params.get('name')?.trim().slice(0, 100) || eventName;
    const { status, data } = await postJson<{ id?: string }>('/api/events/claim-demo', { name });
    if (status === 200 && data.id) return `/events/${data.id}`;
    return '/events';
  }
  return nextFromLocation();
}
