'use client';

import React, { useState, useMemo } from 'react';
import { GuestData, GroupData } from '@/types';
import { GuestCard } from './GuestCard';
import { PRESET_GROUP_COLORS } from '@/lib/colors';
import { Plus, Search, UserPlus, Users, ChevronDown, ChevronUp } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

interface RightPanelProps {
  guests: GuestData[];
  groups: GroupData[];
  onAddGuest: (name: string, groupId?: string) => void;
  onBulkAddGuests: (names: string[], groupId?: string) => void;
  onDeleteGuest: (guestId: string) => void;
  onAddGroup: (name: string, color: string) => void;
  onDeleteGroup: (groupId: string) => void;
}

export function RightPanel({
  guests,
  groups,
  onAddGuest,
  onBulkAddGuests,
  onDeleteGuest,
  onAddGroup,
  onDeleteGroup,
}: RightPanelProps) {
  const { t } = useI18n();
  // Add guest states
  const [singleName, setSingleName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [isBulkOpen, setIsBulkOpen] = useState(true);

  // Group creation state
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_GROUP_COLORS[0]);
  const [isGroupSectionOpen, setIsGroupSectionOpen] = useState(true);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'UNASSIGNED' | 'ASSIGNED'>('ALL');
  const [filterGroupId] = useState<string>('ALL');

  // Handle single guest submit
  const handleSingleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (singleName.trim()) {
      onAddGuest(singleName.trim(), selectedGroupId || undefined);
      setSingleName('');
    }
  };

  // Handle bulk import
  const handleBulkImport = () => {
    if (!bulkText.trim()) return;
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length > 0) {
      onBulkAddGuests(lines, selectedGroupId || undefined);
      setBulkText('');
    }
  };

  // Handle group create
  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (newGroupName.trim()) {
      onAddGroup(newGroupName.trim(), selectedColor);
      setNewGroupName('');
    }
  };

  // Filter guests
  const filteredGuests = useMemo(() => {
    return guests.filter((g) => {
      // Search query
      const matchesSearch = g.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;

      // Status filter
      if (filterStatus === 'UNASSIGNED' && g.tableId !== null) return false;
      if (filterStatus === 'ASSIGNED' && g.tableId === null) return false;

      // Group filter
      if (filterGroupId !== 'ALL' && g.groupId !== filterGroupId) return false;

      return true;
    });
  }, [guests, searchQuery, filterStatus, filterGroupId]);

  return (
    <aside className="w-80 h-full bg-white border-l border-slate-200 flex flex-col shadow-xs z-10 select-none">
      {/* 1. ADD GUESTS SECTION */}
      <div className="p-4 border-b border-slate-100 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            {t.right.addGuests}
          </span>
          <button
            onClick={() => setIsBulkOpen(!isBulkOpen)}
            className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-0.5"
          >
            {isBulkOpen ? t.right.bulkImport : t.right.quickAdd}
            {isBulkOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Group Selector for new guests */}
        {groups.length > 0 && (
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">{t.right.noGroup}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {t.right.groupOption(g.name)}
              </option>
            ))}
          </select>
        )}

        {isBulkOpen ? (
          <div className="flex flex-col gap-2">
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={t.right.bulkPlaceholder}
              rows={3}
              className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none font-mono"
            />
            <button
              onClick={handleBulkImport}
              disabled={!bulkText.trim()}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {t.right.importGuests}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSingleAdd} className="flex gap-1.5">
            <input
              type="text"
              value={singleName}
              onChange={(e) => setSingleName(e.target.value)}
              placeholder={t.right.guestNamePlaceholder}
              className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!singleName.trim()}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* 2. GROUPS SECTION */}
      <div className="p-4 border-b border-slate-100 flex flex-col gap-2.5">
        <div
          className="flex items-center justify-between cursor-pointer"
          onClick={() => setIsGroupSectionOpen(!isGroupSectionOpen)}
        >
          <span className="text-xs font-bold tracking-wider text-slate-500 uppercase flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            {t.right.groups(groups.length)}
          </span>
          {isGroupSectionOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </div>

        {isGroupSectionOpen && (
          <>
            {/* Create new group */}
            <form onSubmit={handleCreateGroup} className="flex items-center gap-1.5">
              {/* Color Picker Dropdown / Dot */}
              <div className="relative group">
                <button
                  type="button"
                  className="w-7 h-7 rounded-md border border-slate-200 shadow-2xs flex items-center justify-center shrink-0"
                  style={{ backgroundColor: selectedColor }}
                />
                <div className="hidden group-hover:grid grid-cols-4 gap-1 p-2 absolute top-8 left-0 bg-white border border-slate-200 rounded-lg shadow-xl z-50 w-36">
                  {PRESET_GROUP_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className="w-6 h-6 rounded-md border border-black/10 transition-transform hover:scale-110"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder={t.right.newGroupPlaceholder}
                className="flex-1 text-xs px-2.5 py-1.5 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={!newGroupName.trim()}
                className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-md transition-colors"
                title={t.right.createGroup}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Existing Group Chips */}
            {groups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {groups.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold text-white shadow-2xs"
                    style={{ backgroundColor: g.color }}
                  >
                    {g.name}
                    <button
                      onClick={() => onDeleteGroup(g.id)}
                      className="hover:text-red-200 opacity-70 hover:opacity-100 text-xs"
                      title={t.right.deleteGroup}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. GUEST LIST HEADER & FILTERS */}
      <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            {t.right.guestList(filteredGuests.length)}
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            {t.right.dragHint}
          </span>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
          <button
            onClick={() => setFilterStatus('ALL')}
            className={`flex-1 py-1 rounded-md transition-colors ${
              filterStatus === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.right.all}
          </button>
          <button
            onClick={() => setFilterStatus('UNASSIGNED')}
            className={`flex-1 py-1 rounded-md transition-colors ${
              filterStatus === 'UNASSIGNED'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.right.unassigned}
          </button>
          <button
            onClick={() => setFilterStatus('ASSIGNED')}
            className={`flex-1 py-1 rounded-md transition-colors ${
              filterStatus === 'ASSIGNED'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.right.assigned}
          </button>
        </div>

        {/* Search & Group Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.right.searchPlaceholder}
            className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* 4. SCROLLABLE GUEST LIST */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {filteredGuests.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-xs">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
            {t.right.noMatches}
          </div>
        ) : (
          filteredGuests.map((guest) => (
            <GuestCard
              key={guest.id}
              guest={guest}
              onDelete={onDeleteGuest}
            />
          ))
        )}
      </div>
    </aside>
  );
}
