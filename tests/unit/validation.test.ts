import { describe, expect, it } from 'vitest';
import { layoutSchema, layoutSchemaFor, parseJsonBody } from '@/lib/validation';

const validLayout = {
  groups: [{ id: 'g1', name: 'Friends', color: '#10B981' }],
  tables: [{ id: 't1', name: 'Table 1', type: 'ROUND', seats: 8, x: 100, y: 120 }],
  guests: [
    { id: 'u1', name: 'Alex Example', tableId: 't1', seatIndex: 0, groupId: 'g1' },
    { id: 'u2', name: 'Sam Sample', tableId: null, seatIndex: null, groupId: null },
  ],
};

const issuePaths = (input: unknown) => {
  const result = layoutSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
};

describe('layout validation', () => {
  it('accepts a valid layout and strips unknown fields', () => {
    const result = layoutSchema.safeParse({
      ...validLayout,
      guests: [{ ...validLayout.guests[0], workspaceId: 'someone-else', createdAt: 'x' }],
    });
    expect(result.success).toBe(true);
    expect(result.success && result.data.guests[0]).not.toHaveProperty('workspaceId');
  });

  it('rejects bad colors, too many seats and empty names', () => {
    const paths = issuePaths({
      groups: [{ id: 'g1', name: 'Friends', color: 'red' }],
      tables: [{ id: 't1', name: '  ', type: 'ROUND', seats: 99, x: 0, y: 0 }],
      guests: [],
    });
    expect(paths).toEqual(expect.arrayContaining(['groups.0.color', 'tables.0.seats', 'tables.0.name']));
  });

  it('rejects duplicate ids, duplicate group names and unsafe ids', () => {
    expect(issuePaths({ ...validLayout, tables: [validLayout.tables[0], validLayout.tables[0]] })).toContain('tables');
    expect(
      issuePaths({ ...validLayout, groups: [validLayout.groups[0], { id: 'g2', name: 'Friends', color: '#000000' }] })
    ).toContain('groups');
    expect(issuePaths({ ...validLayout, guests: [{ ...validLayout.guests[1], id: "x'; DROP TABLE" }] })).toContain(
      'guests.0.id'
    );
  });

  it('applies tighter limits in demo mode', () => {
    const tables = Array.from({ length: 16 }, (_, i) => ({ ...validLayout.tables[0], id: `t${i}` }));
    expect(layoutSchemaFor('account').safeParse({ ...validLayout, tables }).success).toBe(true);
    expect(layoutSchemaFor('demo').safeParse({ ...validLayout, tables }).success).toBe(false);
  });

  it('reports malformed JSON as a body issue', async () => {
    const request = new Request('http://localhost/api/layout', { method: 'POST', body: '{not json' });
    const result = await parseJsonBody(request, layoutSchema);
    expect(result.issues).toEqual([{ path: '(body)', message: 'Body must be valid JSON' }]);
  });
});
