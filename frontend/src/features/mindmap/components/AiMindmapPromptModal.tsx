'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Database,
  FilePlus2,
  GitBranchPlus,
  Globe,
  Loader2,
  Lock,
  Paperclip,
  RefreshCw,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { AiGenerationLoadingOverlay } from '@/components/common/AiGenerationLoadingOverlay';
import { AiProvenanceBar } from '@/features/ai-sources/components/AiProvenanceBar';
import { AiSourcePickerPanel } from '@/features/ai-sources/components/AiSourcePickerPanel';
import { AiSourceKind } from '@/features/ai-sources/constants/ai-source.constants';
import { useAiSourcePicker } from '@/features/ai-sources/hooks/useAiSourcePicker';
import type { AiProvenanceSummary } from '@/features/ai-sources/services/ai-source.service';
import {
  MindmapApplyMode,
  MindmapShortcutKey,
  MindmapStructure,
} from '../constants/mindmap.constants';
import {
  MindmapApiService,
  MindmapDetailLevel,
  type GeneratedMindmapPreview,
  type MindmapGraph,
} from '../services/mindmap.service';

export interface AiMindmapApplyResult {
  title: string;
  periodLabel?: string;
  preview: GeneratedMindmapPreview;
}

const AUTO_STRUCTURE_VALUE = 'AUTO';

const MINDMAP_ALLOWED_SOURCES: ReadonlyArray<AiSourceKind> = [
  AiSourceKind.ARTICLE,
  AiSourceKind.LESSON,
  AiSourceKind.NOTE,
];

const AI_COPILOT_MINDMAP_STEPS: readonly string[] = [
  'Đọc ngữ cảnh sơ đồ hiện tại & yêu cầu của bạn',
  'Đối chiếu tài liệu nguồn và kho tri thức HISGO',
  'Sinh các nhánh kiến thức mới mạch lạc, không trùng lặp',
  'Cập nhật & căn chỉnh bố cục trực tiếp lên Canvas',
];

const DEFAULT_PLACEHOLDER_TITLES = new Set([
  'chủ đề mới',
  'chủ đề chính',
  'chủ đề trung tâm',
  'ý tưởng mới',
  'ghi chú nhanh',
]);

const STRUCTURE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: AUTO_STRUCTURE_VALUE, label: 'Tự động nhận diện cấu trúc' },
  { value: MindmapStructure.MIND_MAP, label: 'Sơ đồ tư duy' },
  { value: MindmapStructure.TREE_CHART, label: 'Sơ đồ cây' },
  { value: MindmapStructure.BUBBLE_MAP, label: 'Sơ đồ bong bóng' },
  { value: MindmapStructure.FISHBONE, label: 'Sơ đồ xương cá' },
  { value: MindmapStructure.TIMELINE, label: 'Dòng thời gian' },
  { value: MindmapStructure.ORG_CHART, label: 'Sơ đồ tổ chức' },
  { value: MindmapStructure.LOGIC_CHART, label: 'Cây logic ngang' },
];

const SUGGESTION_CHIPS: Record<string, string[]> = {
  AUTO: ['Khởi nghĩa Lam Sơn', 'Chiến dịch Điện Biên Phủ', 'Văn minh Đại Việt'],
  [MindmapStructure.TREE_CHART]: [
    'Phân loại thành tựu Văn minh Đại Việt',
    'Hệ thống các cuộc khởi nghĩa chống Bắc thuộc',
    'Phân loại các phong trào yêu nước đầu thế kỷ XX',
  ],
  [MindmapStructure.BUBBLE_MAP]: [
    'Đặc điểm nổi bật của Hào khí Đông A thời Trần',
    'Chân dung và tài năng Hoàng đế Quang Trung',
    'Đặc trưng văn hóa Đông Sơn thời Văn Lang - Âu Lạc',
  ],
  [MindmapStructure.FISHBONE]: [
    'Nguyên nhân thắng lợi Cách mạng tháng Tám',
    'Nguyên nhân sụp đổ Nhà Hồ',
    'Nguyên nhân bùng nổ CTTG thứ nhất',
  ],
  [MindmapStructure.TIMELINE]: [
    'Kháng chiến chống Mỹ (1954 - 1975)',
    'Chiến dịch Hồ Chí Minh 1975',
    'Các mốc thời gian Bắc thuộc',
  ],
  [MindmapStructure.ORG_CHART]: [
    'Bộ máy chính quyền thời Lê Thánh Tông',
    'Cơ cấu triều đình thời Trần',
    'Chính quyền Đàng Trong thời chúa Nguyễn',
  ],
  [MindmapStructure.LOGIC_CHART]: [
    'Chiến dịch Việt Bắc 1947',
    'Kế hoạch quân sự Nava 1953',
    'Phong trào Cần Vương',
  ],
  [MindmapStructure.MIND_MAP]: [
    'Tổng quan triều đại Tây Sơn',
    'Văn minh Văn Lang - Âu Lạc',
    'Khai phá phương Nam thế kỷ XVI - XVIII',
  ],
};

