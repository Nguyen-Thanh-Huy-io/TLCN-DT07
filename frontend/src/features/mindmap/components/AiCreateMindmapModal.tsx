'use client';

import React, { useState } from 'react';
import { Database, Globe, Loader2, Lock, Sparkles, X } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { AiGenerationLoadingOverlay } from '@/components/common/AiGenerationLoadingOverlay';
import { AiSourcePickerPanel } from '@/features/ai-sources/components/AiSourcePickerPanel';
import { AiSourceKind } from '@/features/ai-sources/constants/ai-source.constants';
import { useAiSourcePicker } from '@/features/ai-sources/hooks/useAiSourcePicker';
import {
  MindmapApplyMode,
  MindmapStructure,
  MindmapTemplateType,
} from '../constants/mindmap.constants';
import {
  MindmapApiService,
  MindmapDetailLevel,
  type MindmapDetail,
} from '../services/mindmap.service';

const MINDMAP_ALLOWED_SOURCES: ReadonlyArray<AiSourceKind> = [
  AiSourceKind.ARTICLE,
  AiSourceKind.LESSON,
  AiSourceKind.NOTE,
];

const AI_CREATE_MINDMAP_STEPS: readonly string[] = [
  'Phân tích chủ đề & tổng hợp sử liệu nguồn',
  'Xác định cấu trúc nhánh chính và quan hệ nhân quả',
  'Sắp xếp nút kiến thức, mốc niên đại & ghi chú chi tiết',
  'Khởi tạo sơ đồ & mở không gian Mindmap Studio',
];

const AUTO_STRUCTURE_VALUE = 'AUTO';

const CREATE_STRUCTURE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: AUTO_STRUCTURE_VALUE, label: 'Tự động nhận diện cấu trúc' },
  { value: MindmapStructure.MIND_MAP, label: 'Sơ đồ tư duy tỏa nhánh' },
  { value: MindmapStructure.TREE_CHART, label: 'Sơ đồ cây phân loại' },
  { value: MindmapStructure.FISHBONE, label: 'Sơ đồ xương cá (Nguyên nhân - Kết quả)' },
  { value: MindmapStructure.TIMELINE, label: 'Dòng thời gian' },
  { value: MindmapStructure.ORG_CHART, label: 'Sơ đồ tổ chức / Triều đình' },
  { value: MindmapStructure.LOGIC_CHART, label: 'Cây logic tiến trình chiến dịch' },
];

