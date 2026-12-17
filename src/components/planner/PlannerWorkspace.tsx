'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  pointerWithin,
  getClientRect,
  type Modifier,
} from '@dnd-kit/core';
import { getEventCoordinates } from '@dnd-kit/utilities';
import { TableData, GuestData, GroupData } from '@/types';
import { Canvas } from '@/components/Canvas';
import { LeftPanel } from '@/components/LeftPanel';
import { RightPanel } from '@/components/RightPanel';
import { StatsBar } from '@/components/StatsBar';
import { SeatAssignModal } from '@/components/SeatAssignModal';
import { exportToPDF } from '@/lib/export-pdf';
import { DEMO_PLAN_SIZE } from '@/lib/demo-config';
import {
  assignGuestToSeat,
  fitZoom,
  releaseTableGuests,
  removeGroupFromGuests,
  unassignGuest,
} from '@/lib/planner-logic';
import { LogOut, Sparkles, Loader2, RotateCcw, Eraser, Monitor, X, ArrowLeft, UserRound, Save } from 'lucide-react';
import Link from 'next/link';
import { useI18n } from '@/i18n/I18nProvider';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useRouter } from 'next/navigation';
import { GuestChip } from '@/components/GuestCard';

/**
 * Chairs are positioned with an SVG transform on the droppable element itself.
 * dnd-kit's default droppable measurement removes an element's own transform,
 * which stacked every chair at its table's origin, so drops never hit.
 * Measure droppables by their real on-screen rect instead.
 */
const DND_MEASURING = { droppable: { measure: getClientRect } };

/**
 * Keep the drag preview to the right of the pointer instead of under it,
 * so the chair being targeted (and its name preview) stays visible.
 */
const PREVIEW_OFFSET = { x: 44, y: -20 };
const placePreviewBesidePointer: Modifier = ({ activatorEvent, activeNodeRect, transform }) => {
  const pointer = activatorEvent && getEventCoordinates(activatorEvent);
  if (!pointer || !activeNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + pointer.x - activeNodeRect.left + PREVIEW_OFFSET.x,
    y: transform.y + pointer.y - activeNodeRect.top + PREVIEW_OFFSET.y,
  };
};
const DRAG_OVERLAY_MODIFIERS = [placePreviewBesidePointer];

/** Where the planner's layout lives: the visitor's demo, or one of the account's events. */
export type PlannerSource = { kind: 'demo' } | { kind: 'event'; eventId: string };