function AiMindmapApplyModeBar({
  applyMode,
  onChangeApplyMode,
  focusedNodeTitle,
}: {
  applyMode: MindmapApplyMode;
  onChangeApplyMode: (mode: MindmapApplyMode) => void;
  focusedNodeTitle?: string;
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px]">
      <span className="font-semibold text-slate-600">Đích áp dụng:</span>
      <button
        type="button"
        onClick={() => onChangeApplyMode(MindmapApplyMode.EXPAND_NODE)}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold transition cursor-pointer ${
          applyMode === MindmapApplyMode.EXPAND_NODE
            ? 'bg-[#7A1F24] text-white'
            : 'border border-slate-200 bg-white text-slate-700 hover:border-[#B8893F]'
        }`}
      >
        <GitBranchPlus size={11} />
        <span className="max-w-[200px] truncate">
          {focusedNodeTitle
            ? `Nối vào "${focusedNodeTitle}"`
            : 'Mở rộng sơ đồ hiện tại'}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChangeApplyMode(MindmapApplyMode.REPLACE_CANVAS)}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold transition cursor-pointer ${
          applyMode === MindmapApplyMode.REPLACE_CANVAS
            ? 'bg-[#7A1F24] text-white'
            : 'border border-slate-200 bg-white text-slate-700 hover:border-[#B8893F]'
        }`}
      >
        <RefreshCw size={11} />
        <span>Vẽ lại toàn bộ sơ đồ</span>
      </button>
    </div>
  );
}

