'use client';

import React, { useState } from 'react';
import { TableData } from '@/types';
import { Edit2, Copy, Trash2, Users, Check } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

interface TableControlsProps {
  table: TableData;
  onUpdate: (updated: Partial<TableData>) => void;
  onDuplicate: (table: TableData) => void;
  onDelete: (tableId: string) => void;
}

export function TableControls({
  table,
  onUpdate,
  onDuplicate,
  onDelete,
}: TableControlsProps) {
  const { t } = useI18n();
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(table.name);

  // Added 2 seats option (ideal for Sweetheart / Bride & Groom table)
  const seatOptions = [2, 4, 6, 8, 10, 12];

  const handleSaveName = () => {
    if (tempName.trim()) {
      onUpdate({ name: tempName.trim() });
    }
    setIsEditingName(false);
  };

  return (
    <div
      className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-xs border border-slate-200/80 shadow-lg rounded-full px-2 py-1 flex items-center gap-1.5 z-30 transition-all duration-150 animate-in fade-in zoom-in-95"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Edit Name */}
      {isEditingName ? (
        <div className="flex items-center gap-1 px-1">
          <input
            type="text"
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
            className="w-24 text-xs font-semibold px-2 py-0.5 border border-blue-400 rounded-md focus:outline-none"
            autoFocus
          />
          <button
            onClick={handleSaveName}
            className="p-1 hover:bg-emerald-50 text-emerald-600 rounded-full"
            title={t.tableControls.saveName}
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => {
            setTempName(table.name);
            setIsEditingName(true);
          }}
          className="p-1.5 hover:bg-slate-100 text-slate-700 rounded-full transition-colors"
          title={t.tableControls.rename}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      )}

      <div className="h-4 w-px bg-slate-200" />

      {/* Seats count dropdown */}
      <div className="flex items-center gap-1 px-1">
        <Users className="w-3.5 h-3.5 text-slate-500" />
        <select
          value={table.seats}
          onChange={(e) => onUpdate({ seats: Number(e.target.value) })}
          className="text-xs font-bold text-slate-700 bg-transparent cursor-pointer focus:outline-none"
          title={t.tableControls.seatCount}
        >
          {seatOptions.map((num) => (
            <option key={num} value={num}>
              {t.tableControls.seatOption(num)}
            </option>
          ))}
        </select>
      </div>

      <div className="h-4 w-px bg-slate-200" />

      {/* Duplicate Button */}
      <button
        onClick={() => onDuplicate(table)}
        className="p-1.5 hover:bg-slate-100 text-slate-700 rounded-full transition-colors"
        title={t.tableControls.duplicate}
      >
        <Copy className="w-3.5 h-3.5" />
      </button>

      {/* Delete Button */}
      <button
        onClick={() => onDelete(table.id)}
        className="p-1.5 hover:bg-red-50 text-red-600 rounded-full transition-colors"
        title={t.tableControls.delete}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
