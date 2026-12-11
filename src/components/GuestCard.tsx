'use client';

import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { GuestData } from '@/types';
import { Trash2, GripVertical, CheckCircle2 } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

interface GuestCardProps {
  guest: GuestData;
  onDelete: (guestId: string) => void;
  onQuickAssign?: (guest: GuestData) => void;
}

export function GuestCard({ guest, onDelete }: GuestCardProps) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `guest-${guest.id}`,
    data: {
      type: 'guest',
      guest,
    },
  });

  const isAssigned = guest.tableId !== null;
  const groupColor = guest.group?.color || '#94A3B8';

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 999,
      }
    : undefined;

  const handleNativeDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/guest-id', guest.id);
    e.dataTransfer.setData('text/plain', guest.id);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      draggable
      onDragStart={handleNativeDragStart}
      {...listeners}
      {...attributes}
      className={`group flex items-center justify-between px-3 py-2 bg-white rounded-lg border text-sm font-medium transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${
        isDragging
          ? 'opacity-80 shadow-2xl scale-105 border-blue-500 ring-2 ring-blue-400 ring-offset-1 z-50'
          : isAssigned
          ? 'border-slate-200 bg-slate-50/70 text-slate-500 hover:border-slate-300'
          : 'border-slate-200 text-slate-800 hover:border-blue-400 hover:shadow-xs shadow-2xs'
      }`}
    >
      <div className="flex items-center gap-2 overflow-hidden flex-1">
        <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />

        {/* Group Color Dot */}
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: groupColor }}
          title={guest.group?.name ? t.guestCard.groupTitle(guest.group.name) : t.guestCard.noGroup}
        />

        {/* Guest Name */}
        <span className="truncate font-semibold tracking-tight">
          {guest.name}
        </span>

        {/* Group tag */}
        {guest.group && (
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-md font-medium text-white truncate max-w-[80px]"
            style={{ backgroundColor: groupColor }}
          >
            {guest.group.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0 ml-2">
        {isAssigned && (
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-sm flex items-center gap-0.5">
            <CheckCircle2 className="w-3 h-3" />
            {t.guestCard.seated}
          </span>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(guest.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all"
          title={t.guestCard.deleteGuest}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
