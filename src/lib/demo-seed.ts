import type { Prisma, PrismaClient, TableType } from '@prisma/client';

type Db = PrismaClient | Prisma.TransactionClient;

/** Sample data for demo workspaces. All names are invented. */
const GROUPS = [
  { id: 'demo-group-bride', name: "Bride's family", color: '#EC4899' },
  { id: 'demo-group-groom', name: "Groom's family", color: '#3B82F6' },
  { id: 'demo-group-friends', name: 'Friends', color: '#10B981' },
  { id: 'demo-group-coworkers', name: 'Coworkers', color: '#F59E0B' },
] as const;

type GroupId = (typeof GROUPS)[number]['id'];

/**
 * Positions are the top-left of each table's render box. They keep the whole
 * plan within DEMO_PLAN_SIZE so the planner can zoom it to fit on load.
 */
const TABLES: { id: string; name: string; type: TableType; seats: number; x: number; y: number }[] = [
  { id: 'demo-table-head', name: 'Head table', type: 'RECTANGULAR', seats: 8, x: 329, y: 0 },
  { id: 'demo-table-1', name: 'Table 1', type: 'ROUND', seats: 8, x: 4, y: 239 },
  { id: 'demo-table-2', name: 'Table 2', type: 'ROUND', seats: 8, x: 359, y: 239 },
  { id: 'demo-table-3', name: 'Table 3', type: 'ROUND', seats: 8, x: 714, y: 239 },
  { id: 'demo-table-4', name: 'Table 4', type: 'ROUND', seats: 8, x: 179, y: 565 },
  { id: 'demo-table-5', name: 'Table 5', type: 'RECTANGULAR', seats: 8, x: 509, y: 609 },
];

/** [name, group, table?, seat?] */
type GuestRow = [string, GroupId, string?, number?];

const GUESTS: GuestRow[] = [
  // Bride's family: 6 seated at Table 1
  ['Eleanor Whitfield', 'demo-group-bride', 'demo-table-1', 0],
  ['Thomas Whitfield', 'demo-group-bride', 'demo-table-1', 1],
  ['Margaret Whitfield', 'demo-group-bride', 'demo-table-1', 2],
  ['Henry Whitfield', 'demo-group-bride', 'demo-table-1', 3],
  ['Rosalind Moss', 'demo-group-bride', 'demo-table-1', 4],
  ['Arthur Moss', 'demo-group-bride', 'demo-table-1', 5],
  ['Clara Moss', 'demo-group-bride'],
  ['Beatrice Hale', 'demo-group-bride'],
  ['Walter Hale', 'demo-group-bride'],
  ['Lucy Hale', 'demo-group-bride'],
  ['Felix Hale', 'demo-group-bride'],
  ['Ivy Whitfield', 'demo-group-bride'],
  // Groom's family: 6 seated at Table 3
  ['Marcus Delgado', 'demo-group-groom', 'demo-table-3', 0],
  ['Sofia Delgado', 'demo-group-groom', 'demo-table-3', 1],
  ['Rafael Delgado', 'demo-group-groom', 'demo-table-3', 2],
  ['Lucia Delgado', 'demo-group-groom', 'demo-table-3', 3],
  ['Elena Navarro', 'demo-group-groom', 'demo-table-3', 4],
  ['Javier Navarro', 'demo-group-groom', 'demo-table-3', 5],
  ['Mateo Delgado', 'demo-group-groom'],
  ['Carmen Navarro', 'demo-group-groom'],
  ['Diego Ortega', 'demo-group-groom'],
  ['Paula Ortega', 'demo-group-groom'],
  ['Hugo Ortega', 'demo-group-groom'],
  ['Ines Ortega', 'demo-group-groom'],
  // Friends: 5 seated at Table 2
  ['Priya Raman', 'demo-group-friends', 'demo-table-2', 0],
  ['Noah Fischer', 'demo-group-friends', 'demo-table-2', 1],
  ['Hannah Brooks', 'demo-group-friends', 'demo-table-2', 2],
  ['Leo Martins', 'demo-group-friends', 'demo-table-2', 3],
  ['Zoe Kowalski', 'demo-group-friends', 'demo-table-2', 4],
  ['Ethan Park', 'demo-group-friends'],
  ['Maya Lindqvist', 'demo-group-friends'],
  ['Omar Haddad', 'demo-group-friends'],
  ['Chloe Dubois', 'demo-group-friends'],
  ['Samir Patel', 'demo-group-friends'],
  // Coworkers: 3 seated at Table 5
  ['Grace Holloway', 'demo-group-coworkers', 'demo-table-5', 0],
  ['Victor Lang', 'demo-group-coworkers', 'demo-table-5', 1],
  ['Nina Petrova', 'demo-group-coworkers', 'demo-table-5', 2],
  ['Oscar Reed', 'demo-group-coworkers'],
  ['Julia Santos', 'demo-group-coworkers'],
  ['Ben Carter', 'demo-group-coworkers'],
];

export const DEMO_SEED_COUNTS = {
  groups: GROUPS.length,
  tables: TABLES.length,
  guests: GUESTS.length,
  seated: GUESTS.filter(([, , tableId]) => tableId).length,
} as const;

/**
 * Replaces the contents of a workspace with the sample data. Guests are
 * deleted first because their foreign keys to tables and groups are NO ACTION.
 * Run inside a transaction so a reset is all-or-nothing.
 */
export async function seedDemoWorkspace(db: Db, workspaceId: string): Promise<void> {
  await db.guest.deleteMany({ where: { workspaceId } });
  await db.table.deleteMany({ where: { workspaceId } });
  await db.group.deleteMany({ where: { workspaceId } });

  await db.group.createMany({ data: GROUPS.map((group) => ({ ...group, workspaceId })) });
  await db.table.createMany({
    data: TABLES.map((table, order) => ({ ...table, order, workspaceId })),
  });
  await db.guest.createMany({
    data: GUESTS.map(([name, groupId, tableId, seatIndex], order) => ({
      workspaceId,
      id: `demo-guest-${order + 1}`,
      name,
      order,
      groupId,
      tableId: tableId ?? null,
      seatIndex: seatIndex ?? null,
    })),
  });
}
