const DAY_MS = 24 * 60 * 60 * 1000;

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface DemoConfig {
  /** New demo workspaces one client IP may create per window. */
  maxPerIp: number;
  /** Active demo workspaces allowed at once; the oldest is recycled beyond this. */
  maxActive: number;
  /** Demo workspaces older than this are deleted. */
  ttlMs: number;
  /** Window for the per-IP limit. */
  ipWindowMs: number;
}

export function getDemoConfig(env: NodeJS.ProcessEnv = process.env): DemoConfig {
  return {
    maxPerIp: positiveInt(env.DEMO_MAX_PER_IP, 3),
    maxActive: positiveInt(env.DEMO_MAX_ACTIVE, 300),
    ttlMs: DAY_MS,
    ipWindowMs: DAY_MS,
  };
}

/** Canvas area (in plan units) the seeded demo layout occupies. */
export const DEMO_PLAN_SIZE = { width: 1060, height: 910 } as const;

/** Size limits for a demo save, so nobody fills the database through the demo. */
export const DEMO_LAYOUT_LIMITS = { tables: 15, guests: 150, groups: 10 } as const;
