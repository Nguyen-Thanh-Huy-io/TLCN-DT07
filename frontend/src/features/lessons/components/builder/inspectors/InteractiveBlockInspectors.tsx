'use client';

import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Frame,
  ListVideo,
  MapPin,
  Maximize2,
  Plus,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import {
  INSPECTOR_SEG_BTN_ACTIVE,
  INSPECTOR_SEG_BTN_IDLE,
  INSPECTOR_SEG_GROUP_CLS,
  InspectorFieldRow,
  InspectorToggleSwitch,
} from '@/components/common/TextStyleControls';
import { generateQuizId } from '../../../types/editor.types';
import {
  ComparisonTableStudyMode,
  ImageFrameStyle,
  ImageInteractionMode,
  type ComparisonTableBlockData,
  type ImageBlockData,
  type LessonBlockItem,
  type VideoBlockData,
  type VideoChapterItem,
} from '../../../types/block-builder.types';
import {
  formatMediaTimestamp,
  isUploadedOrInteractiveImageBlock,
  isUploadedVideoBlock,
  parseMediaTimestamp,
  sortVideoChapters,
} from '../../../utils/interactive-media.strategy';

const IMAGE_MODE_OPTIONS: ReadonlyArray<{ id: ImageInteractionMode; label: string }> = [
  { id: ImageInteractionMode.STANDARD, label: 'Chuẩn' },
  { id: ImageInteractionMode.HOTSPOTS, label: 'Điểm nóng' },
  { id: ImageInteractionMode.BEFORE_AFTER, label: 'Xưa ⇄ Nay' },
];

const IMAGE_FRAME_OPTIONS: ReadonlyArray<{ id: ImageFrameStyle; label: string }> = [
  { id: ImageFrameStyle.CLEAN, label: 'Sáng gọn' },
  { id: ImageFrameStyle.ARCHIVE, label: 'Hồ sơ lưu trữ' },
  { id: ImageFrameStyle.MUSEUM, label: 'Khung bảo tàng tối' },
];

function InspectorTimestampInput({
  seconds,
  onChangeSeconds,
  ariaLabel,
}: {
  seconds: number;
  onChangeSeconds: (next: number) => void;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState(() => formatMediaTimestamp(seconds));

  return (
    <input
      type="text"
      value={draft}
      aria-label={ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const parsed = parseMediaTimestamp(draft);
        if (parsed !== null) {
          onChangeSeconds(parsed);
          setDraft(formatMediaTimestamp(parsed));
        } else {
          setDraft(formatMediaTimestamp(seconds));
        }
      }}
      placeholder="MM:SS"
      className="w-16 shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-center font-mono text-[11px] font-bold text-slate-800 focus:border-amber-600 focus:outline-none"
    />
  );
}

