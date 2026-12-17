import { z } from 'zod';
import { DEMO_LAYOUT_LIMITS } from '@/lib/demo-config';
import type { WorkspaceMode } from '@/lib/session';

/** Client-generated ids: legacy `table-<ts>` style, cuid or UUID. */
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');
const name = z.string().trim().min(1, 'Name is required').max(100, 'Name is too long');
const coordinate = z.number().min(-100_000).max(100_000);

export const MAX_SEATS = 30;

/** Default size limits for an account's event; ACCOUNT_MAX_* env vars override them. */
export const LAYOUT_LIMITS = {
  tables: 100,
  guests: 1000,
  groups: 30,
} as const;

function envLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getAccountLimits(env: NodeJS.ProcessEnv = process.env) {
  return {
    tables: envLimit(env.ACCOUNT_MAX_TABLES, LAYOUT_LIMITS.tables),
    guests: envLimit(env.ACCOUNT_MAX_GUESTS, LAYOUT_LIMITS.guests),
    groups: envLimit(env.ACCOUNT_MAX_GROUPS, LAYOUT_LIMITS.groups),
    events: envLimit(env.ACCOUNT_MAX_EVENTS, 20),
  };
}

/** Stored trimmed and lower-cased, so "Ana@Mail.com " and "ana@mail.com" are one account. */
const email = z.string().trim().toLowerCase().max(254, 'Email is too long').pipe(z.email('Enter a valid email'));
export const PASSWORD_MIN = 10;
const newPassword = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
  .max(128, 'Password is too long');
const anyPassword = z.string().min(1, 'Password is required').max(128);

export const signupSchema = z.object({ email, password: newPassword });
export const loginSchema = z.object({ email, password: anyPassword });
export const changePasswordSchema = z.object({ currentPassword: anyPassword, newPassword });
export const recoverSchema = z.object({
  email,
  recoveryCode: z.string().min(1, 'Recovery code is required').max(64),
  newPassword,
});

export const groupSchema = z.object({
  id,
  name,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex value like #3B82F6'),
});

export const tableSchema = z.object({
  id,
  name,
  type: z.enum(['ROUND', 'RECTANGULAR']),
  seats: z.number().int().min(1).max(MAX_SEATS),
  x: coordinate,
  y: coordinate,
  rotation: z.number().min(-360).max(360).optional(),
});

export const guestSchema = z.object({
  id,
  name,
  order: z.number().int().min(0).optional(),
  tableId: id.nullable().optional(),
  seatIndex: z.number().int().min(0).max(MAX_SEATS - 1).nullable().optional(),
  groupId: id.nullable().optional(),
});

function noDuplicateIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

function noDuplicateNames(items: { name: string }[]): boolean {
  return new Set(items.map((item) => item.name)).size === items.length;
}

export function createLayoutSchema(limits: { tables: number; guests: number; groups: number }) {
  return z.object({
    tables: z
      .array(tableSchema)
      .max(limits.tables, `At most ${limits.tables} tables`)
      .refine(noDuplicateIds, 'Duplicate table ids'),
    guests: z
      .array(guestSchema)
      .max(limits.guests, `At most ${limits.guests} guests`)
      .refine(noDuplicateIds, 'Duplicate guest ids'),
    groups: z
      .array(groupSchema)
      .max(limits.groups, `At most ${limits.groups} groups`)
      .refine(noDuplicateIds, 'Duplicate group ids')
      .refine(noDuplicateNames, 'Group names must be unique'),
  });
}

export const layoutSchema = createLayoutSchema(LAYOUT_LIMITS);
const demoLayoutSchema = createLayoutSchema(DEMO_LAYOUT_LIMITS);
let accountLayoutSchema: typeof layoutSchema | null = null;

/** Demo workspaces get tighter size limits than an account's events. */
export function layoutSchemaFor(mode: WorkspaceMode) {
  if (mode === 'demo') return demoLayoutSchema;
  accountLayoutSchema ??= createLayoutSchema(getAccountLimits());
  return accountLayoutSchema;
}

export const eventSchema = z.object({
  name,
  eventDate: z.iso.date('Use a YYYY-MM-DD date').nullable().optional(),
});
export const eventUpdateSchema = eventSchema.partial().refine(
  (value) => value.name !== undefined || value.eventDate !== undefined,
  'Nothing to update'
);

export type LayoutInput = z.infer<typeof layoutSchema>;

export interface ValidationIssue {
  path: string;
  message: string;
}

export function formatIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.') || '(body)',
    message: issue.message,
  }));
}

/** Parses a request's JSON body, distinguishing malformed JSON from invalid data. */
export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T
): Promise<{ data: z.infer<T>; issues?: never } | { data?: never; issues: ValidationIssue[] }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { issues: [{ path: '(body)', message: 'Body must be valid JSON' }] };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { issues: formatIssues(result.error) };
  return { data: result.data };
}
