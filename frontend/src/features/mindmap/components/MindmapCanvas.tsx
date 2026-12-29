'use client';

import React, { useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Sparkles, X } from 'lucide-react';
import { MindmapInspectorTab } from '../constants/mindmap.constants';
import { useMindmapCanvas } from '../hooks/useMindmapCanvas';
import type { MindmapDetail } from '../services/mindmap.service';
import { renameMindmapNode } from '../utils/mindmap-branch.util';
import { AiMindmapPromptModal } from './AiMindmapPromptModal';
import { ExportMindmapFlashcardsModal } from './ExportMindmapFlashcardsModal';
import { MindmapFlowStage } from './MindmapFlowStage';
import { MindmapGuidedStudySidebar } from './MindmapGuidedStudyBar';
import { MindmapLeftToolbar } from './MindmapLeftToolbar';
import { MindmapReferenceDrawer } from './MindmapReferenceDrawer';
import { MindmapStyleSidebar } from './MindmapStyleSidebar';
import { MindmapTopBar } from './MindmapTopBar';
import { ShareMindmapCommunityModal } from './ShareMindmapCommunityModal';

interface MindmapCanvasProps {
  initialMindmap: MindmapDetail;
  initialAiPrompt?: string | null;
  onBack: () => void;
}

/** Mindmap Studio toàn màn hình (lõi viewport bằng @xyflow/react). */
function MindmapCanvasInner({
  initialMindmap,
  initialAiPrompt = null,
  onBack,
}: MindmapCanvasProps) {
  const studioRef = useRef<HTMLDivElement>(null);
  const c = useMindmapCanvas({ initialMindmap, initialAiPrompt, studioRef });
  const { recallSession } = c;
  const [hasOpenedReader, setHasOpenedReader] = useState(c.readerOpen);
  if (c.readerOpen && !hasOpenedReader) {
    setHasOpenedReader(true);
  }

  return (
    <div
      ref={studioRef}
      data-fullscreen-studio="true"
      className="fixed inset-0 z-[70] flex h-[100dvh] flex-col bg-white text-slate-900"
    >
      <MindmapTopBar
        title={c.title}
        saveState={c.saveState}
        canUndo={c.history.canUndo && !recallSession.isStudyMode}
        canRedo={c.history.canRedo && !recallSession.isStudyMode}
        recallTriggerSlot={
          <button
            type="button"
            id="btn-mindmap-study-toggle"
            data-testid="btn-start-mindmap-study"
            onClick={() => {
              if (recallSession.isStudyMode) {
                recallSession.exitStudyMode();
                setTimeout(() => c.fitView(), 60);
              } else {
                c.setSidebarOpen(false);
                c.setReaderOpen(false);
                recallSession.startFullReview();
              }
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition cursor-pointer sm:px-3 ${
              recallSession.isStudyMode
                ? 'border-[#7A1F24] bg-[#7A1F24] text-white shadow-xs'
                : 'border-[#E6D5B8] bg-[#FDF9F2] text-[#7A1F24] hover:border-[#B8893F] hover:bg-[#FAF5E6]'
            }`}
          >
            <Sparkles size={13} className={recallSession.isStudyMode ? 'text-amber-200' : 'text-[#B8893F]'} />
            <span>{recallSession.isStudyMode ? 'Thoát ôn tập' : 'Ôn tập'}</span>
          </button>
        }
        readerOpen={c.readerOpen}
        sidebarOpen={c.sidebarOpen && !recallSession.isStudyMode}
        onBack={onBack}
        onTitleChange={(next) => {
          c.setTitle(next);
          c.scheduleSave(next, c.graph);
        }}
        onUndo={c.handleUndo}
        onRedo={c.handleRedo}
        onToggleReader={() => {
          if (c.readerOpen) c.setReaderOpen(false);
          else c.openReaderWithAutoFit();
        }}
        onToggleSidebar={c.handleToggleSidebar}
        onPrint={() => window.print()}
        onExportPng={() => void c.handleExportPng()}
        isExportingPng={c.isExportingPng}
        onExportFlashcards={() => c.setExportFlashcardsConfig({})}
        onShareToCommunity={() => c.setShareOpen(true)}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {hasOpenedReader && (
          <MindmapReferenceDrawer
            isOpen={c.readerOpen}
            requestedSource={c.requestedReaderSource}
            attachedArticles={c.attachedArticles}
            selectedNodeTitle={c.selectedNode?.title}
            onCreateBranchFromText={c.handleCreateBranchFromReader}
            onAppendToSelectedNote={c.handleAppendToSelectedNote}
            onClose={() => c.setReaderOpen(false)}
          />
        )}

        <div data-tour="mindmap-canvas-stage" className="relative flex-1 overflow-hidden">
          <MindmapFlowStage
            activeGraph={c.activeGraph}
            tree={c.tree}
            layout={c.layout}
            structure={c.structure}
            direction={c.direction}
            theme={c.theme}
            canvasBg={c.canvasBg}
            showGrid={c.showGrid}
            toolMode={c.toolMode}
            selectedNodeId={c.selectedNodeId}
            editingNodeId={c.editingNodeId}
            linkFromId={c.linkFromId}
            dropTargetId={c.dropTargetId}
            isStudyMode={recallSession.isStudyMode}
            nodeMasks={recallSession.nodeMasks}
            registerNodeRef={c.registerNodeRef}
            onViewportZoomChange={c.setZoom}
            onUserViewportInteraction={c.handleUserViewportInteraction}
            onDropTargetChange={c.setDropTargetId}
            onFreeNodeMove={c.handleFreeNodeMove}
            onMoveNode={c.handleMoveNode}
            onDeleteCrossLink={c.handleDeleteCrossLink}
            onNodeClick={c.handleNodeClick}
            onNodeDoubleClick={c.handleNodeDoubleClick}
            onChangeTitle={(nodeId, nextTitle) => {
              c.commitGraph((current) => renameMindmapNode(current, nodeId, nextTitle));
            }}
            onStopEditing={() => c.setEditingNodeId(null)}
            onAddChild={c.handleAddChild}
            onAddSibling={c.handleAddSibling}
            onDeleteNode={c.handleDeleteNode}
            onToggleCollapse={c.handleToggleCollapseNode}
            onChangeNote={(nodeId, note) => c.updateNode(nodeId, { note })}
            onOpenInspector={(nodeId, tab) => {
              c.setSelectedNodeId(nodeId);
              c.setActiveTab(tab);
              c.handleSetCopilotOpen(false);
              c.setSidebarOpen(true);
            }}
            onToggleLink={(nodeId) => c.setLinkFromId((prev) => (prev === nodeId ? null : nodeId))}
            onOpenArticleInReader={c.openArticleInReader}
          />

          <MindmapLeftToolbar
            toolMode={c.toolMode}
            isFullscreen={c.isFullscreen}
            outlineOpen={c.sidebarOpen && c.activeTab === MindmapInspectorTab.OUTLINE && !recallSession.isStudyMode}
            zoom={c.zoom}
            onChangeToolMode={c.setToolMode}
            onToggleOutline={recallSession.isStudyMode ? undefined : c.handleToggleOutline}
            onFitView={c.fitView}
            onArrange={recallSession.isStudyMode ? undefined : c.handleArrange}
            onCenterRoot={() => c.tree.rootId && c.centerOnNode(c.tree.rootId)}
            onZoomIn={() => {
              void c.reactFlow.zoomIn({ duration: 180 });
            }}
            onZoomOut={() => {
              void c.reactFlow.zoomOut({ duration: 180 });
            }}
            onResetZoom={() => {
              void c.reactFlow.zoomTo(1, { duration: 180 });
            }}
            onToggleFullscreen={() => void c.toggleFullscreen()}
          />

          {!recallSession.isStudyMode && (
            <AiMindmapPromptModal
              open={c.copilotOpen}
              onOpenChange={c.handleSetCopilotOpen}
              initialPrompt={initialAiPrompt ?? undefined}
              structure={c.structure}
              existingGraph={c.graph}
              selectedNodeId={c.selectedNodeId}
              onApply={c.handleAiApply}
            />
          )}

          {c.linkFromId && (
            <div className="absolute top-3 left-1/2 z-30 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-full border border-blue-200 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-sm sm:top-4 sm:gap-2.5 sm:px-4 sm:py-2 animate-in fade-in slide-in-from-top-2">
              <span className="flex h-2 w-2 shrink-0 rounded-full bg-blue-500 animate-ping" />
              <span className="truncate text-[11px] font-semibold text-slate-800 sm:text-xs">
                Đang chọn node đích để nối dây liên kết
              </span>
              <kbd className="hidden sm:inline-block rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                Esc
              </kbd>
              <button
                type="button"
                onClick={() => c.setLinkFromId(null)}
                className="ml-1 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                title="Hủy nối dây (Esc)"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {recallSession.isStudyMode ? (
          <MindmapGuidedStudySidebar
            context={recallSession.dockContext}
            onReveal={recallSession.revealCurrent}
            onRate={recallSession.rateCurrent}
            onRestartFull={recallSession.startFullReview}
            onStartWeak={recallSession.startWeakReview}
            onExportWeakFlashcards={() => {
              const weakNodes = recallSession.dockContext.weakNodes;
              const cleanTitle = c.title.trim() || 'Sơ đồ tư duy';
              c.setExportFlashcardsConfig({
                targetNodeIds: new Set(weakNodes.map((w) => w.node.id)),
                defaultDeckTitle: `Ôn nút yếu: ${cleanTitle}`,
                subtitle: `Đã lọc sẵn ${weakNodes.length} nhánh bạn chấm Quên / Khó.`,
              });
            }}
            onFocusNode={(nodeId) => c.centerOnNode(nodeId)}
            onExit={() => {
              recallSession.exitStudyMode();
              setTimeout(() => c.fitView(), 60);
            }}
          />
        ) : (
          c.sidebarOpen && (
            <MindmapStyleSidebar
              activeTab={c.activeTab}
              onChangeTab={c.setActiveTab}
              structure={c.structure}
              direction={c.direction}
              mapTheme={c.theme.id}
              balancedBranches={c.balancedBranches}
              edgeStyle={c.edgeStyle}
              customBgColor={c.graph.customBgColor}
              showGrid={c.showGrid}
              selectedNode={c.selectedNode}
              graph={c.graph}
              tree={c.tree}
              onUpdateGraphMeta={c.handleUpdateGraphMeta}
              onUpdateNode={c.updateNode}
              onAddChild={c.handleAddChild}
              onDeleteNode={c.handleDeleteNode}
              onMoveNode={c.handleMoveNode}
              onToggleCollapseNode={c.handleToggleCollapseNode}
              onUpdateEdge={(edgeId, label) =>
                c.commitGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.map((e) => (e.id === edgeId ? { ...e, label } : e)),
                }))
              }
              onDeleteEdge={(edgeId) =>
                c.commitGraph((prev) => ({
                  ...prev,
                  edges: prev.edges.filter((e) => e.id !== edgeId),
                }))
              }
              onSelectAndFocus={(id) => {
                c.setSelectedNodeId(id);
                c.centerOnNode(id);
              }}
              onOpenArticleInReader={c.openArticleInReader}
              onClose={() => c.setSidebarOpen(false)}
            />
          )
        )}
      </div>

      {c.shareOpen && (
        <ShareMindmapCommunityModal
          isOpen={c.shareOpen}
          mindmapTitle={c.title}
          periodLabel={c.periodLabel || null}
          graph={c.graph}
          tree={c.tree}
          layout={c.layout}
          onFlushSave={c.flushSaveNow}
          onClose={() => c.setShareOpen(false)}
        />
      )}

      {c.exportFlashcardsConfig && (
        <ExportMindmapFlashcardsModal
          isOpen
          mindmapTitle={c.title}
          graph={c.graph}
          tree={c.baseTree}
          targetNodeIds={c.exportFlashcardsConfig.targetNodeIds}
          defaultDeckTitle={c.exportFlashcardsConfig.defaultDeckTitle}
          subtitle={c.exportFlashcardsConfig.subtitle}
          onClose={() => c.setExportFlashcardsConfig(null)}
        />
      )}
    </div>
  );
}

export function MindmapCanvas(props: MindmapCanvasProps) {
  return (
    <ReactFlowProvider>
      <MindmapCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
