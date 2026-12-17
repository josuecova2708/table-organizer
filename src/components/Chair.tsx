'use client';

import React from 'react';
import { useDndContext, useDroppable } from '@dnd-kit/core';
import { GuestData } from '@/types';
import { useI18n } from '@/i18n/I18nProvider';

interface ChairProps {
  tableId: string;
  seatIndex: number;
  guest?: GuestData | null;
  onClickChair: (tableId: string, seatIndex: number) => void;
  x: number;
  y: number;
  radius?: number;
}

// Helper to format names into 1 or 2 lines without truncating long surnames
function formatGuestNameLines(name: string): { line1: string; line2?: string } {
  const clean = name.trim();
  const words = clean.split(/\s+/).filter(Boolean);

  if (words.length === 0) return { line1: '' };
  if (words.length === 1) {
    return { line1: words[0] };
  }
  if (words.length === 2) {
    return { line1: words[0], line2: words[1] };
  }

  // 3 or more words: e.g. "JOSE LUIS PEREZ" or "MARIA DE LOS ANGELES"
  const mid = Math.ceil(words.length / 2);
  const l1 = words.slice(0, mid).join(' ');
  const l2 = words.slice(mid).join(' ');

  return { line1: l1, line2: l2 };
}

export function Chair({
  tableId,
  seatIndex,
  guest,
  onClickChair,
  x,
  y,
  radius = 25,
}: ChairProps) {
  const { t } = useI18n();
  const { active } = useDndContext();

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
  const draggedGuest =
    active?.data.current?.type === 'guest' ? (active.data.current.guest as GuestData) : null;
  const activeHover = isOver && draggedGuest !== null;
  // While a guest is being dragged, outline the empty chairs it can be dropped on.
  const isDropHint = draggedGuest !== null && !isOccupied && !activeHover;
  // Hovering a chair previews the dragged guest in it ("Replace" if the seat is taken).
  const preview = activeHover && draggedGuest?.id !== guest?.id ? draggedGuest : null;

  const nameLines = preview
    ? formatGuestNameLines(preview.name)
    : guest
    ? formatGuestNameLines(guest.name)
    : null;
  const showName = Boolean(nameLines);
  const nameFill = preview ? 'fill-blue-900/70' : 'fill-slate-900';

  return (
    <g
      ref={(el) => {
        if (el) setNodeRef(el as unknown as HTMLElement);
      }}
      transform={`translate(${x}, ${y})`}
      className="cursor-pointer group select-none transition-transform duration-150 hover:scale-115"
      data-drop-preview={preview ? preview.name : undefined}
      onClick={(e) => {
        e.stopPropagation();
        onClickChair(tableId, seatIndex);
      }}
    >
      {/* Outer Chair Circle */}
      <circle
        r={activeHover ? radius + 3 : radius}
        fill={activeHover ? '#DBEAFE' : isOccupied ? '#FFFFFF' : isDropHint ? '#EFF6FF' : '#F8FAFC'}
        stroke={activeHover ? '#2563EB' : isOccupied ? groupColor : isDropHint ? '#60A5FA' : '#CBD5E1'}
        strokeWidth={isOccupied || activeHover ? 2.8 : isDropHint ? 2 : 1.8}
        strokeDasharray={isDropHint ? '4 3' : undefined}
        className="transition-all duration-150 shadow-xs"
      />

      {/* Seat Number, Guest name, or the dragged guest's preview */}
      {!showName ? (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          className={`text-[12px] font-bold pointer-events-none ${isDropHint ? 'fill-blue-400' : 'fill-slate-400'}`}
        >
          {seatIndex + 1}
        </text>
      ) : (
        <>
          {/* Subtle Group Pill Background inside Chair */}
          {!preview && <circle r={radius - 2} fill={groupColor} fillOpacity={0.12} />}

          {/* Render 1 or 2 lines for the Guest Name with increased typography */}
          {nameLines?.line2 ? (
            <>
              {/* Line 1: First Name */}
              <text
                y="-5.5"
                textAnchor="middle"
                dominantBaseline="central"
                className={`text-[10px] font-extrabold ${nameFill} pointer-events-none uppercase tracking-tight`}
              >
                {nameLines.line1}
              </text>
              {/* Line 2: Last Name */}
              <text
                y="5.5"
                textAnchor="middle"
                dominantBaseline="central"
                className={`text-[9.5px] font-bold ${nameFill} pointer-events-none uppercase tracking-tight`}
              >
                {nameLines.line2}
              </text>
            </>
          ) : (
            <text
              y="0"
              textAnchor="middle"
              dominantBaseline="central"
              className={`text-[11px] font-extrabold ${nameFill} pointer-events-none uppercase tracking-tight`}
            >
              {nameLines?.line1}
            </text>
          )}
        </>
      )}

      {/* Dropping here would move the current occupant back to the list */}
      {preview && isOccupied && (
        <g transform={`translate(0, ${radius + 12})`} className="pointer-events-none">
          <rect x={-36} y={-8} width={72} height={16} rx={8} fill="#F43F5E" />
          <text textAnchor="middle" dominantBaseline="central" className="text-[9px] font-bold fill-white uppercase">
            {t.chair.replace}
          </text>
        </g>
      )}

      {/* Full Name Tooltip on hover */}
      <title>
        {guest
          ? t.chair.manage(`${guest.name}${guest.group ? ` (${guest.group.name})` : ''}`)
          : t.chair.empty(seatIndex + 1)}
      </title>
    </g>
  );
}
