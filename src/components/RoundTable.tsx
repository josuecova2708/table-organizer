'use client';

import React from 'react';
import { TableData, GuestData } from '@/types';
import { Chair } from './Chair';
import { TableControls } from './TableControls';

interface RoundTableProps {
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

export function RoundTable({
  table,
  guests,
  isSelected,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
  onClickChair,
  onDropGuest,
}: RoundTableProps) {
  // Proportional radius based on number of seats
  const chairRadius = 22;
  const baseRadius = Math.max(65, 55 + table.seats * 3.5);
  const chairDistance = baseRadius + 30;
  const tableGuests = guests.filter((g) => g.tableId === table.id);

  const chairs = [];
  for (let i = 0; i < table.seats; i++) {
    const angle = (2 * Math.PI * i) / table.seats - Math.PI / 2;
    const chairX = chairDistance * Math.cos(angle);
    const chairY = chairDistance * Math.sin(angle);
    const guestAtSeat = tableGuests.find((g) => g.seatIndex === i);

    chairs.push({
      index: i,
      x: chairX,
      y: chairY,
      guest: guestAtSeat || null,
    });
  }

  const bound = chairDistance + chairRadius + 20;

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
        width={bound * 2}
        height={bound * 2}
        viewBox={`-${bound} -${bound} ${bound * 2} ${bound * 2}`}
        className="overflow-visible"
      >
        {/* Selection ring */}
        {isSelected && (
          <circle
            r={baseRadius + 6}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="3"
            strokeDasharray="4 4"
            className="animate-pulse"
          />
        )}

        {/* Central Table Surface */}
        <circle
          r={baseRadius}
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="2"
          className="shadow-md transition-all hover:stroke-blue-400"
        />

        {/* Table Name & Seats info */}
        <text
          y="-7"
          textAnchor="middle"
          dominantBaseline="central"
          className="text-sm font-bold fill-slate-800 pointer-events-none select-none tracking-tight"
        >
          {table.name}
        </text>
        <text
          y="11"
          textAnchor="middle"
          dominantBaseline="central"
          className="text-[11px] font-medium fill-slate-400 pointer-events-none select-none"
        >
          {table.seats} seats
        </text>

        {/* Chairs around table */}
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
