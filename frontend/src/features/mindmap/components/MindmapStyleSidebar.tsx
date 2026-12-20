'use client';

import React, { useEffect, useRef } from 'react';
import {
  Check,
  ChevronDown,
  FileText,
  ListTree,
  Palette,
  Star,
  SwatchBook,
  X,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  MAP_THEME_CONFIGS,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapInspectorTab,
  MindmapMapTheme,
  MindmapStructure,
  STRUCTURE_DIRECTION_OPTIONS,
  STRUCTURE_OPTIONS,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import {
  MindmapNodeMarkersPanel,
  MindmapNodeNotesPanel,
  MindmapNodeStylePanel,
} from './MindmapNodeInspector';
import { MindmapOutlineTree } from './MindmapOutlineTree';
import type { MindmapNodeMoveTarget, MindmapTreeModel } from '../utils/mindmap-tree.util';

interface StructureSvgPalette {
  rootFill: string;
  stroke: string;
  leafFill: string;
  leafStroke: string;
}

const STRUCTURE_SVG_RENDERERS: Record<
  MindmapStructure,
  (p: StructureSvgPalette) => React.ReactNode
> = {
  [MindmapStructure.MIND_MAP]: (p) => (
    <>
      <path
        d="M36 18 C25 18 22 8 14 8 M36 18 C25 18 22 28 14 28 M36 18 C47 18 50 8 58 8 M36 18 C47 18 50 28 58 28"
        stroke={p.stroke}
        strokeWidth="1.8"
      />
      <rect x="26" y="13" width="20" height="10" rx="3" fill={p.rootFill} />
      <rect x="3" y="4.5" width="13" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="3" y="25" width="13" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="56" y="4.5" width="13" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="56" y="25" width="13" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
    </>
  ),
  [MindmapStructure.TREE_CHART]: (p) => (
    <>
      <path
        d="M18 10 V31 M18 15 H28 M18 23 H28 M18 31 H28 M48 15 H63 M48 23 H58"
        stroke={p.stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="8" y="3" width="20" height="7" rx="2.5" fill={p.rootFill} />
      <rect x="28" y="12" width="20" height="5.5" rx="1.8" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="28" y="20" width="20" height="5.5" rx="1.8" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="28" y="28" width="20" height="5.5" rx="1.8" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
    </>
  ),
  [MindmapStructure.BUBBLE_MAP]: (p) => (
    <>
      <path
        d="M36 18 L36 6 M36 18 L52 11 M36 18 L49 28.5 M36 18 L23 28.5 M36 18 L20 11"
        stroke={p.stroke}
        strokeWidth="1.4"
      />
      <circle cx="36" cy="18" r="6.8" fill={p.rootFill} />
      <circle cx="36" cy="5.5" r="3.6" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.2" />
      <circle cx="53" cy="11" r="3.6" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.2" />
      <circle cx="49.5" cy="29" r="3.6" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.2" />
      <circle cx="22.5" cy="29" r="3.6" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.2" />
      <circle cx="19" cy="11" r="3.6" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.2" />
    </>
  ),
  [MindmapStructure.ORG_CHART]: (p) => (
    <>
      <path
        d="M36 11 V18 M14 18 H58 M14 18 V24 M36 18 V24 M58 18 V24"
        stroke={p.stroke}
        strokeWidth="1.6"
      />
      <rect x="26" y="3.5" width="20" height="7.5" rx="2.5" fill={p.rootFill} />
      <rect x="6" y="24" width="16" height="7" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="28" y="24" width="16" height="7" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="50" y="24" width="16" height="7" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
    </>
  ),
  [MindmapStructure.LOGIC_CHART]: (p) => (
    <>
      <path
        d="M22 18 C32 18 32 7 43 7 M22 18 H43 M22 18 C32 18 32 29 43 29"
        stroke={p.stroke}
        strokeWidth="1.7"
      />
      <rect x="5" y="13.5" width="18" height="9" rx="2.5" fill={p.rootFill} />
      <rect x="43" y="3.5" width="21" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="43" y="14.5" width="21" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="43" y="25.5" width="21" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
    </>
  ),
  [MindmapStructure.FISHBONE]: (p) => (
    <>
      <path
        d="M21 18 H65 M38 18 L28 7 M54 18 L44 7 M38 18 L28 29 M54 18 L44 29"
        stroke={p.stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="5" y="13.5" width="16" height="9" rx="2.5" fill={p.rootFill} />
      <rect x="20" y="3.5" width="12" height="5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
      <rect x="37" y="3.5" width="12" height="5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
      <rect x="20" y="27.5" width="12" height="5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
      <rect x="37" y="27.5" width="12" height="5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
    </>
  ),
  [MindmapStructure.TIMELINE]: (p) => (
    <>
      <path
        d="M19 18 H67 M31 18 V10 M46 18 V26 M60 18 V10"
        stroke={p.stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="4" y="13.5" width="15" height="9" rx="2.5" fill={p.rootFill} />
      <circle cx="31" cy="18" r="2.2" fill={p.rootFill} />
      <circle cx="46" cy="18" r="2.2" fill={p.rootFill} />
      <circle cx="60" cy="18" r="2.2" fill={p.rootFill} />
      <rect x="24" y="4" width="14" height="5.5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
      <rect x="39" y="26.5" width="14" height="5.5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
      <rect x="53" y="4" width="14" height="5.5" rx="1.5" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1" />
    </>
  ),
  [MindmapStructure.FREEFORM]: (p) => (
    <>
      <path
        d="M21 11 L47 9 M19 14 L32 25 M51 12 L42 25"
        stroke={p.stroke}
        strokeWidth="1.5"
        strokeDasharray="2.5 2"
        strokeLinecap="round"
      />
      <rect x="7" y="6" width="16" height="8" rx="2.5" fill={p.rootFill} />
      <rect x="46" y="4" width="16" height="7" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="27" y="23" width="17" height="7.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
      <rect x="52" y="21" width="13" height="6.5" rx="2" fill={p.leafFill} stroke={p.leafStroke} strokeWidth="1.1" />
    </>
  ),
};

function StructurePreviewSvg({ structure }: { structure: MindmapStructure }) {
  const renderer = STRUCTURE_SVG_RENDERERS[structure] ?? STRUCTURE_SVG_RENDERERS[MindmapStructure.MIND_MAP];
  return (
    <svg viewBox="0 0 72 36" className="h-7 w-13 shrink-0 text-slate-600" fill="none">
      {renderer({
        rootFill: 'currentColor',
        stroke: 'currentColor',
        leafFill: '#FFFFFF',
        leafStroke: 'currentColor',
      })}
    </svg>
  );
}

function ThemeThumbnailSvg({
  structure,
  colors,
  bg,
}: {
  structure: MindmapStructure;
  colors: readonly [string, string, string];
  bg: string;
}) {
  const renderer = STRUCTURE_SVG_RENDERERS[structure] ?? STRUCTURE_SVG_RENDERERS[MindmapStructure.MIND_MAP];
  return (
    <div style={{ backgroundColor: bg }} className="grid h-12 w-full place-items-center rounded-lg border border-slate-200/80 p-1">
      <svg viewBox="0 0 72 36" className="h-full w-full" fill="none">
        {renderer({
          rootFill: colors[0],
          stroke: colors[1],
          leafFill: colors[2],
          leafStroke: colors[1],
        })}
      </svg>
    </div>
  );
}

const BG_SWATCHES = ['#FFFFFF', '#FAF6EA', '#F1F5F9', '#EFF6FF', '#FEFCE8', '#1F2128'];

/** Sidebar nổi bên phải giống MindMeister: Kiểu bản đồ / Thuộc tính Node / Mục lục cây. */
export function MindmapStyleSidebar({
  activeTab,
  onChangeTab,
  structure,
  direction,
  mapTheme,
  balancedBranches,
  edgeStyle,
  customBgColor,
  showGrid,
  selectedNode,
  graph,
  tree,
  onUpdateGraphMeta,
  onUpdateNode,
  onAddChild,
  onDeleteNode,
  onMoveNode,
  onToggleCollapseNode,
  onUpdateEdge,
  onDeleteEdge,
  onSelectAndFocus,
  onOpenArticleInReader,
  onClose,
}: {
  activeTab: MindmapInspectorTab;
  onChangeTab: (tab: MindmapInspectorTab) => void;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  mapTheme: MindmapMapTheme;
  balancedBranches: boolean;
  edgeStyle: MindmapEdgeStyle;
  customBgColor?: string;
  showGrid: boolean;
  selectedNode: MindmapNode | null;
  graph: MindmapGraph;
  tree: MindmapTreeModel;
  onUpdateGraphMeta: (patch: Partial<MindmapGraph>) => void;
  onUpdateNode: (nodeId: string, patch: Partial<MindmapNode>) => void;
  onAddChild: (parentId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onMoveNode: (draggedId: string, target: MindmapNodeMoveTarget) => void;
  onToggleCollapseNode: (nodeId: string) => void;
  onUpdateEdge: (edgeId: string, label: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSelectAndFocus: (nodeId: string) => void;
  onOpenArticleInReader: (slug: string) => void;
  onClose: () => void;
}) {
  const [structOpen, setStructOpen] = React.useState(false);
  const structDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!structOpen) return undefined;
    const handleOutside = (e: MouseEvent) => {
      if (structDropdownRef.current && !structDropdownRef.current.contains(e.target as Node)) {
        setStructOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) setStructOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [structOpen]);
  const currentStruct = STRUCTURE_OPTIONS.find((s) => s.id === structure) ?? STRUCTURE_OPTIONS[0];
  const directionOptions = STRUCTURE_DIRECTION_OPTIONS[structure];
  const activeDirection = resolveEffectiveDirection(structure, direction);
  const showBalancedToggle =
    structure === MindmapStructure.MIND_MAP && activeDirection === MindmapDirection.BOTH;
  const nodeLevel = selectedNode ? tree.depthMap.get(selectedNode.id) ?? 1 : 1;

  const tabs: ReadonlyArray<{ id: MindmapInspectorTab; label: string; icon: typeof Palette }> = [
    { id: MindmapInspectorTab.NODE, label: 'Kiểu & Hình dáng Node', icon: Palette },
    { id: MindmapInspectorTab.MARKERS, label: 'Nhãn & Biểu tượng', icon: Star },
    { id: MindmapInspectorTab.STYLE, label: 'Chủ đề & Cấu trúc bản đồ', icon: SwatchBook },
    { id: MindmapInspectorTab.OUTLINE, label: 'Cấu trúc cây', icon: ListTree },
    { id: MindmapInspectorTab.NOTES, label: 'Ghi chú & Tư liệu HISGO', icon: FileText },
  ];
  const currentTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden print:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Bảng thiết kế Sơ đồ tư duy"
        className="absolute inset-y-0 right-0 z-40 flex h-full w-[min(320px,90vw)] shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl lg:static lg:z-auto lg:w-80 lg:shadow-sm print:hidden"
      >
      {/* Hàng Tab Icon trên cùng khớp bố cục MindMeister */}
      <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-2">
        <button
          type="button"
          onClick={onClose}
          title="Đóng bảng"
          className="grid size-8 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                aria-label={tab.label}
                onClick={() => onChangeTab(tab.id)}
                className={`grid size-8 place-items-center rounded-xl transition cursor-pointer ${
                  active
                    ? 'bg-[#F6E9EA] text-[#7A1F24] shadow-2xs'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Icon size={16} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {currentTabMeta.label}
      </div>

      {/* Nội dung Tab */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === MindmapInspectorTab.STYLE && (
          <div className="space-y-5 text-xs text-slate-700">
            {/* Bộ chọn Cấu trúc sơ đồ dạng Dropdown Popover nổi gọn như XMind */}
            <div className="space-y-2">
              <div ref={structDropdownRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={structOpen}
                  aria-label="Chọn cấu trúc sơ đồ"
                  onClick={() => setStructOpen((v) => !v)}
                  className={`flex w-full items-center justify-between rounded-xl border bg-white px-3 py-2 text-left transition cursor-pointer ${
                    structOpen
                      ? 'border-[#7A1F24] ring-2 ring-[#7A1F24]/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <StructurePreviewSvg structure={structure} />
                    <span className="truncate text-[13px] font-semibold text-slate-800">
                      {currentStruct.label}
                    </span>
                  </div>
                  <ChevronDown
                    size={15}
                    className={`shrink-0 text-slate-400 transition-transform ${structOpen ? 'rotate-180 text-[#7A1F24]' : ''}`}
                  />
                </button>

                {structOpen && (
                  <div
                    role="listbox"
                    aria-label="Danh sách cấu trúc sơ đồ"
                    className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                  >
                    {STRUCTURE_OPTIONS.map((opt) => {
                      const active = structure === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          title={opt.hint}
                          onClick={() => {
                            onUpdateGraphMeta({
                              structure: opt.id,
                              direction: resolveEffectiveDirection(opt.id, direction),
                            });
                            setStructOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#F6E9EA] text-[#7A1F24]'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <StructurePreviewSvg structure={opt.id} />
                            <span className={`truncate text-[13px] ${active ? 'font-bold' : 'font-medium'}`}>
                              {opt.label}
                            </span>
                          </div>
                          {active && <Check size={14} className="shrink-0 text-[#7A1F24]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {directionOptions.length > 0 && activeDirection && (
                <div className="flex items-center justify-between gap-3 pt-2">
                  <span className="font-medium text-slate-600">Hướng</span>
                  <select
                    aria-label="Hướng sơ đồ"
                    data-testid="mindmap-direction-select"
                    value={activeDirection}
                    onChange={(e) =>
                      onUpdateGraphMeta({ direction: e.target.value as MindmapDirection })
                    }
                    className="min-w-[144px] cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none transition hover:border-slate-300 focus:border-[#7A1F24]"
                  >
                    {directionOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Lưới Chủ đề (Themes) 3 cột như ảnh mẫu */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <span className="block font-bold text-slate-600">Chủ đề</span>
              <div className="grid grid-cols-3 gap-2">
                {Object.values(MAP_THEME_CONFIGS).map((cfg) => {
                  const active = mapTheme === cfg.id;
                  return (
                    <button
                      key={cfg.id}
                      type="button"
                      onClick={() => onUpdateGraphMeta({ mapTheme: cfg.id, customBgColor: undefined })}
                      title={cfg.label}
                      className={`group rounded-xl p-1 text-center transition cursor-pointer ${
                        active ? 'ring-2 ring-[#7A1F24] bg-[#F6E9EA]/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <ThemeThumbnailSvg
                        structure={structure}
                        colors={cfg.previewColors}
                        bg={cfg.canvasBg}
                      />
                      <span className="mt-1 line-clamp-2 block text-[10px] leading-tight font-medium text-slate-600">
                        {cfg.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Màu nền canvas */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-600">Nền</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 cursor-pointer">
                  <input
                    type="color"
                    value={customBgColor ?? MAP_THEME_CONFIGS[mapTheme].canvasBg}
                    onChange={(e) => onUpdateGraphMeta({ customBgColor: e.target.value })}
                    className="h-6 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateGraphMeta({ customBgColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`size-6 rounded-md border cursor-pointer ${
                      customBgColor === hex ? 'ring-2 ring-blue-500 border-blue-500' : 'border-slate-300'
                    }`}
                  />
                ))}
                {customBgColor && (
                  <button
                    type="button"
                    onClick={() => onUpdateGraphMeta({ customBgColor: undefined })}
                    className="text-[10.5px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Mặc định
                  </button>
                )}
              </div>
            </div>

            {/* Kiểu bản đồ: Cân bằng các nút chính (chỉ cho Sơ đồ tư duy 2 bên), Lưới, Đường nối */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <span className="block font-bold text-slate-600">Kiểu bản đồ</span>

              {showBalancedToggle && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-700 font-medium">Cân bằng các nút chính</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={balancedBranches}
                    onClick={() => onUpdateGraphMeta({ balancedBranches: !balancedBranches })}
                    className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                      balancedBranches ? 'bg-[#7A1F24]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block size-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                        balancedBranches ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </label>
              )}

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-slate-700 font-medium">Hiện lưới chấm căn</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showGrid}
                  onClick={() => onUpdateGraphMeta({ showGrid: !showGrid })}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                    showGrid ? 'bg-[#7A1F24]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block size-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                      showGrid ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </label>

              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-700">Kiểu đường nối</span>
                <select
                  value={edgeStyle}
                  onChange={(e) => onUpdateGraphMeta({ edgeStyle: e.target.value as MindmapEdgeStyle })}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none cursor-pointer"
                >
                  <option value={MindmapEdgeStyle.AUTO}>Mặc định sơ đồ</option>
                  <option value={MindmapEdgeStyle.BEZIER}>Đường cong mượt</option>
                  <option value={MindmapEdgeStyle.STEP}>Vuông góc</option>
                  <option value={MindmapEdgeStyle.STRAIGHT}>Thẳng</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === MindmapInspectorTab.NODE && (
          selectedNode ? (
            <MindmapNodeStylePanel
              node={selectedNode}
              structure={structure}
              isRoot={selectedNode.id === tree.rootId}
              isLevel1={nodeLevel === 1}
              onChange={(patch) => onUpdateNode(selectedNode.id, patch)}
              onAddChild={() => onAddChild(selectedNode.id)}
              onDelete={() => onDeleteNode(selectedNode.id)}
            />
          ) : (
            <div className="grid h-48 place-items-center text-center text-xs text-slate-400">
              Nhấp vào một node trên sơ đồ để tuỳ biến hình dáng, văn bản, nhánh và hình ảnh.
            </div>
          )
        )}

        {activeTab === MindmapInspectorTab.MARKERS && (
          selectedNode ? (
            <MindmapNodeMarkersPanel
              node={selectedNode}
              onChange={(patch) => onUpdateNode(selectedNode.id, patch)}
            />
          ) : (
            <div className="grid h-48 place-items-center text-center text-xs text-slate-400">
              Nhấp vào một node để gắn biểu tượng đánh dấu, niên đại và thẻ nhãn.
            </div>
          )
        )}

        {activeTab === MindmapInspectorTab.NOTES && (
          selectedNode ? (
            <MindmapNodeNotesPanel
              node={selectedNode}
              edges={graph.edges}
              nodeMap={tree.nodeMap}
              onChange={(patch) => onUpdateNode(selectedNode.id, patch)}
              onUpdateEdge={onUpdateEdge}
              onDeleteEdge={onDeleteEdge}
              onOpenArticleInReader={onOpenArticleInReader}
            />
          ) : (
            <div className="grid h-48 place-items-center text-center text-xs text-slate-400">
              Nhấp vào một node để soạn ghi chú chi tiết và đính kèm tư liệu HISGO.
            </div>
          )
        )}

        {activeTab === MindmapInspectorTab.OUTLINE && (
          <MindmapOutlineTree
            tree={tree}
            totalNodes={graph.nodes.length}
            selectedNodeId={selectedNode?.id ?? null}
            onSelect={onSelectAndFocus}
            onToggleCollapse={onToggleCollapseNode}
            onAddChild={onAddChild}
            onRenameNode={(nodeId, nextTitle) => onUpdateNode(nodeId, { title: nextTitle })}
            onMoveNode={onMoveNode}
          />
        )}
      </div>
      </aside>
    </>
  );
}
