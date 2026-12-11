'use client';

import React from 'react';
import { TableData, GuestData } from '@/types';
import { Chair } from './Chair';
import { TableControls } from './TableControls';
import { useI18n } from '@/i18n/I18nProvider';

interface RectTableProps {
  table: TableData;
  guests: GuestData[];
  isSelected: boolean;
  onSelect: (tableId: string) => void;
  onUpdate: (updated: Partial<TableData>) => void;
  onDuplicate: (table: TableData) => void;
  onDelete: (tableId: string) => void;
  onClickChair: (tableId: string, seatIndex: number) => void;
  onDropGuest?: (guestId: string, tableId: string, seatIndex: number) => void;
}

export function RectTable({
  table,
  guests,
  isSelected,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
  onClickChair,
  onDropGuest,
}: RectTableProps) {
  const { t } = useI18n();
  const seats = table.seats;
  const tableGuests = guests.filter((g) => g.tableId === table.id);
  const chairRadius = 25;

  let topCount = 0;
  let bottomCount = 0;
  let leftCount = 0;
  let rightCount = 0;

  if (seats === 2) {
    // Sweetheart table for Bride & Groom: 2 chairs side by side on top/front
    topCount = 2;
    bottomCount = 0;
    leftCount = 0;
    rightCount = 0;
  } else if (seats <= 4) {
    topCount = Math.floor(seats / 2);
    bottomCount = seats - topCount;
  } else {
    leftCount = 1;
    rightCount = 1;
    const sideSeats = seats - 2;
    topCount = Math.ceil(sideSeats / 2);
    bottomCount = Math.floor(sideSeats / 2);
  }

  const tableWidth = Math.max(140, Math.max(topCount, bottomCount) * 66 + 45);
  const tableHeight = seats === 2 ? 75 : 95;
  const chairOffset = 36;

  const chairs = [];
  let seatIdx = 0;

  // Top chairs
  for (let i = 0; i < topCount; i++) {
    const spacing = tableWidth / (topCount + 1);
    const cx = -tableWidth / 2 + spacing * (i + 1);
    const cy = -tableHeight / 2 - chairOffset;
    chairs.push({
      index: seatIdx,
      x: cx,
      y: cy,
      guest: tableGuests.find((g) => g.seatIndex === seatIdx) || null,
    });
    seatIdx++;
  }

  // Right head chair
  if (rightCount > 0) {
    chairs.push({
      index: seatIdx,
      x: tableWidth / 2 + chairOffset,
      y: 0,
      guest: tableGuests.find((g) => g.seatIndex === seatIdx) || null,
    });
    seatIdx++;
  }

  // Bottom chairs
  for (let i = 0; i < bottomCount; i++) {
    const spacing = tableWidth / (bottomCount + 1);
    const cx = tableWidth / 2 - spacing * (i + 1);
    const cy = tableHeight / 2 + chairOffset;
    chairs.push({
      index: seatIdx,
      x: cx,
      y: cy,
      guest: tableGuests.find((g) => g.seatIndex === seatIdx) || null,
    });
    seatIdx++;
  }

  // Left head chair
  if (leftCount > 0) {
    chairs.push({
      index: seatIdx,
      x: -tableWidth / 2 - chairOffset,
      y: 0,
      guest: tableGuests.find((g) => g.seatIndex === seatIdx) || null,
    });
    seatIdx++;
  }

  const totalBoundX = tableWidth / 2 + chairOffset + chairRadius + 24;
  const totalBoundY = tableHeight / 2 + chairOffset + chairRadius + 24;

  return (
    <div
      className="absolute select-none cursor-grab active:cursor-grabbing"
      style={{
        transform: `translate(${table.x}px, ${table.y}px)`,
        left: 0,
        top: 0,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(table.id);
      }}
    >
      {isSelected && (
        <TableControls
          table={table}
          onUpdate={onUpdate}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      )}

      <svg
        width={totalBoundX * 2}
        height={totalBoundY * 2}
        viewBox={`-${totalBoundX} -${totalBoundY} ${totalBoundX * 2} ${totalBoundY * 2}`}
        className="overflow-visible"
      >
        {isSelected && (
          <rect
            x={-tableWidth / 2 - 7}
            y={-tableHeight / 2 - 7}
            width={tableWidth + 14}
            height={tableHeight + 14}
            rx={12}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="3.5"
            strokeDasharray="5 5"
            className="animate-pulse"
          />
        )}

        <rect
          x={-tableWidth / 2}
          y={-tableHeight / 2}
          width={tableWidth}
          height={tableHeight}
          rx={10}
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="2.5"
          className="shadow-md transition-all hover:stroke-blue-400"
        />

        <text
          y="-8"
          textAnchor="middle"
          dominantBaseline="central"
          className="text-base font-black fill-slate-800 pointer-events-none select-none tracking-tight"
        >
          {table.name}
        </text>
        <text
          y="13"
          textAnchor="middle"
          dominantBaseline="central"
          className="text-xs font-semibold fill-slate-400 pointer-events-none select-none"
        >
          {t.table.seats(table.seats)}
        </text>

        {chairs.map((chair) => (
          <Chair
            key={chair.index}
            tableId={table.id}
            seatIndex={chair.index}
            guest={chair.guest}
            onClickChair={onClickChair}
            onDropGuest={onDropGuest}
            x={chair.x}
            y={chair.y}
            radius={chairRadius}
          />
        ))}
      </svg>
    </div>
  );
}
