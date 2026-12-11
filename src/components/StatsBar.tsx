'use client';

import React from 'react';
import { TableData, GuestData } from '@/types';
import { useI18n } from '@/i18n/I18nProvider';

interface StatsBarProps {
  tables: TableData[];
  guests: GuestData[];
}

export function StatsBar({ tables, guests }: StatsBarProps) {
  const { t } = useI18n();
  const totalGuests = guests.length;
  const seatedGuests = guests.filter((g) => g.tableId !== null).length;
  const toBeSeated = totalGuests - seatedGuests;

  return (
    <footer className="h-10 bg-white border-t border-slate-200 px-6 flex items-center justify-center gap-8 text-xs font-medium text-slate-600 shadow-xs z-20 select-none">
      <div className="flex items-center gap-1.5">
        <span className="text-slate-500">{t.stats.tables}</span>
        <span className="bg-slate-100 text-slate-800 font-bold px-2 py-0.5 rounded-full text-xs">
          {tables.length}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-slate-500">{t.stats.totalGuests}</span>
        <span className="bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full text-xs">
          {totalGuests}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-slate-500">{t.stats.seated}</span>
        <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full text-xs">
          {seatedGuests}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-slate-500">{t.stats.toBeSeated}</span>
        <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full text-xs">
          {toBeSeated}
        </span>
      </div>
    </footer>
  );
}
