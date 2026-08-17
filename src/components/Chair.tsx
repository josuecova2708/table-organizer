'use client';

import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { GuestData } from '@/types';

interface ChairProps {
  tableId: string;
  seatIndex: number;
  guest?: GuestData | null;
  onClickChair: (tableId: string, seatIndex: number) => void;
  onDropGuest?: (guestId: string, tableId: string, seatIndex: number) => void;
  x: number;
  y: number;
  radius?: number;
}

// Helper to format names into 1 or 2 lines for clear display
function formatGuestNameLines(name: string): { line1: string; line2?: string } {
  const clean = name.trim();
  const words = clean.split(/\s+/).filter(Boolean);

  if (words.length === 0) return { line1: '' };
  if (words.length === 1) {
    const w = words[0];
    return { line1: w.length > 10 ? `${w.slice(0, 9)}.` : w };
  }
  if (words.length === 2) {
    const w1 = words[0].length > 9 ? `${words[0].slice(0, 8)}.` : words[0];
    const w2 = words[1].length > 9 ? `${words[1].slice(0, 8)}.` : words[1];
    return { line1: w1, line2: w2 };
  }

  // 3 or more words: e.g. "JOSE LUIS PEREZ" or "MARIA DE LOS ANGELES"
  const mid = Math.ceil(words.length / 2);
  let l1 = words.slice(0, mid).join(' ');
  let l2 = words.slice(mid).join(' ');

  if (l1.length > 10) l1 = `${l1.slice(0, 9)}.`;
  if (l2.length > 10) l2 = `${l2.slice(0, 9)}.`;

  return { line1: l1, line2: l2 };
}

export function Chair({
  tableId,
  seatIndex,
  guest,
  onClickChair,
  onDropGuest,
  x,
  y,
  radius = 22,
}: ChairProps) {
  const [isHtmlDragOver, setIsHtmlDragOver] = useState(false);

  const dropId = `chair-${tableId}-${seatIndex}`;
  const { isOver, setNodeRef } = useDroppable({
    id: dropId,
    data: {
      type: 'chair',
      tableId,
      seatIndex,
    },
  });

  const isOccupied = Boolean(guest);
  const groupColor = guest?.group?.color || '#3B82F6';
  const activeHover = isOver || isHtmlDragOver;

  // HTML5 native drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isHtmlDragOver) setIsHtmlDragOver(true);
  };

  const handleDragLeave = () => {
    setIsHtmlDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsHtmlDragOver(false);
    const guestId = e.dataTransfer.getData('text/guest-id') || e.dataTransfer.getData('text/plain');
    if (guestId && onDropGuest) {
      onDropGuest(guestId, tableId, seatIndex);
    }
  };

  const nameLines = guest ? formatGuestNameLines(guest.name) : null;

  return (
    <g
      ref={(el) => {
        if (el) setNodeRef(el as unknown as HTMLElement);
      }}
      transform={`translate(${x}, ${y})`}
      className="cursor-pointer group select-none transition-transform duration-150 hover:scale-115"
      onClick={(e) => {
        e.stopPropagation();
        onClickChair(tableId, seatIndex);
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Outer Chair Circle */}
      <circle
        r={radius}
        fill={
          activeHover
            ? '#93C5FD'
            : isOccupied
            ? '#FFFFFF'
            : '#F8FAFC'
        }
        stroke={
          activeHover
            ? '#2563EB'
            : isOccupied
            ? groupColor
            : '#CBD5E1'
        }
        strokeWidth={isOccupied || activeHover ? 2.5 : 1.5}
        className="transition-colors duration-150 shadow-xs"
      />

      {/* Seat Number or Guest Indicator */}
      {!guest ? (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          className="text-[11px] font-bold fill-slate-400 pointer-events-none"
        >
          {seatIndex + 1}
        </text>
      ) : (
        <>
          {/* Subtle Group Pill Background inside Chair */}
          <circle
            r={radius - 2}
            fill={groupColor}
            fillOpacity={0.12}
          />

          {/* Render 1 or 2 lines for the Guest Name */}
          {nameLines?.line2 ? (
            <>
              {/* Line 1: First Name */}
              <text
                y="-5"
                textAnchor="middle"
                dominantBaseline="central"
                className="text-[8px] font-extrabold fill-slate-900 pointer-events-none uppercase tracking-tight"
              >
                {nameLines.line1}
              </text>
              {/* Line 2: Last Name */}
              <text
                y="5"
                textAnchor="middle"
                dominantBaseline="central"
                className="text-[7.5px] font-bold fill-slate-700 pointer-events-none uppercase tracking-tight"
              >
                {nameLines.line2}
              </text>
            </>
          ) : (
            <text
              y="0"
              textAnchor="middle"
              dominantBaseline="central"
              className="text-[9px] font-extrabold fill-slate-900 pointer-events-none uppercase tracking-tight"
            >
              {nameLines?.line1}
            </text>
          )}
        </>
      )}

      {/* Full Name Tooltip on hover */}
      <title>
        {guest
          ? `${guest.name}${guest.group ? ` (${guest.group.name})` : ''} - Clic para gestionar`
          : `Silla ${seatIndex + 1} - Clic para asignar invitado`}
      </title>
    </g>
  );
}
