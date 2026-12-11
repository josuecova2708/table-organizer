import { NextRequest } from 'next/server';

/**
 * A fake cookie jar per visitor. `next/headers` cookies() is mocked to read
 * and write the active visitor's jar, so route handlers and iron-session run
 * unmodified.
 */
type Jar = Map<string, string>;
const jars = new Map<string, Jar>();
let active: Jar = new Map();

export function cookieStore() {
  const jar = active;
  return {
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => {
      if (value) jar.set(name, value);
      else jar.delete(name);
    },
    delete: (name: string) => jar.delete(name),
  };
}

/** Runs `fn` as the given visitor (each visitor has its own cookies). */
export async function as<T>(visitor: string, fn: () => Promise<T>): Promise<T> {
  if (!jars.has(visitor)) jars.set(visitor, new Map());
  active = jars.get(visitor)!;
  return fn();
}

export function resetVisitors() {
  jars.clear();
  active = new Map();
}

export function request(path: string, init: { method?: string; ip?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  if (init.ip) headers.set('x-real-ip', init.ip);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(`http://localhost${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

export async function json(response: Response) {
  return { status: response.status, body: await response.json() };
}

