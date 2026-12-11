import { describe, expect, it } from 'vitest';
import {
  assignGuestToSeat,
  computeStats,
  fitZoom,
  releaseTableGuests,
  removeGroupFromGuests,
  unassignGuest,
} from '@/lib/planner-logic';
import type { GuestData, TableData } from '@/types';

const guest = (id: string, tableId: string | null = null, seatIndex: number | null = null): GuestData => ({
  id,
  name: `Guest ${id}`,
  tableId,
  seatIndex,
  groupId: null,
});

describe('assignGuestToSeat', () => {
  it('seats a guest and unseats whoever was in that chair', () => {
    const guests = [guest('a', 't1', 0), guest('b')];
    const next = assignGuestToSeat(guests, 'b', 't1', 0);

    expect(next.find((g) => g.id === 'b')).toMatchObject({ tableId: 't1', seatIndex: 0 });
    expect(next.find((g) => g.id === 'a')).toMatchObject({ tableId: null, seatIndex: null });
  });

  it('moves an already seated guest without touching other seats', () => {
    const guests = [guest('a', 't1', 0), guest('b', 't1', 1)];
    const next = assignGuestToSeat(guests, 'a', 't2', 3);

    expect(next[0]).toMatchObject({ tableId: 't2', seatIndex: 3 });
    expect(next[1]).toBe(guests[1]);
    expect(guests[0]).toMatchObject({ tableId: 't1', seatIndex: 0 }); // input not mutated
  });
});

describe('unassign / release helpers', () => {
  it('unassigns a single guest', () => {
    const next = unassignGuest([guest('a', 't1', 2)], 'a');
    expect(next[0]).toMatchObject({ tableId: null, seatIndex: null });
  });

  it('frees every guest of a deleted table and nobody else', () => {
    const guests = [guest('a', 't1', 0), guest('b', 't1', 1), guest('c', 't2', 0)];
    const next = releaseTableGuests(guests, 't1');

    expect(next.filter((g) => g.tableId === null).map((g) => g.id)).toEqual(['a', 'b']);
    expect(next[2]).toMatchObject({ tableId: 't2', seatIndex: 0 });
  });

  it('clears a deleted group from its guests', () => {
    const guests: GuestData[] = [{ ...guest('a'), groupId: 'g1', group: { id: 'g1', name: 'Friends', color: '#10B981' } }];
    expect(removeGroupFromGuests(guests, 'g1')[0]).toMatchObject({ groupId: null, group: null });
  });
});

describe('computeStats', () => {
  it('counts tables, guests, seated and still-to-seat guests', () => {
    const tables = [{ id: 't1' }, { id: 't2' }] as TableData[];
    const guests = [guest('a', 't1', 0), guest('b', 't2', 0), guest('c'), guest('d'), guest('e')];

    expect(computeStats(tables, guests)).toEqual({ tables: 2, totalGuests: 5, seated: 2, toBeSeated: 3 });
  });
});

describe('fitZoom', () => {
  const plan = { width: 1000, height: 800 };

  it('never zooms in past 100%', () => {
    expect(fitZoom({ width: 2000, height: 2000 }, plan)).toBe(1);
  });

  it('rounds down to 5% steps so the plan fits', () => {
    expect(fitZoom({ width: 896, height: 779 }, plan)).toBe(0.85);
  });

  it('never goes below 50%', () => {
    expect(fitZoom({ width: 100, height: 100 }, plan)).toBe(0.5);
  });
});
