import { z } from 'zod';
import { DEMO_LAYOUT_LIMITS } from '@/lib/demo-config';
import type { WorkspaceMode } from '@/lib/session';

/** Client-generated ids: legacy `table-<ts>` style, cuid or UUID. */
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');
const name = z.string().trim().min(1, 'Name is required').max(100, 'Name is too long');
const coordinate = z.number().min(-100_000).max(100_000);

export const MAX_SEATS = 30;

export const LAYOUT_LIMITS = {
  tables: 200,
  guests: 2000,
  groups: 100,
} as const;

export const loginSchema = z.object({
  password: z.string().min(1, 'Password is required').max(200),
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

/** Demo workspaces get tighter size limits than the private one. */
export function layoutSchemaFor(mode: WorkspaceMode) {
  return mode === 'demo' ? demoLayoutSchema : layoutSchema;
}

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
