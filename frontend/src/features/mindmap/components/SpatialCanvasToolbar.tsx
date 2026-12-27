'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  FocusExitPill,
  ISLAND_SHELL_CLS,
  SemAndCollapseControls,
  SPATIAL_TOOLBAR_CONSTANTS,
  TopActionCluster,
  TopSearchCluster,
  type SpatialCanvasToolbarProps,
} from './SpatialCanvasToolbarParts';

export { SPATIAL_TOOLBAR_CONSTANTS, type SpatialCanvasToolbarProps };

export function SpatialCanvasToolbar(props: SpatialCanvasToolbarProps) {
  const { focusMode = false, zoom, onZoomIn, onZoomOut, onResetView } = props;

  return (
    <>
      {focusMode ? (
        <FocusExitPill onExit={props.onToggleFocusMode} />
      ) : (
        <div
          aria-label="Thanh công cụ Sơ đồ Khái niệm"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-none absolute top-3 right-3.5 left-3.5 z-30 flex flex-wrap items-start justify-between gap-2.5"
        >
          <TopSearchCluster
            drawerOpen={props.drawerOpen}
            quickPrompt={props.quickPrompt}
            useGoogleSearch={props.useGoogleSearch}
            onQuickPromptChange={props.onQuickPromptChange}
            onSubmitNewRoot={props.onSubmitNewRoot}
            onToggleGoogleSearch={props.onToggleGoogleSearch}
          />
          <TopActionCluster
            drawerOpen={props.drawerOpen}
            hasReadyNodes={props.hasReadyNodes}
            exportingPng={props.exportingPng}
            savingMindmap={props.savingMindmap}
            isLoggedIn={props.isLoggedIn}
            confirmReset={props.confirmReset}
            onToggleDrawer={props.onToggleDrawer}
            onExportPng={props.onExportPng}
            onSaveStudio={props.onSaveStudio}
            onResetCanvasClick={props.onResetCanvasClick}
            onToggleFocusMode={props.onToggleFocusMode}
          />
        </div>
      )}

      <div
        data-tour="explore-view-dock"
        onPointerDown={(e) => e.stopPropagation()}
        className={`${ISLAND_SHELL_CLS} absolute bottom-3.5 left-1/2 z-30 max-w-[calc(100%-24px)] -translate-x-1/2 justify-center shadow-[0_8px_28px_rgba(40,20,10,0.12)]`}
      >
        <SemAndCollapseControls
          showSemLayer={props.showSemLayer}
          allCollapsed={props.allCollapsed}
          onToggleSemLayer={props.onToggleSemLayer}
          onToggleCollapseAll={props.onToggleCollapseAll}
          onAutoLayout={props.onAutoLayout}
        />

        <span className="h-5 w-px bg-[#E2D5B8]" />

        <div className="flex items-center rounded-xl border border-[#E2D5B8] bg-white/90 px-1 py-0.5 shadow-2xs">
          <button
            type="button"
            aria-label="Thu nhỏ Canvas"
            onClick={onZoomOut}
            className="cursor-pointer rounded-lg p-1 text-[#5C4632] transition-colors hover:bg-[#F5EEDC]"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            title={SPATIAL_TOOLBAR_CONSTANTS.ZOOM_RESET_TITLE}
            onClick={onResetView}
            className="min-w-[38px] cursor-pointer rounded-sm px-1 text-center font-mono text-[11px] font-bold text-[#14233F] hover:bg-[#F5EEDC]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Phóng to Canvas"
            onClick={onZoomIn}
            className="cursor-pointer rounded-lg p-1 text-[#5C4632] transition-colors hover:bg-[#F5EEDC]"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>
    </>
  );
}