/** Hộp thoại khởi tạo nhanh sơ đồ tư duy mới bằng AI từ danh sách sơ đồ. */
export function AiCreateMindmapModal({
  onCreated,
  onClose,
}: {
  onCreated: (created: MindmapDetail) => void;
  onClose: () => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [selectedStructure, setSelectedStructure] = useState<string>(AUTO_STRUCTURE_VALUE);
  const [detailLevel, setDetailLevel] = useState<MindmapDetailLevel>(
    MindmapDetailLevel.DETAILED,
  );
  const [useGoogleSearch, setUseGoogleSearch] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sourcePicker = useAiSourcePicker({
    allowedKinds: MINDMAP_ALLOWED_SOURCES,
    initialKind: AiSourceKind.ARTICLE,
    hasTextInput: prompt.trim().length > 0,
  });

  const canCreate =
    !creating &&
    (prompt.trim().length > 0 || sourcePicker.selectedItems.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    setCreating(true);
    setError(null);
    try {
      const { articleIds, lessonIds, noteIds } = sourcePicker.selectedIds;
      const isAuto = selectedStructure === AUTO_STRUCTURE_VALUE;

      const created = await appToast.promise(
        (async () => {
          const preview = await MindmapApiService.generatePreview({
            ...(prompt.trim() ? { prompt: prompt.trim() } : {}),
            structure: isAuto
              ? undefined
              : (selectedStructure as MindmapStructure),
            autoDetectStructure: isAuto,
            detailLevel,
            useGoogleSearch,
            includeNotes: false,
            articleIds,
            lessonIds,
            noteIds,
            useRagExpansion: sourcePicker.useRagExpansion,
            applyMode: MindmapApplyMode.REPLACE_CANVAS,
          });

          return MindmapApiService.create({
            title: preview.title,
            ...(preview.periodLabel ? { periodLabel: preview.periodLabel } : {}),
            template: preview.template ?? MindmapTemplateType.SPIDER,
            graph: {
              ...preview.graph,
              ...(preview.structure ? { structure: preview.structure } : {}),
            },
          });
        })(),
        {
          loading: {
            title: 'AI đang phân tích & dựng sơ đồ mới...',
            message: 'Đang tổng hợp các nhánh kiến thức và mở Studio.',
          },
          success: (mm) => ({
            title: 'Tạo sơ đồ AI thành công',
            message: `Đã dựng "${mm.title}" và mở không gian Studio.`,
          }),
          error: (err) => ({
            title: 'Tạo sơ đồ AI thất bại',
            message: extractErrorMessage(err, 'Không thể tạo sơ đồ mới bằng AI.'),
          }),
        },
      );
      onCreated(created);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tạo sơ đồ mới bằng AI.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo sơ đồ tư duy mới bằng AI"
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border,#E2D5B8)] bg-[#FFFCF5] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border,#E2D5B8)] px-5 py-3.5">
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-base font-bold text-[var(--primary,#7A1F24)]">
            <Sparkles size={17} className="text-[var(--gold,#B8893F)]" />
            Tạo sơ đồ tư duy mới bằng AI
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {error}
            </p>
          )}

          <div className="space-y-1.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5">
            <label className="block space-y-1.5">
              <span className="font-bold text-stone-800">
                Chủ đề hoặc yêu cầu phân tích (tuỳ chọn nếu đã chọn tài liệu bên dưới)
              </span>
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={4000}
                placeholder="VD: Hệ thống hóa nguyên nhân thắng lợi và diễn biến Khởi nghĩa Lam Sơn…"
                className="w-full resize-none rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 p-2.5 text-xs font-medium outline-none focus:border-[var(--gold,#B8893F)]"
              />
            </label>
          </div>

          <AiSourcePickerPanel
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

          <div className="grid gap-3 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-bold text-stone-800">Cấu trúc sơ đồ</span>
              <select
                value={selectedStructure}
                onChange={(e) => setSelectedStructure(e.target.value)}
                className="w-full rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/35 px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--gold,#B8893F)] cursor-pointer"
              >
                {CREATE_STRUCTURE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="block font-bold text-stone-800">
                Mức độ chi tiết
              </span>
              <div className="flex gap-1.5 rounded-xl bg-[var(--bg-page,#F5EEDC)] p-1">
                <button
                  type="button"
                  onClick={() => setDetailLevel(MindmapDetailLevel.CONCISE)}
                  className={`flex-1 rounded-lg py-1.5 font-bold cursor-pointer ${
                    detailLevel === MindmapDetailLevel.CONCISE
                      ? 'bg-white text-[#7A1F24] shadow-2xs'
                      : 'text-stone-600'
                  }`}
                >
                  Tóm lược
                </button>
                <button
                  type="button"
                  onClick={() => setDetailLevel(MindmapDetailLevel.DETAILED)}
                  className={`flex-1 rounded-lg py-1.5 font-bold cursor-pointer ${
                    detailLevel === MindmapDetailLevel.DETAILED
                      ? 'bg-white text-[#7A1F24] shadow-2xs'
                      : 'text-stone-600'
                  }`}
                >
                  Toàn diện
                </button>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={sourcePicker.useRagExpansion}
              onClick={() =>
                sourcePicker.setUseRagExpansion(!sourcePicker.useRagExpansion)
              }
              className="flex items-center justify-between rounded-xl border border-[var(--border,#E2D5B8)] px-3 py-2 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 font-bold text-stone-700">
                {sourcePicker.useRagExpansion ? (
                  <Database size={13} className="text-[#B8893F]" />
                ) : (
                  <Lock size={13} className="text-emerald-700" />
                )}
                <span>Mở rộng kho HISGO RAG</span>
              </span>
              <span
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  sourcePicker.useRagExpansion ? 'bg-[#7A1F24]' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`inline-block size-3 transform rounded-full bg-white transition-transform ${
                    sourcePicker.useRagExpansion
                      ? 'translate-x-3.5'
                      : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={useGoogleSearch}
              onClick={() => setUseGoogleSearch((v) => !v)}
              className="flex items-center justify-between rounded-xl border border-[var(--border,#E2D5B8)] px-3 py-2 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 font-bold text-stone-700">
                <Globe size={13} className="text-blue-600" />
                <span>Google Search bổ trợ</span>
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

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border,#E2D5B8)] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={!canCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {creating ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Sparkles size={13} />
            )}
            Dựng sơ đồ & Mở Studio
          </button>
        </div>
      </form>

      <AiGenerationLoadingOverlay
        open={creating}
        badgeLabel="AI MINDMAP STUDIO"
        title="AI đang phân tích & dựng sơ đồ tư duy"
        subtitle="Các nhánh kiến thức lịch sử đang được AI sắp xếp tự động theo cấu trúc trực quan để bạn dễ ghi nhớ."
        steps={AI_CREATE_MINDMAP_STEPS}
      />
    </div>
  );
}