function AiMindmapSettingsDrawer({
  autoDetectStructure,
  overrideStructure,
  onChangeAutoDetect,
  onChangeOverrideStructure,
  detailLevel,
  onChangeDetailLevel,
  useRagExpansion,
  onToggleRag,
  useGoogleSearch,
  onToggleGoogleSearch,
}: {
  autoDetectStructure: boolean;
  overrideStructure: MindmapStructure;
  onChangeAutoDetect: (auto: boolean) => void;
  onChangeOverrideStructure: (structure: MindmapStructure) => void;
  detailLevel: MindmapDetailLevel;
  onChangeDetailLevel: (level: MindmapDetailLevel) => void;
  useRagExpansion: boolean;
  onToggleRag: () => void;
  useGoogleSearch: boolean;
  onToggleGoogleSearch: () => void;
}) {
  return (
    <div className="mb-2.5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-800">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Kiểu cấu trúc sơ đồ
          </label>
          <select
            value={autoDetectStructure ? AUTO_STRUCTURE_VALUE : overrideStructure}
            onChange={(e) => {
              const val = e.target.value;
              if (val === AUTO_STRUCTURE_VALUE) {
                onChangeAutoDetect(true);
              } else {
                onChangeAutoDetect(false);
                onChangeOverrideStructure(val as MindmapStructure);
              }
            }}
            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 outline-none focus:border-[#7A1F24] cursor-pointer"
          >
            {STRUCTURE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Mức độ chi tiết
          </label>
          <div className="flex h-8 gap-1 rounded-lg bg-slate-200/70 p-0.5">
            <button
              type="button"
              onClick={() => onChangeDetailLevel(MindmapDetailLevel.CONCISE)}
              className={`flex-1 rounded-md text-xs transition cursor-pointer ${
                detailLevel === MindmapDetailLevel.CONCISE
                  ? 'bg-white font-semibold text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tóm lược
            </button>
            <button
              type="button"
              onClick={() => onChangeDetailLevel(MindmapDetailLevel.DETAILED)}
              className={`flex-1 rounded-md text-xs transition cursor-pointer ${
                detailLevel === MindmapDetailLevel.DETAILED
                  ? 'bg-white font-semibold text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Toàn diện
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          role="switch"
          aria-checked={useRagExpansion}
          onClick={onToggleRag}
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-slate-300 cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
            {useRagExpansion ? (
              <Database size={13} className="text-amber-600" />
            ) : (
              <Lock size={13} className="text-emerald-700" />
            )}
            <span>Mở rộng kho HISGO RAG</span>
          </span>
          <span
            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
              useRagExpansion ? 'bg-[#7A1F24]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block size-3 transform rounded-full bg-white transition-transform ${
                useRagExpansion ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={useGoogleSearch}
          onClick={onToggleGoogleSearch}
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-slate-300 cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[11px] font-medium text-slate-700">
            <Globe size={13} className="text-blue-600" />
            Google Search thời gian thực
          </span>
          <span
            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
              useGoogleSearch ? 'bg-[#7A1F24]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block size-3 transform rounded-full bg-white transition-transform ${
                useGoogleSearch ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * AI Sử Gia Copilot gọn nhẹ trên Canvas:
 * - Hỗ trợ nhập prompt HOẶC chỉ chọn đích danh Bài viết / Bài học / Ghi chú.
 * - Khi Canvas đã có nội dung, cho chọn rõ Nối nhánh vs Vẽ lại toàn bộ.
 * - Hiển thị thanh minh bạch nguồn đã tham chiếu sau khi sinh.
 */
export function AiMindmapPromptModal({
  open,
  onOpenChange,
  initialPrompt,
  structure,
  existingGraph,
  selectedNodeId,
  onApply,
}: {
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  initialPrompt?: string;
  structure: MindmapStructure;
  existingGraph?: MindmapGraph;
  selectedNodeId?: string | null;
  onApply: (result: AiMindmapApplyResult) => Promise<void> | void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };

  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  const [prevInitialPrompt, setPrevInitialPrompt] = useState(initialPrompt);
  if (initialPrompt !== prevInitialPrompt) {
    setPrevInitialPrompt(initialPrompt);
    if (initialPrompt?.trim()) {
      setPrompt(initialPrompt.trim());
    }
  }

  const [useGoogleSearch, setUseGoogleSearch] = useState(false);
  const [autoDetectStructure, setAutoDetectStructure] = useState(true);
  const [overrideStructure, setOverrideStructure] =
    useState<MindmapStructure>(structure);
  const [detailLevel, setDetailLevel] = useState<MindmapDetailLevel>(
    MindmapDetailLevel.DETAILED,
  );
  const [applyMode, setApplyMode] = useState<MindmapApplyMode>(
    MindmapApplyMode.EXPAND_NODE,
  );
  const [showSettings, setShowSettings] = useState(false);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastProvenance, setLastProvenance] =
    useState<AiProvenanceSummary | null>(null);

  const hasPrompt = prompt.trim().length > 0;
  const sourcePicker = useAiSourcePicker({
    allowedKinds: MINDMAP_ALLOWED_SOURCES,
    initialKind: AiSourceKind.ARTICLE,
    hasTextInput: hasPrompt,
    enabled: isOpen && showSourcePicker,
  });

  const isBlankCanvas = useMemo(() => {
    const nodes = existingGraph?.nodes ?? [];
    return !nodes.some(
      (n) => !DEFAULT_PLACEHOLDER_TITLES.has(n.title.trim().toLowerCase()),
    );
  }, [existingGraph]);

  const focusedNode = useMemo(() => {
    if (!selectedNodeId || !existingGraph?.nodes) return null;
    return existingGraph.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [existingGraph, selectedNodeId]);

  const activeChips = useMemo(() => {
    const list = autoDetectStructure
      ? SUGGESTION_CHIPS.AUTO
      : (SUGGESTION_CHIPS[overrideStructure] ?? SUGGESTION_CHIPS.AUTO);
    return list.slice(0, 3);
  }, [autoDetectStructure, overrideStructure]);

  const canSubmit = hasPrompt || sourcePicker.selectedItems.length > 0;
  const hasCustomConfig =
    useGoogleSearch ||
    !autoDetectStructure ||
    detailLevel === MindmapDetailLevel.CONCISE ||
    !sourcePicker.useRagExpansion;

  const handleGenerate = async (customPrompt?: string) => {
    const textToRun = (customPrompt ?? prompt).trim();
    if (generating || (!textToRun && sourcePicker.selectedItems.length === 0)) {
      return;
    }

    setGenerating(true);
    setError(null);
    try {
      const { articleIds, lessonIds, noteIds } = sourcePicker.selectedIds;
      const effectiveApplyMode = isBlankCanvas
        ? MindmapApplyMode.REPLACE_CANVAS
        : applyMode;

      const preview = await MindmapApiService.generatePreview({
        ...(textToRun ? { prompt: textToRun } : {}),
        structure: autoDetectStructure ? undefined : overrideStructure,
        autoDetectStructure,
        useGoogleSearch,
        detailLevel,
        includeNotes: false,
        articleIds,
        lessonIds,
        noteIds,
        useRagExpansion: sourcePicker.useRagExpansion,
        applyMode: effectiveApplyMode,
        ...(existingGraph &&
        effectiveApplyMode === MindmapApplyMode.EXPAND_NODE
          ? { existingGraph }
          : {}),
        ...(selectedNodeId &&
        effectiveApplyMode === MindmapApplyMode.EXPAND_NODE
          ? { selectedNodeId }
          : {}),
      });

      await onApply({
        title: preview.title,
        periodLabel: preview.periodLabel,
        preview,
      });

      setLastProvenance(preview.provenance ?? null);
      setShowSourcePicker(false);
      appToast.success(
        'AI đã dựng xong sơ đồ tư duy',
        preview.provenance?.strictSourceMode
          ? `Đã tổng hợp bám sát ${preview.provenance.sources.length} tài liệu bạn chọn.`
          : `Đã áp dụng ${preview.graph.nodes.length} nút kiến thức lên Canvas.`,
      );

      if (!customPrompt) {
        setPrompt('');
      }
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Không thể phân tích nội dung để dựng sơ đồ tư duy.',
        ),
      );
    } finally {
      setGenerating(false);
    }
  };

  const resolvePromptPlaceholder = () => {
    if (sourcePicker.selectedItems.length > 0) {
      return `Ghi chú yêu cầu thêm cho ${sourcePicker.selectedItems.length} tài liệu đã chọn (hoặc bấm Gửi ngay)…`;
    }
    if (
      focusedNode &&
      applyMode === MindmapApplyMode.EXPAND_NODE &&
      !isBlankCanvas
    ) {
      return `Yêu cầu AI mở rộng nhánh "${focusedNode.title}"…`;
    }
    return 'Nhập chủ đề lịch sử hoặc đính kèm tài liệu để AI dựng sơ đồ…';
  };

  if (!isOpen) {
    return (
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-30 max-w-[calc(100%-24px)] -translate-x-1/2 sm:bottom-4 print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-md backdrop-blur-md transition hover:border-[#B8893F] hover:text-[#7A1F24] cursor-pointer sm:px-4"
        >
          <Sparkles size={14} className="shrink-0 text-[#7A1F24]" />
          <span>AI Sử Gia Copilot</span>
          <ChevronUp size={14} className="shrink-0 text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-slate-900/20 sm:hidden print:hidden"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div className="pointer-events-auto absolute inset-x-2.5 bottom-2.5 z-40 max-w-2xl sm:bottom-4 sm:left-1/2 sm:right-auto sm:w-[calc(100%-120px)] sm:-translate-x-1/2 print:hidden">
        <div className="max-h-[72dvh] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-2.5 shadow-xl backdrop-blur-md sm:max-h-none sm:overflow-visible sm:px-4 sm:py-3">
          {/* Header gọn 1 dòng */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-[#7A1F24] text-white">
                <Sparkles size={12} />
              </span>
              <h3 className="truncate text-xs font-bold text-slate-800 sm:text-[13px]">
                AI Sử Gia Copilot
              </h3>
              {useGoogleSearch && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                  <Globe size={10} /> Google ON
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowSourcePicker((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition cursor-pointer ${
                  showSourcePicker || sourcePicker.selectedItems.length > 0
                    ? 'bg-[#FFF9EC] text-[#7A1F24] border border-[#D4AE67]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Paperclip size={13} />
                <span className="sm:hidden">
                  Tài liệu
                  {sourcePicker.selectedItems.length > 0
                    ? ` (${sourcePicker.selectedItems.length})`
                    : ''}
                </span>
                <span className="hidden sm:inline">
                  Đính kèm tài liệu
                  {sourcePicker.selectedItems.length > 0
                    ? ` (${sourcePicker.selectedItems.length})`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition cursor-pointer ${
                  showSettings || hasCustomConfig
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Settings2 size={13} />
                <span className="hidden sm:inline">Cấu hình AI</span>
                <span className="sm:hidden">Cấu hình</span>
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Thu gọn AI Copilot"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <ChevronDown size={15} />
              </button>
            </div>
          </div>

        {/* Chế độ áp dụng khi Canvas đã có nội dung */}
        {!isBlankCanvas && (
          <AiMindmapApplyModeBar
            applyMode={applyMode}
            onChangeApplyMode={setApplyMode}
            focusedNodeTitle={focusedNode?.title}
          />
        )}

        {/* Bộ chọn tài liệu đích danh (Ẩn gọn, bấm nút Đính kèm tài liệu để mở) */}
        {showSourcePicker && (
          <div className="mb-2.5">
            <AiSourcePickerPanel
              compact
              allowedKinds={MINDMAP_ALLOWED_SOURCES}
              activeKind={sourcePicker.activeKind}
              onChangeKind={sourcePicker.setActiveKind}
              searchQuery={sourcePicker.searchQuery}
              onSearchQueryChange={sourcePicker.setSearchQuery}
              onlySaved={sourcePicker.onlySaved}
              onOnlySavedChange={sourcePicker.setOnlySaved}
              items={sourcePicker.items}
              loading={sourcePicker.loading}
              loadError={sourcePicker.loadError}
              selectedItems={sourcePicker.selectedItems}
              onToggleItem={sourcePicker.toggleItem}
              onRemoveItem={sourcePicker.removeItem}
              onClearAll={sourcePicker.clearAll}
            />
          </div>
        )}

        {/* Bảng Cấu hình AI nâng cao (Ẩn mặc định) */}
        {showSettings && (
          <AiMindmapSettingsDrawer
            autoDetectStructure={autoDetectStructure}
            overrideStructure={overrideStructure}
            onChangeAutoDetect={setAutoDetectStructure}
            onChangeOverrideStructure={setOverrideStructure}
            detailLevel={detailLevel}
            onChangeDetailLevel={setDetailLevel}
            useRagExpansion={sourcePicker.useRagExpansion}
            onToggleRag={() =>
              sourcePicker.setUseRagExpansion(!sourcePicker.useRagExpansion)
            }
            useGoogleSearch={useGoogleSearch}
            onToggleGoogleSearch={() => setUseGoogleSearch((v) => !v)}
          />
        )}

        {lastProvenance && (
          <div className="mb-2">
            <AiProvenanceBar provenance={lastProvenance} compact />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800"
          >
            {error}
          </p>
        )}

        {/* Ô nhập Prompt — có thể bỏ trống nếu đã đính kèm tài liệu */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerate();
          }}
        >
          <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 transition focus-within:border-[#7A1F24] focus-within:ring-2 focus-within:ring-[#7A1F24]/15">
            <textarea
              rows={1}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === MindmapShortcutKey.ENTER && !e.shiftKey) {
                  e.preventDefault();
                  void handleGenerate();
                }
              }}
              maxLength={4000}
              placeholder={resolvePromptPlaceholder()}
              className="max-h-24 w-full flex-1 resize-none overflow-y-auto bg-transparent text-xs sm:text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 outline-none"
            />

            <button
              type="submit"
              disabled={generating || !canSubmit}
              aria-label="Gửi yêu cầu dựng sơ đồ"
              title="Nhấn Enter để gửi"
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#7A1F24] text-white transition hover:bg-[#5E161A] disabled:opacity-35 cursor-pointer"
            >
              {generating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ArrowUp size={15} />
              )}
            </button>
          </div>
        </form>

        {/* Gợi ý nhanh */}
        <div className="mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] sm:flex-wrap sm:overflow-visible sm:pb-0">
          {sourcePicker.selectedItems.length > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <FilePlus2 size={12} />
              Đã chọn {sourcePicker.selectedItems.length} tài liệu — có thể gửi ngay không cần gõ thêm.
            </span>
          ) : (
            <>
              <span className="shrink-0 font-medium text-slate-400">Gợi ý:</span>
              {activeChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    setPrompt(chip);
                    void handleGenerate(chip);
                  }}
                  className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-600 transition hover:border-[#B8893F] hover:bg-[#FAF5E6] hover:text-[#7A1F24] cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>

      <AiGenerationLoadingOverlay
        open={generating}
        badgeLabel="AI SỬ GIA COPILOT"
        title={
          isBlankCanvas || applyMode === MindmapApplyMode.REPLACE_CANVAS
            ? 'AI đang kiến tạo sơ đồ tư duy cho bạn'
            : 'AI đang mở rộng nhánh sơ đồ tư duy'
        }
        subtitle="Hệ thống AI đang phân tích sử liệu và tạo các nút kiến thức mới để áp dụng ngay lên Canvas."
        steps={AI_COPILOT_MINDMAP_STEPS}
      />
    </>
  );
}