export function VideoBlockInspector({
  block,
  onUpdateBlock,
}: {
  block: VideoBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
}) {
  const isUploaded = isUploadedVideoBlock(block);
  const chapters = sortVideoChapters(block.chapters);
  const checkpointCount = block.checkpoints?.length ?? 0;

  if (!isUploaded) {
    return (
      <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600">
        Tải tệp video (.MP4, .WEBM) trực tiếp lên khối ở giữa để mở tính năng{' '}
        <strong className="text-slate-800">gắn câu hỏi theo giây</strong>,{' '}
        <strong className="text-slate-800">cắt đoạn phát</strong> và{' '}
        <strong className="text-slate-800">mục lục phân đoạn</strong>.
      </div>
    );
  }

  const updateVideo = (updates: Partial<VideoBlockData>) => onUpdateBlock(block.id, updates);

  const addChapter = () => {
    const lastSec = chapters.length > 0 ? chapters[chapters.length - 1].atSeconds + 15 : 0;
    const next: VideoChapterItem = {
      id: generateQuizId('ch'),
      atSeconds: lastSec,
      title: `Phần ${chapters.length + 1}`,
    };
    updateVideo({ chapters: sortVideoChapters([...chapters, next]) });
  };

  return (
    <div className="space-y-4" data-testid="video-inspector-panel">
      <div className="rounded-lg border border-amber-200/70 bg-amber-50/50 px-2.5 py-2 text-[11px] text-amber-950">
        Đang có <strong>{checkpointCount}</strong> mốc tương tác trên video. Thêm &amp; chỉnh mốc
        trực tiếp ngay dưới trình phát ở giữa.
      </div>

      {/* Cắt đoạn phát */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <Scissors className="h-3.5 w-3.5 text-[#7A1F24]" />
          <span>Cắt đoạn phát (tùy chọn)</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="block text-[11px] font-medium text-slate-600">Bắt đầu (giây)</span>
            <input
              type="number"
              min={0}
              value={block.startSeconds ?? ''}
              onChange={(e) =>
                updateVideo({
                  startSeconds: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
                })
              }
              placeholder="0"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] font-medium text-slate-600">Dừng tại (giây)</span>
            <input
              type="number"
              min={0}
              value={block.endSeconds ?? ''}
              onChange={(e) =>
                updateVideo({
                  endSeconds: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
                })
              }
              placeholder="Hết video"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* Mục lục phân đoạn */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <ListVideo className="h-3.5 w-3.5 text-[#7A1F24]" />
            <span>Mục lục ({chapters.length})</span>
          </span>
          <button
            type="button"
            onClick={addChapter}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#7A1F24] hover:bg-amber-50"
          >
            <Plus className="h-3 w-3" /> Thêm
          </button>
        </div>

        {chapters.length === 0 ? (
          <p className="m-0 text-[11px] text-slate-400">
            Chưa có mục lục. Thêm phân đoạn giúp người học nhảy nhanh đến từng phần của video.
          </p>
        ) : (
          <div className="space-y-1.5">
            {chapters.map((ch) => (
              <div key={ch.id} className="flex items-center gap-1.5">
                <InspectorTimestampInput
                  key={`${ch.id}-${ch.atSeconds}`}
                  seconds={ch.atSeconds}
                  ariaLabel="Thời điểm phân đoạn"
                  onChangeSeconds={(atSeconds) =>
                    updateVideo({
                      chapters: sortVideoChapters(
                        chapters.map((c) => (c.id === ch.id ? { ...c, atSeconds } : c)),
                      ),
                    })
                  }
                />
                <input
                  type="text"
                  value={ch.title}
                  onChange={(e) =>
                    updateVideo({
                      chapters: chapters.map((c) =>
                        c.id === ch.id ? { ...c, title: e.target.value } : c,
                      ),
                    })
                  }
                  placeholder="Tên phần..."
                  className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateVideo({ chapters: chapters.filter((c) => c.id !== ch.id) })}
                  aria-label="Xóa phân đoạn"
                  className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ImageBlockInspector({
  block,
  onUpdateBlock,
}: {
  block: ImageBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
}) {
  const isInteractive = isUploadedOrInteractiveImageBlock(block);
  if (!isInteractive) {
    return (
      <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600">
        Tải ảnh từ máy lên khối ở giữa để mở chế độ{' '}
        <strong className="text-slate-800">Ghim điểm nóng</strong>,{' '}
        <strong className="text-slate-800">So sánh Xưa ⇄ Nay</strong> và{' '}
        <strong className="text-slate-800">Khung bảo tàng</strong>.
      </div>
    );
  }

  const mode = block.interactionMode ?? ImageInteractionMode.STANDARD;
  const frameStyle = block.frameStyle ?? ImageFrameStyle.CLEAN;
  const enableLightbox = block.enableLightbox !== false;
  const updateImage = (updates: Partial<ImageBlockData>) => onUpdateBlock(block.id, updates);

  return (
    <div className="space-y-3.5" data-testid="image-inspector-panel">
      {/* Chế độ tương tác */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Chế độ hiển thị ảnh
        </span>
        <div className={`grid grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {IMAGE_MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateImage({ interactionMode: opt.id })}
                className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                  active ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {mode === ImageInteractionMode.HOTSPOTS && (
          <p className="m-0 flex items-center gap-1 text-[11px] text-amber-800">
            <MapPin className="h-3 w-3 shrink-0" /> Bấm trực tiếp lên ảnh ở giữa để đặt điểm ghim.
          </p>
        )}
        {mode === ImageInteractionMode.BEFORE_AFTER && (
          <p className="m-0 flex items-center gap-1 text-[11px] text-amber-800">
            <ArrowLeftRight className="h-3 w-3 shrink-0" /> Tải ảnh đối chiếu thứ 2 ngay dưới ảnh ở giữa.
          </p>
        )}
      </div>

      {/* Lightbox */}
      <div className="border-t border-slate-100 pt-3">
        <InspectorFieldRow label="Phóng to Lightbox">
          <div className="flex items-center gap-1.5">
            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
            <InspectorToggleSwitch
              ariaLabel="Kính lúp Lightbox"
              checked={enableLightbox}
              onChange={(next) => updateImage({ enableLightbox: next })}
            />
          </div>
        </InspectorFieldRow>
      </div>

      {/* Khung trình bày & Tư liệu */}
      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        <label className="block space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <Frame className="h-3 w-3 text-slate-400" /> Kiểu khung tư liệu
          </span>
          <select
            aria-label="Kiểu khung ảnh tư liệu"
            value={frameStyle}
            onChange={(e) => updateImage({ frameStyle: e.target.value as ImageFrameStyle })}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            {IMAGE_FRAME_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="block text-[11px] font-semibold text-slate-600">Niên đại ảnh</span>
          <input
            type="text"
            value={block.yearLabel ?? ''}
            onChange={(e) => updateImage({ yearLabel: e.target.value })}
            placeholder="VD: Tháng 5/1954"
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-[11px] font-semibold text-slate-600">Nguồn lưu trữ</span>
          <input
            type="text"
            value={block.credit ?? ''}
            onChange={(e) => updateImage({ credit: e.target.value })}
            placeholder="VD: TTXVN / Bảo tàng Lịch sử"
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
          />
        </label>
      </div>
    </div>
  );
}

export function ComparisonTableBlockInspector({
  block,
  onUpdateBlock,
}: {
  block: ComparisonTableBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
}) {
  const selfCheck = Boolean(block.enableSelfCheck);
  const highlightDiff = Boolean(block.highlightDifferences);
  const defaultMode = block.defaultStudyMode ?? ComparisonTableStudyMode.STANDARD;
  const updateTable = (updates: Partial<ComparisonTableBlockData>) =>
    onUpdateBlock(block.id, updates);

  return (
    <div className="space-y-3.5" data-testid="comparison-inspector-panel">
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-[#7A1F24]" />
          <span>Tương tác học tập</span>
        </div>

        <InspectorFieldRow label="Tự kiểm tra (Ẩn/Lật ô)">
          <InspectorToggleSwitch
            ariaLabel="Bật Tự kiểm tra (Ẩn/Lật ô)"
            checked={selfCheck}
            onChange={(next) =>
              updateTable({
                enableSelfCheck: next,
                defaultStudyMode: next
                  ? defaultMode
                  : ComparisonTableStudyMode.STANDARD,
              })
            }
          />
        </InspectorFieldRow>

        {selfCheck && (
          <div className="space-y-1 rounded-lg bg-slate-50 p-2">
            <span className="block text-[11px] font-medium text-slate-600">
              Mặc định khi người học mở bài
            </span>
            <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
              <button
                type="button"
                onClick={() =>
                  updateTable({ defaultStudyMode: ComparisonTableStudyMode.STANDARD })
                }
                className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                  defaultMode === ComparisonTableStudyMode.STANDARD
                    ? INSPECTOR_SEG_BTN_ACTIVE
                    : INSPECTOR_SEG_BTN_IDLE
                }`}
              >
                Đọc chuẩn
              </button>
              <button
                type="button"
                onClick={() =>
                  updateTable({ defaultStudyMode: ComparisonTableStudyMode.SELF_CHECK })
                }
                className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                  defaultMode === ComparisonTableStudyMode.SELF_CHECK
                    ? INSPECTOR_SEG_BTN_ACTIVE
                    : INSPECTOR_SEG_BTN_IDLE
                }`}
              >
                Tự kiểm tra ngay
              </button>
            </div>
          </div>
        )}

        <InspectorFieldRow label="Lọc & nổi bật khác biệt">
          <InspectorToggleSwitch
            ariaLabel="Lọc & nổi bật khác biệt"
            checked={highlightDiff}
            onChange={(next) => updateTable({ highlightDifferences: next })}
          />
        </InspectorFieldRow>

        {highlightDiff && (
          <p className="m-0 rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
            Mỗi dòng tiêu chí ở giữa giờ đã mở chọn nhãn <strong>Khác biệt / Tương đồng</strong> và
            ô ghi chú phân tích.
          </p>
        )}
      </div>
    </div>
  );
}
