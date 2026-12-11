import type { GuestData, TableData } from '@/types';

/**
 * Pure state transitions for the planner. They return new arrays and never
 * mutate their input, so they can back React state updates directly.
 */

/** Seats a guest; whoever already sat in that seat becomes unassigned. */
export function assignGuestToSeat(
  guests: GuestData[],
  guestId: string,
  tableId: string,
  seatIndex: number
): GuestData[] {
  return guests.map((g) => {
    if (g.id === guestId) return { ...g, tableId, seatIndex };
    if (g.tableId === tableId && g.seatIndex === seatIndex) return { ...g, tableId: null, seatIndex: null };
    return g;
  });
}

export function unassignGuest(guests: GuestData[], guestId: string): GuestData[] {
  return guests.map((g) => (g.id === guestId ? { ...g, tableId: null, seatIndex: null } : g));
}

/** Frees every guest seated at a table (used when the table is deleted). */
export function releaseTableGuests(guests: GuestData[], tableId: string): GuestData[] {
  return guests.map((g) => (g.tableId === tableId ? { ...g, tableId: null, seatIndex: null } : g));
}

/** Removes a group and clears it from its guests. */
export function removeGroupFromGuests(guests: GuestData[], groupId: string): GuestData[] {
  return guests.map((g) => (g.groupId === groupId ? { ...g, groupId: null, group: null } : g));
}

export interface PlannerStats {
  tables: number;
  totalGuests: number;
  seated: number;
  toBeSeated: number;
}

export function computeStats(tables: TableData[], guests: GuestData[]): PlannerStats {
  const seated = guests.filter((g) => g.tableId !== null).length;
  return { tables: tables.length, totalGuests: guests.length, seated, toBeSeated: guests.length - seated };
}

/**
 * Largest zoom (in 0.05 steps, between 0.5 and 1) at which a plan of
 * `content` size fits inside `viewport`.
 */
export function fitZoom(
  viewport: { width: number; height: number },
  content: { width: number; height: number }
): number {
  const ratio = Math.min(viewport.width / content.width, viewport.height / content.height);
  return Math.min(1, Math.max(0.5, Math.floor(ratio * 20) / 20));
}
