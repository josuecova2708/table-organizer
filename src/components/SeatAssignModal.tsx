'use client';

import React, { useState } from 'react';
import { GuestData, TableData } from '@/types';
import { Search, UserCheck, UserX, X, Users, Check } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

interface SeatAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  table: TableData | null;
  seatIndex: number | null;
  guests: GuestData[];
  onAssignGuest: (guestId: string, tableId: string, seatIndex: number) => void;
  onUnassignGuest: (guestId: string) => void;
}

export function SeatAssignModal({
  isOpen,
  onClose,
  table,
  seatIndex,
  guests,
  onAssignGuest,
  onUnassignGuest,
}: SeatAssignModalProps) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('ALL');

  if (!isOpen || !table || seatIndex === null) return null;

  // Find if someone is currently seated here
  const currentGuest = guests.find(
    (g) => g.tableId === table.id && g.seatIndex === seatIndex
  );

  // Filter available unassigned guests
  const unassignedGuests = guests.filter(
    (g) => g.tableId === null || g.id === currentGuest?.id
  );

  // Unique groups among unassigned guests
  const groupsList = Array.from(
    new Set(
      unassignedGuests
        .map((g) => g.group)
        .filter((g): g is NonNullable<typeof g> => Boolean(g))
        .map((g) => JSON.stringify(g))
    )
  ).map((s) => JSON.parse(s));

  const filteredGuests = unassignedGuests.filter((g) => {
    const matchesSearch = g.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (selectedGroupFilter !== 'ALL' && g.groupId !== selectedGroupFilter) {
      return false;
    }
    return true;
  });

  const handleSelectGuest = (guestId: string) => {
    onAssignGuest(guestId, table.id, seatIndex);
    onClose();
  };

  const handleUnassign = () => {
    if (currentGuest) {
      onUnassignGuest(currentGuest.id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-2xs p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              {t.seatModal.title(table.name, seatIndex + 1)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentGuest
                ? t.seatModal.occupied
                : t.seatModal.choose}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label={t.seatModal.close}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Currently seated banner */}
        {currentGuest && (
          <div className="px-5 py-3 bg-blue-50/60 border-b border-blue-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-xs"
                style={{ backgroundColor: currentGuest.group?.color || '#3B82F6' }}
              >
                {currentGuest.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  {currentGuest.name}
                </span>
                {currentGuest.group && (
                  <span className="text-[10px] text-slate-500 font-medium">
                    {currentGuest.group.name}
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={handleUnassign}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-colors"
            >
              <UserX className="w-3.5 h-3.5" />
              {t.seatModal.unassign}
            </button>
          </div>
        )}

        {/* Search & Filter */}
        <div className="p-4 border-b border-slate-100 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.seatModal.searchPlaceholder}
              className="w-full text-xs pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              autoFocus
            />
          </div>

          {/* Group Filter Chips */}
          {groupsList.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                onClick={() => setSelectedGroupFilter('ALL')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-colors ${
                  selectedGroupFilter === 'ALL'
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t.seatModal.all(unassignedGuests.length)}
              </button>
              {groupsList.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setSelectedGroupFilter(g.id)}
                  className={`px-2.5 py-0.5 rounded-full font-semibold transition-colors flex items-center gap-1 ${
                    selectedGroupFilter === g.id
                      ? 'text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={
                    selectedGroupFilter === g.id
                      ? { backgroundColor: g.color }
                      : undefined
                  }
                >
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: g.color }}
                  />
                  {g.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Guest List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5 max-h-72">
          {filteredGuests.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              {t.seatModal.none}
            </div>
          ) : (
            filteredGuests.map((guest) => {
              const isCurrent = guest.id === currentGuest?.id;
              const groupColor = guest.group?.color || '#3B82F6';

              return (
                <button
                  key={guest.id}
                  onClick={() => handleSelectGuest(guest.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                    isCurrent
                      ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-300'
                      : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: groupColor }}
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">
                        {guest.name}
                      </span>
                      {guest.group && (
                        <span className="text-[10px] text-slate-500 font-medium">
                          {guest.group.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {isCurrent ? (
                    <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {t.seatModal.seatedHere}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400 group-hover:text-blue-600 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      {t.seatModal.assign}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
