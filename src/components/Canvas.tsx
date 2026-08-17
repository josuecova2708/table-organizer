'use client';

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { TableData, GuestData } from '@/types';
import { RoundTable } from './RoundTable';
import { RectTable } from './RectTable';

interface CanvasProps {
  tables: TableData[];
  guests: GuestData[];
  selectedTableId: string | null;
  onSelectTable: (tableId: string | null) => void;
  onUpdateTable: (tableId: string, updated: Partial<TableData>) => void;
  onDuplicateTable: (table: TableData) => void;
  onDeleteTable: (tableId: string) => void;
  onClickChair: (tableId: string, seatIndex: number) => void;
  onDropGuest?: (guestId: string, tableId: string, seatIndex: number) => void;
  zoom: number;
  snapping: boolean;
  hideControls: boolean;
}

export function Canvas({
  tables,
  guests,
  selectedTableId,
  onSelectTable,
  onUpdateTable,
  onDuplicateTable,
  onDeleteTable,
  onClickChair,
  onDropGuest,
  zoom,
  snapping,
  hideControls,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  const [draggingTableId, setDraggingTableId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).id === 'canvas-grid-surface') {
      onSelectTable(null);
      setIsPanning(true);
      setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleTableMouseDown = (e: React.MouseEvent, table: TableData) => {
    e.stopPropagation();
    onSelectTable(table.id);
    setDraggingTableId(table.id);

    setDragOffset({
      x: e.clientX / zoom - table.x,
      y: e.clientY / zoom - table.y,
    });
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning) {
        setPan({
          x: e.clientX - startPan.x,
          y: e.clientY - startPan.y,
        });
        return;
      }

      if (draggingTableId) {
        let newX = e.clientX / zoom - dragOffset.x;
        let newY = e.clientY / zoom - dragOffset.y;

        if (snapping) {
          const gridSize = 20;
          newX = Math.round(newX / gridSize) * gridSize;
          newY = Math.round(newY / gridSize) * gridSize;
        }

        onUpdateTable(draggingTableId, { x: newX, y: newY });
      }
    },
    [isPanning, startPan, draggingTableId, zoom, dragOffset, snapping, onUpdateTable]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setDraggingTableId(null);
  }, []);

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      setIsPanning(false);
      setDraggingTableId(null);
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  return (
    <main
      ref={containerRef}
      id="canvas-capture-area"
      className="flex-1 h-full relative overflow-hidden bg-slate-50 cursor-default select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <div
        id="canvas-grid-surface"
        className="w-[5000px] h-[5000px] absolute canvas-grid transition-transform duration-75 origin-top-left"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          left: 0,
          top: 0,
        }}
      >
        {tables.map((table) => {
          const isSelected = !hideControls && selectedTableId === table.id;

          return (
            <div
              key={table.id}
              onMouseDown={(e) => handleTableMouseDown(e, table)}
              className="inline-block"
            >
              {table.type === 'ROUND' ? (
                <RoundTable
                  table={table}
                  guests={guests}
                  isSelected={isSelected}
                  onSelect={onSelectTable}
                  onUpdate={(updated) => onUpdateTable(table.id, updated)}
                  onDuplicate={onDuplicateTable}
                  onDelete={onDeleteTable}
                  onClickChair={onClickChair}
                  onDropGuest={onDropGuest}
                />
              ) : (
                <RectTable
                  table={table}
                  guests={guests}
                  isSelected={isSelected}
                  onSelect={onSelectTable}
                  onUpdate={(updated) => onUpdateTable(table.id, updated)}
                  onDuplicate={onDuplicateTable}
                  onDelete={onDeleteTable}
                  onClickChair={onClickChair}
                  onDropGuest={onDropGuest}
                />
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
