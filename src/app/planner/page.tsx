'use client';

import React, { useState, useEffect } from 'react';
import {
  DndContext,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  pointerWithin,
} from '@dnd-kit/core';
import { TableData, GuestData, GroupData } from '@/types';
import { Canvas } from '@/components/Canvas';
import { LeftPanel } from '@/components/LeftPanel';
import { RightPanel } from '@/components/RightPanel';
import { StatsBar } from '@/components/StatsBar';
import { SeatAssignModal } from '@/components/SeatAssignModal';
import { exportToPDF } from '@/lib/export-pdf';
import { LogOut, Sparkles, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function PlannerPage() {
  const router = useRouter();

  // Core Data States
  const [tables, setTables] = useState<TableData[]>([]);
  const [guests, setGuests] = useState<GuestData[]>([]);
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  // 1. Initial load from PostgreSQL
  useEffect(() => {
    let cancelled = false;
    fetch('/api/layout')
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setTables(data.tables || []);
        setGuests(data.guests || []);
        setGroups(data.groups || []);
      })
      .catch((error) => console.error('Error loading layout:', error))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Save Progress to PostgreSQL
  const handleSaveProgress = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      const res = await fetch('/api/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tables, guests, groups }),
      });

      const rawText = await res.text();
      let data: { success?: boolean; error?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: rawText.slice(0, 120) };
      }

      if (res.ok && data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        alert(`Error al guardar: ${data.error || 'Error desconocido'}`);
      }
    } catch (error) {
      console.error('Error saving:', error);
      alert(`Error de conexión al guardar: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Export to PDF
  const handleExportPDF = async () => {
    setIsExportingPDF(true);
    try {
      await exportToPDF('canvas-capture-area', tables, guests);
    } catch (error) {
      console.error('PDF export error:', error);
      alert('Hubo un problema al exportar el PDF.');
    } finally {
      setIsExportingPDF(false);
    }
  };

  // 4. Logout
  const handleLogout = async () => {
    await fetch('/api/auth', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  };

  // --- Table Operations ---
  const handleAddRoundTable = () => {
    const newNumber = tables.length + 1;
    const newTable: TableData = {
      id: `table-round-${Date.now()}`,
      name: `Mesa ${newNumber}`,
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
      id: `table-rect-${Date.now()}`,
      name: `Mesa ${newNumber}`,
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
      id: `table-${Date.now()}`,
      name: `${table.name} (Copia)`,
      x: table.x + 60,
      y: table.y + 60,
    };
    setTables((prev) => [...prev, duplicated]);
    setSelectedTableId(duplicated.id);
  };

  const handleDeleteTable = (tableId: string) => {
    if (confirm('¿Eliminar esta mesa? Los invitados asignados volverán a estar libres.')) {
      setGuests((prev) =>
        prev.map((g) =>
          g.tableId === tableId ? { ...g, tableId: null, seatIndex: null } : g
        )
      );
      setTables((prev) => prev.filter((t) => t.id !== tableId));
      if (selectedTableId === tableId) setSelectedTableId(null);
    }
  };

  // --- Guest Operations ---
  const handleAddGuest = (name: string, groupId?: string) => {
    const newGuest: GuestData = {
      id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      id: `guest-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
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
    setGuests((prev) =>
      prev.map((g) =>
        g.id === guestId ? { ...g, tableId: null, seatIndex: null } : g
      )
    );
  };

  const handleAssignGuestToSeat = (guestId: string, tableId: string, seatIndex: number) => {
    setGuests((prev) =>
      prev.map((g) => {
        // If someone else is sitting here, unassign them
        if (g.tableId === tableId && g.seatIndex === seatIndex) {
          return { ...g, tableId: null, seatIndex: null };
        }
        // Assign this guest
        if (g.id === guestId) {
          return { ...g, tableId, seatIndex };
        }
        return g;
      })
    );
  };

  // --- Group Operations ---
  const handleAddGroup = (name: string, color: string) => {
    const newGroup: GroupData = {
      id: `group-${Date.now()}`,
      name,
      color,
    };
    setGroups((prev) => [...prev, newGroup]);
  };

  const handleDeleteGroup = (groupId: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setGuests((prev) =>
      prev.map((g) =>
        g.groupId === groupId ? { ...g, groupId: null, group: null } : g
      )
    );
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
  const handleDragEnd = (event: DragEndEvent) => {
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
          Cargando distribución de mesas...
        </span>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragEnd={handleDragEnd}
    >
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100">
        {/* Top Navbar */}
        <header className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold text-slate-800 tracking-tight flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-rose-500 fill-rose-500" />
              Organizador de Mesas de Boda
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleLogout}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 flex items-center gap-1.5 px-2.5 py-1 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </header>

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
            onDropGuest={handleAssignGuestToSeat}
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
    </DndContext>
  );
}
