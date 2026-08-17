export type TableType = 'ROUND' | 'RECTANGULAR';

export interface GroupData {
  id: string;
  name: string;
  color: string;
}

export interface GuestData {
  id: string;
  name: string;
  order?: number;
  tableId: string | null;
  seatIndex: number | null;
  groupId: string | null;
  group?: GroupData | null;
}

export interface TableData {
  id: string;
  name: string;
  type: TableType;
  seats: number;
  x: number;
  y: number;
  rotation?: number;
  guests?: GuestData[];
}

export interface PlannerState {
  tables: TableData[];
  guests: GuestData[];
  groups: GroupData[];
}

export interface SessionData {
  isLoggedIn: boolean;
}