export function PlannerWorkspace({ source }: { source: PlannerSource }) {
  const router = useRouter();
  const { t } = useI18n();
  const isDemo = source.kind === 'demo';
  const eventId = source.kind === 'event' ? source.eventId : null;
  const layoutUrl = eventId ? `/api/events/${eventId}/layout` : '/api/layout';
  const [eventName, setEventName] = useState('');
  const [isClaiming, setIsClaiming] = useState(false);
  const [mobileNoticeDismissed, setMobileNoticeDismissed] = useState(false);

  // Core Data States
  const [tables, setTables] = useState<TableData[]>([]);
  const [guests, setGuests] = useState<GuestData[]>([]);
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // UI Control States
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [snapping, setSnapping] = useState(true);
  const [hideControls, setHideControls] = useState(false);

  // Seat Assignment Modal State (Click-to-Assign)
  const [seatModal, setSeatModal] = useState<{
    isOpen: boolean;
    tableId: string | null;
    seatIndex: number | null;
  }>({
    isOpen: false,
    tableId: null,
    seatIndex: null,
  });

  // Action States
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  // DnD Sensors config
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 5 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 100, tolerance: 5 },
  });
  const sensors = useSensors(mouseSensor, touchSensor);
  // The guest being dragged, shown in DragOverlay so the preview floats above both panels and the plan.
  const [draggedGuest, setDraggedGuest] = useState<GuestData | null>(null);

  // A 401 means the session ended or the demo workspace was cleaned up; a 404, that the event is gone.
  const handleUnauthorized = useCallback(
    async (res: Response) => {
      if (eventId) {
        router.replace(res.status === 404 ? '/events' : `/login?next=/events/${eventId}`);
        return;
      }
      const data = await res.json().catch(() => ({}));
      router.replace(data?.error === 'demo_expired' ? '/?demo=expired' : '/');
    },
    [router, eventId]
  );

  // 1. Load the layout (again after a demo reset)
  useEffect(() => {
    let cancelled = false;
    fetch(layoutUrl)
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 404) return handleUnauthorized(res);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setTables(data.tables || []);
        setGuests(data.guests || []);
        setGroups(data.groups || []);
        setEventName(data.event?.name ?? '');
        if (data.mode === 'demo') {
          // Show the whole sample plan: window minus side panels (224 + 320px) and header/banner/footer bars.
          const viewport = { width: window.innerWidth - 544, height: window.innerHeight - 125 };
          setZoom(fitZoom(viewport, DEMO_PLAN_SIZE));
        }
      })
      .catch((error) => console.error('Error loading layout:', error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey, handleUnauthorized, layoutUrl]);

  const postLayout = (layout: { tables: TableData[]; guests: GuestData[]; groups: GroupData[] } = { tables, guests, groups }) =>
    fetch(layoutUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(layout),
    });

  // 2. Save Progress to PostgreSQL
  const handleSaveProgress = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      const res = await postLayout();

      if (res.status === 401 || res.status === 404) return handleUnauthorized(res);

      const rawText = await res.text();
      let data: { success?: boolean; error?: string; issues?: { message: string }[] } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: rawText.slice(0, 120) };
      }

      if (res.ok && data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        const detail = data.issues?.[0]?.message;
        alert(t.planner.saveFailed(detail || data.error || t.planner.unknownError));
      }
    } catch (error) {
      console.error('Error saving:', error);
      alert(t.planner.saveConnectionError(error instanceof Error ? error.message : String(error)));
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Export to PDF
  const handleExportPDF = async () => {
    setIsExportingPDF(true);
    try {
      await exportToPDF('canvas-capture-area', tables, guests, t.pdf);
    } catch (error) {
      console.error('PDF export error:', error);
      alert(t.planner.pdfFailed);
    } finally {
      setIsExportingPDF(false);
    }
  };

  // 4. Logout (or leave the demo)
  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  // 4b. Keep the demo: save it, then turn it into an event of the (new or existing) account
  const handleSaveDemoToAccount = async () => {
    const typed = prompt(t.planner.eventNamePrompt, t.events.defaultName);
    if (typed === null) return;
    const eventName = typed.trim().slice(0, 100) || t.events.defaultName;
    setIsClaiming(true);
    try {
      const saved = await postLayout();
      if (saved.status === 401) return handleUnauthorized(saved);
      if (!saved.ok) {
        alert(t.planner.saveFailed(t.planner.unknownError));
        return;
      }
      const me = await fetch('/api/auth').then((res) => res.json()).catch(() => ({}));
      if (!me?.user) {
        router.push(`/signup?${new URLSearchParams({ claim: '1', name: eventName })}`);
        return;
      }
      const res = await fetch('/api/events/claim-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: eventName }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) router.push(`/events/${data.id}`);
      else alert(data.error === 'event_limit' ? t.events.limitReached : t.planner.claimFailed);
    } finally {
      setIsClaiming(false);
    }
  };

  // 5. Reset the demo workspace to the sample data
  const handleResetDemo = async () => {
    if (!confirm(t.planner.confirmReset)) return;
    setIsResetting(true);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.status === 401) return handleUnauthorized(res);
      if (!res.ok) {
        alert(t.planner.resetFailed);
        return;
      }
      setSelectedTableId(null);
      setIsLoading(true);
      setReloadKey((key) => key + 1);
    } finally {
      setIsResetting(false);
    }
  };

  // 5b. Empty the demo so the visitor can start their own plan (saved right away)
  const handleClearDemo = async () => {
    if (!confirm(t.planner.confirmClear)) return;
    setIsClearing(true);
    try {
      const res = await postLayout({ tables: [], guests: [], groups: [] });
      if (res.status === 401) return handleUnauthorized(res);
      if (!res.ok) {
        alert(t.planner.clearFailed);
        return;
      }
      setSelectedTableId(null);
      setTables([]);
      setGuests([]);
      setGroups([]);
      setZoom(1);
    } finally {
      setIsClearing(false);
    }
  };

  // --- Table Operations ---
  const handleAddRoundTable = () => {
    const newNumber = tables.length + 1;
    const newTable: TableData = {
      id: crypto.randomUUID(),
      name: t.planner.tableName(newNumber),
      type: 'ROUND',
      seats: 10,
      x: 350 + (tables.length % 4) * 60,
      y: 200 + (tables.length % 3) * 60,
      rotation: 0,
    };
    setTables((prev) => [...prev, newTable]);
    setSelectedTableId(newTable.id);
  };

  const handleAddRectTable = () => {
    const newNumber = tables.length + 1;
    const newTable: TableData = {
      id: crypto.randomUUID(),
      name: t.planner.tableName(newNumber),
      type: 'RECTANGULAR',
      seats: 8,
      x: 350 + (tables.length % 4) * 60,
      y: 200 + (tables.length % 3) * 60,
      rotation: 0,
    };
    setTables((prev) => [...prev, newTable]);
    setSelectedTableId(newTable.id);
  };

  const handleUpdateTable = (tableId: string, updated: Partial<TableData>) => {
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, ...updated } : t))
    );
  };

  const handleDuplicateTable = (table: TableData) => {
    const duplicated: TableData = {
      ...table,
      id: crypto.randomUUID(),
      name: `${table.name} ${t.planner.copySuffix}`,
      x: table.x + 60,
      y: table.y + 60,
    };
    setTables((prev) => [...prev, duplicated]);
    setSelectedTableId(duplicated.id);
  };

  const handleDeleteTable = (tableId: string) => {
    if (confirm(t.planner.confirmDeleteTable)) {
      setGuests((prev) => releaseTableGuests(prev, tableId));
      setTables((prev) => prev.filter((t) => t.id !== tableId));
      if (selectedTableId === tableId) setSelectedTableId(null);
    }
  };

  // --- Guest Operations ---
  const handleAddGuest = (name: string, groupId?: string) => {
    const newGuest: GuestData = {
      id: crypto.randomUUID(),
      name,
      order: guests.length,
      groupId: groupId && groupId.trim() ? groupId : null,
      group: groups.find((g) => g.id === groupId) || null,
      tableId: null,
      seatIndex: null,
    };
    setGuests((prev) => [...prev, newGuest]);
  };

  const handleBulkAddGuests = (names: string[], groupId?: string) => {
    const safeGroupId = groupId && groupId.trim() ? groupId : null;
    const selectedGroup = groups.find((g) => g.id === safeGroupId) || null;
    const startIndex = guests.length;
    const newGuests: GuestData[] = names.map((name, i) => ({
      id: crypto.randomUUID(),
      name,
      order: startIndex + i,
      groupId: safeGroupId,
      group: selectedGroup,
      tableId: null,
      seatIndex: null,
    }));
    setGuests((prev) => [...prev, ...newGuests]);
  };

  const handleDeleteGuest = (guestId: string) => {
    setGuests((prev) => prev.filter((g) => g.id !== guestId));
  };

  const handleUnassignGuest = (guestId: string) => {
    setGuests((prev) => unassignGuest(prev, guestId));
  };

  const handleAssignGuestToSeat = (guestId: string, tableId: string, seatIndex: number) => {
    setGuests((prev) => assignGuestToSeat(prev, guestId, tableId, seatIndex));
  };

  // --- Group Operations ---
  const handleAddGroup = (name: string, color: string) => {
    const newGroup: GroupData = {
      id: crypto.randomUUID(),
      name,
      color,
    };
    setGroups((prev) => [...prev, newGroup]);
  };

  const handleDeleteGroup = (groupId: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setGuests((prev) => removeGroupFromGuests(prev, groupId));
  };

  // --- Seat Click Handler (Open Assignment Modal) ---
  const handleClickChair = (tableId: string, seatIndex: number) => {
    setSeatModal({
      isOpen: true,
      tableId,
      seatIndex,
    });
  };

  // --- Drag and Drop: Guest -> Chair ---
  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    setDraggedGuest(data?.type === 'guest' ? (data.guest as GuestData) : null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggedGuest(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    if (activeData?.type === 'guest' && overData?.type === 'chair') {
      const guest = activeData.guest as GuestData;
      const { tableId, seatIndex } = overData;
      handleAssignGuestToSeat(guest.id, tableId, seatIndex);
    }
  };

  // --- Zoom Controls ---
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.1, 1.6));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.1, 0.5));
  const handleResetZoom = () => setZoom(1);

  const currentModalTable = tables.find((t) => t.id === seatModal.tableId) || null;

  if (isLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <span className="text-sm font-semibold text-slate-600">
          {t.planner.loading}
        </span>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      measuring={DND_MEASURING}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggedGuest(null)}
    >
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100">
        {/* Top Navbar */}
        <header className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-base font-extrabold text-slate-800 tracking-tight flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-4 h-4 text-rose-500 fill-rose-500" />
              {t.common.appName}
            </span>
            {!isDemo && (
              <>
                <Link
                  href="/events"
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {t.events.myEvents}
                </Link>
                <span className="text-sm font-bold text-slate-700 truncate" data-testid="event-name">
                  {eventName}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            {!isDemo && (
              <Link
                href="/account"
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 px-2.5 py-1 hover:bg-slate-100 rounded-md transition-colors"
              >
                <UserRound className="w-3.5 h-3.5" />
                {t.account.title}
              </Link>
            )}
            <button
              onClick={handleLogout}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 flex items-center gap-1.5 px-2.5 py-1 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {isDemo ? t.planner.exitDemo : t.planner.logout}
            </button>
          </div>
        </header>

        {isDemo && (
          <div
            role="status"
            className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 flex items-center justify-center gap-3 text-xs text-amber-900 shrink-0 z-10"
          >
            <span className="font-semibold">{t.planner.demoBanner}</span>
            <button
              onClick={handleResetDemo}
              disabled={isResetting}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-white hover:bg-amber-100 disabled:opacity-50 font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {isResetting ? t.planner.resetting : t.planner.resetDemo}
            </button>
            <button
              onClick={handleClearDemo}
              disabled={isClearing}
              data-testid="clear-demo"
              className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-white hover:bg-amber-100 disabled:opacity-50 font-semibold transition-colors cursor-pointer"
            >
              <Eraser className="w-3 h-3" />
              {isClearing ? t.planner.clearing : t.planner.clearDemo}
            </button>
            <button
              onClick={handleSaveDemoToAccount}
              disabled={isClaiming}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-3 h-3" />
              {isClaiming ? t.planner.savingPlan : t.planner.saveMyPlan}
            </button>
          </div>
        )}

        {!mobileNoticeDismissed && (
          <div
            role="note"
            className="lg:hidden bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-start gap-2 text-xs text-blue-900 shrink-0 z-10"
          >
            <Monitor className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{t.planner.bestOnDesktop}</span>
            <button
              onClick={() => setMobileNoticeDismissed(true)}
              aria-label={t.planner.dismiss}
              className="p-0.5 rounded hover:bg-blue-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Work Area: LeftPanel + Interactive Canvas + RightPanel */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Left Controls */}
          <LeftPanel
            onAddRoundTable={handleAddRoundTable}
            onAddRectTable={handleAddRectTable}
            onSaveProgress={handleSaveProgress}
            onExportPDF={handleExportPDF}
            isSaving={isSaving}
            saveSuccess={saveSuccess}
            isExportingPDF={isExportingPDF}
            snapping={snapping}
            onToggleSnapping={() => setSnapping(!snapping)}
            zoom={zoom}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetZoom={handleResetZoom}
            hideControls={hideControls}
            onToggleHideControls={() => setHideControls(!hideControls)}
          />

          {/* Central Interactive Canvas */}
          <Canvas
            tables={tables}
            guests={guests}
            selectedTableId={selectedTableId}
            onSelectTable={setSelectedTableId}
            onUpdateTable={handleUpdateTable}
            onDuplicateTable={handleDuplicateTable}
            onDeleteTable={handleDeleteTable}
            onClickChair={handleClickChair}
            zoom={zoom}
            snapping={snapping}
            hideControls={hideControls}
          />

          {/* Right Guest & Group Manager */}
          <RightPanel
            guests={guests}
            groups={groups}
            onAddGuest={handleAddGuest}
            onBulkAddGuests={handleBulkAddGuests}
            onDeleteGuest={handleDeleteGuest}
            onAddGroup={handleAddGroup}
            onDeleteGroup={handleDeleteGroup}
          />
        </div>

        {/* Bottom Realtime Stats Bar */}
        <StatsBar tables={tables} guests={guests} />

        {/* Seat Assignment Modal (Instant Click on any Seat) */}
        <SeatAssignModal
          isOpen={seatModal.isOpen}
          onClose={() => setSeatModal({ isOpen: false, tableId: null, seatIndex: null })}
          table={currentModalTable}
          seatIndex={seatModal.seatIndex}
          guests={guests}
          onAssignGuest={handleAssignGuestToSeat}
          onUnassignGuest={handleUnassignGuest}
        />
      </div>
      <DragOverlay modifiers={DRAG_OVERLAY_MODIFIERS} dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {draggedGuest ? <GuestChip guest={draggedGuest} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
