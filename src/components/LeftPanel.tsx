'use client';

import React from 'react';
import { Square, Circle, Save, FileDown, Magnet, ZoomIn, ZoomOut, RotateCcw, CheckCircle2, Loader2, Eye, EyeOff } from 'lucide-react';

interface LeftPanelProps {
  onAddRoundTable: () => void;
  onAddRectTable: () => void;
  onSaveProgress: () => void;
  onExportPDF: () => void;
  isSaving: boolean;
  saveSuccess: boolean;
  isExportingPDF: boolean;
  snapping: boolean;
  onToggleSnapping: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  hideControls: boolean;
  onToggleHideControls: () => void;
}

export function LeftPanel({
  onAddRoundTable,
  onAddRectTable,
  onSaveProgress,
  onExportPDF,
  isSaving,
  saveSuccess,
  isExportingPDF,
  snapping,
  onToggleSnapping,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  hideControls,
  onToggleHideControls,
}: LeftPanelProps) {
  return (
    <aside className="w-56 h-full bg-white border-r border-slate-200 flex flex-col justify-between shadow-xs z-10 select-none">
      <div className="p-4 space-y-6">
        {/* ADD TABLE */}
        <div className="space-y-2.5">
          <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Add Table
          </span>

          <div className="space-y-1.5">
            <button
              onClick={onAddRectTable}
              className="w-full py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-start gap-2.5 shadow-2xs transition-all active:scale-[0.99]"
            >
              <Square className="w-4 h-4 text-slate-500" />
              Rectangular
            </button>

            <button
              onClick={onAddRoundTable}
              className="w-full py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-start gap-2.5 shadow-2xs transition-all active:scale-[0.99]"
            >
              <Circle className="w-4 h-4 text-slate-500" />
              Round
            </button>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="space-y-2.5">
          <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Actions
          </span>

          <div className="space-y-2">
            {/* Hide Controls Toggle */}
            <button
              onClick={onToggleHideControls}
              className={`w-full py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-start gap-2.5 shadow-2xs transition-all ${
                hideControls
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {hideControls ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-slate-500" />}
              {hideControls ? 'Show Controls' : 'Hide Controls'}
            </button>

            {/* Save Progress Button */}
            <button
              onClick={onSaveProgress}
              disabled={isSaving}
              className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-75 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99]"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Guardando...
                </>
              ) : saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  ¡Guardado!
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Guardar Progreso
                </>
              )}
            </button>

            {/* Save as PDF Button (matches Red button from screenshot) */}
            <button
              onClick={onExportPDF}
              disabled={isExportingPDF}
              className="w-full py-2.5 px-3 bg-red-600 hover:bg-red-700 disabled:opacity-75 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99]"
            >
              {isExportingPDF ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generando PDF...
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  Save as PDF
                </>
              )}
            </button>

            {/* Snapping Toggle */}
            <button
              onClick={onToggleSnapping}
              className={`w-full py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                snapping
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <Magnet className={`w-3.5 h-3.5 ${snapping ? 'text-blue-600' : 'text-slate-400'}`} />
              Snapping {snapping ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM ZOOM CONTROLS (matches screenshot) */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-1 text-xs">
          <button
            onClick={onZoomOut}
            className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-md font-bold"
            title="Alejar (-)"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onResetZoom}
            className="flex-1 text-center font-bold text-slate-700 hover:text-blue-600 text-[11px]"
            title="Resetear zoom"
          >
            Zoom: {Math.round(zoom * 100)}%
          </button>

          <button
            onClick={onZoomIn}
            className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-md font-bold"
            title="Acercar (+)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
