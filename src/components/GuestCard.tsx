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

const FALLBACK_GROUP_COLOR = '#94A3B8';

/** The floating preview that follows the pointer while a guest is dragged (rendered in DragOverlay). */
export function GuestChip({ guest }: { guest: GuestData }) {
  const groupColor = guest.group?.color || FALLBACK_GROUP_COLOR;
  return (
    <div
      data-testid="guest-drag-preview"
      className="inline-flex items-center gap-2 px-3 py-2 bg-white rounded-lg border-2 border-blue-500 shadow-2xl ring-4 ring-blue-200/60 text-sm font-semibold text-slate-800 cursor-grabbing select-none max-w-[240px]"
    >
      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: groupColor }} />
      <span className="truncate tracking-tight">{guest.name}</span>
    </div>
  );
}

export function GuestCard({ guest, onDelete }: GuestCardProps) {
  const { t } = useI18n();
  // The card itself never moves: DragOverlay renders the moving preview above every panel.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `guest-${guest.id}`,
    data: {
      type: 'guest',
      guest,
    },
  });

  const isAssigned = guest.tableId !== null;
  const groupColor = guest.group?.color || FALLBACK_GROUP_COLOR;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`group flex items-center justify-between px-3 py-2 bg-white rounded-lg border text-sm font-medium transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${
        isDragging
          ? 'opacity-40 border-dashed border-blue-400 bg-blue-50/50'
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
