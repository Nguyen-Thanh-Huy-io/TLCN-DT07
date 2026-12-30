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
import {
  DOCUMENT_DISPLAY_MODE_OPTIONS,
  FAQ_INITIAL_VISIBLE_OPTIONS,
  MEDIA_ASSET_KIND_OPTIONS,
  MEDIA_DISPLAY_LAYOUT_OPTIONS,
} from '../../../constants/lesson.constants';
import { LessonBlockType, generateQuizId } from '../../../types/editor.types';
import {
  ComparisonTableStudyMode,
  DocumentDisplayMode,
  ImageFrameStyle,
  ImageInteractionMode,
  ImageSourceKind,
  MediaAssetKind,
  MediaDisplayLayout,
  VideoSourceKind,
  type ComparisonTableBlockData,
  type FaqBlockData,
  type ImageBlockData,
  type LessonBlockItem,
  type MediaGalleryItem,
  type VideoBlockData,
  type VideoChapterItem,
} from '../../../types/block-builder.types';
import {
  formatMediaTimestamp,
  isMediaGalleryBlock,
  isUploadedVideoBlock,
  parseMediaTimestamp,
  resolveMediaAssetKind,
  sortVideoChapters,
} from '../../../utils/interactive-media.strategy';
import { resolveFaqInitialVisibleCount } from '../../../utils/faq-block.strategy';

enum MediaPresentationMode {
  SINGLE = 'SINGLE',
  GALLERY = 'GALLERY',
}

const MEDIA_PRESENTATION_OPTIONS: ReadonlyArray<{ id: MediaPresentationMode; label: string }> = [
  { id: MediaPresentationMode.SINGLE, label: 'Đơn' },
  { id: MediaPresentationMode.GALLERY, label: 'Bộ sưu tập' },
];

function MediaAxisSwitcher({
  presentation,
  activeKind,
  onSelectPresentation,
  onSelectKind,
}: {
  presentation: MediaPresentationMode;
  activeKind: MediaAssetKind;
  onSelectPresentation: (next: MediaPresentationMode) => void;
  onSelectKind: (next: MediaAssetKind) => void;
}) {
  return (
    <div className="space-y-3 border-b border-slate-100 pb-3">
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Hiển thị
        </span>
        <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {MEDIA_PRESENTATION_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectPresentation(opt.id)}
              className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                presentation === opt.id ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {presentation === MediaPresentationMode.SINGLE && (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Định dạng
          </span>
          <div className={`grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1`}>
            {MEDIA_ASSET_KIND_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelectKind(opt.value)}
                className={`grid h-7 cursor-pointer place-items-center rounded-md text-[11px] transition ${
                  activeKind === opt.value
                    ? 'bg-slate-900 font-bold text-white shadow-2xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SingleImageInspectorFields({
  block,
  updateImage,
}: {
  block: ImageBlockData;
  updateImage: (updates: Partial<ImageBlockData>) => void;
}) {
  const mode = block.interactionMode ?? ImageInteractionMode.STANDARD;
  const frameStyle = block.frameStyle ?? ImageFrameStyle.CLEAN;
  const enableLightbox = block.enableLightbox !== false;

  return (
    <>
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Chế độ ảnh
        </span>
        <div className={`grid grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {IMAGE_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => updateImage({ interactionMode: opt.id })}
              className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                mode === opt.id ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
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

      <div className="border-t border-slate-100 pt-3">
        <InspectorFieldRow label="Phóng to ảnh">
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

      <div className="border-t border-slate-100 pt-3">
        <label className="block space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <Frame className="h-3 w-3 text-slate-400" /> Khung ảnh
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
      </div>
    </>
  );
}

function SingleDocumentInspectorFields({
  block,
  updateImage,
}: {
  block: ImageBlockData;
  updateImage: (updates: Partial<ImageBlockData>) => void;
}) {
  const displayMode = block.documentDisplayMode ?? DocumentDisplayMode.CARD;
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
        Hiển thị tài liệu
      </span>
      <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
        {DOCUMENT_DISPLAY_MODE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => updateImage({ documentDisplayMode: opt.value })}
            className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
              displayMode === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {displayMode === DocumentDisplayMode.EMBED && (
        <p className="m-0 text-[10.5px] leading-snug text-amber-800">
          Khung xem trực tiếp phù hợp nhất với tệp PDF hoặc liên kết nhúng tài liệu.
        </p>
      )}
    </div>
  );
}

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

type GalleryLayoutKind =
  | MediaDisplayLayout.CAROUSEL
  | MediaDisplayLayout.STRIP
  | MediaDisplayLayout.GRID;

const GALLERY_LAYOUT_DESCRIPTION: Record<GalleryLayoutKind, string> = {
  [MediaDisplayLayout.CAROUSEL]:
    'Hiển thị 1 tư liệu kèm bộ đếm 1/N, nút phóng to và chú thích ngay bên dưới — gọn nhất trong cột hẹp.',
  [MediaDisplayLayout.STRIP]:
    'Hiển thị lần lượt từng tư liệu đơn kèm nút Trái/Phải, chấm chỉ mục và Lightbox phóng to (không thanh cuộn ngang).',
  [MediaDisplayLayout.GRID]:
    'Xếp đều các tư liệu dạng lưới nhiều cột để học sinh quan sát song song kèm chú thích.',
};

function resolveGalleryLayout(layout?: MediaDisplayLayout): GalleryLayoutKind {
  if (layout === MediaDisplayLayout.CAROUSEL) return MediaDisplayLayout.CAROUSEL;
  if (layout === MediaDisplayLayout.GRID) return MediaDisplayLayout.GRID;
  return MediaDisplayLayout.STRIP;
}

export function VideoBlockInspector({
  block,
  onUpdateBlock,
  isNestedChild = false,
}: {
  block: VideoBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  isNestedChild?: boolean;
}) {
  const isUploaded = isUploadedVideoBlock(block);
  const chapters = sortVideoChapters(block.chapters);
  const checkpointCount = block.checkpoints?.length ?? 0;

  const handleSelectPresentation = (next: MediaPresentationMode) => {
    if (next === MediaPresentationMode.SINGLE) return;
    const seed: MediaGalleryItem[] = block.src?.trim()
      ? [{ id: generateQuizId('media'), kind: MediaAssetKind.VIDEO, url: block.src, caption: block.caption }]
      : [];
    onUpdateBlock(block.id, {
      type: LessonBlockType.IMAGE,
      mediaLayout: isNestedChild ? MediaDisplayLayout.CAROUSEL : MediaDisplayLayout.STRIP,
      mediaItems: seed,
      galleryTitle: 'Ảnh & Video tư liệu',
    } as Partial<LessonBlockItem>);
  };

  const handleSelectKind = (nextKind: MediaAssetKind) => {
    if (nextKind === MediaAssetKind.VIDEO) return;
    onUpdateBlock(block.id, {
      type: LessonBlockType.IMAGE,
      mediaLayout: MediaDisplayLayout.SINGLE,
      mediaKind: nextKind,
      src: '',
      caption: block.caption,
      sourceType: ImageSourceKind.UPLOAD,
    } as Partial<LessonBlockItem>);
  };

  if (!isUploaded) {
    return (
      <div className="space-y-3" data-testid="video-inspector-panel">
        <MediaAxisSwitcher
          presentation={MediaPresentationMode.SINGLE}
          activeKind={MediaAssetKind.VIDEO}
          onSelectPresentation={handleSelectPresentation}
          onSelectKind={handleSelectKind}
        />
        <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600">
          Tải tệp video (.MP4, .WEBM) trực tiếp lên khối ở giữa để mở tính năng{' '}
          <strong className="text-slate-800">gắn câu hỏi theo giây</strong>,{' '}
          <strong className="text-slate-800">cắt đoạn phát</strong> và{' '}
          <strong className="text-slate-800">mục lục phân đoạn</strong>.
        </div>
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
      <MediaAxisSwitcher
        presentation={MediaPresentationMode.SINGLE}
        activeKind={MediaAssetKind.VIDEO}
        onSelectPresentation={handleSelectPresentation}
        onSelectKind={handleSelectKind}
      />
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
  isNestedChild = false,
}: {
  block: ImageBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  isNestedChild?: boolean;
}) {
  const isGallery = isMediaGalleryBlock(block);
  const mediaKind = resolveMediaAssetKind(block);
  const galleryLayout = resolveGalleryLayout(block.mediaLayout);
  const updateImage = (updates: Partial<ImageBlockData>) => onUpdateBlock(block.id, updates);

  const handleSelectPresentation = (next: MediaPresentationMode) => {
    if (next === MediaPresentationMode.SINGLE) {
      const firstItem = block.mediaItems?.[0];
      updateImage({
        mediaLayout: MediaDisplayLayout.SINGLE,
        src: block.src || firstItem?.url || '',
        mediaKind: block.src ? mediaKind : (firstItem?.kind ?? MediaAssetKind.IMAGE),
        mediaItems: [],
      });
      return;
    }
    const existingItems = Array.isArray(block.mediaItems) ? block.mediaItems : [];
    const seededItems =
      existingItems.length > 0
        ? existingItems
        : block.src?.trim()
          ? [
              {
                id: generateQuizId('media'),
                kind: mediaKind,
                url: block.src,
                caption: block.caption,
                credit: block.credit,
                yearLabel: block.yearLabel,
                fileName: block.fileName,
              },
            ]
          : [];
    updateImage({
      mediaLayout: isNestedChild ? MediaDisplayLayout.CAROUSEL : MediaDisplayLayout.STRIP,
      mediaItems: seededItems,
      galleryTitle: block.galleryTitle || (isNestedChild ? '' : 'Ảnh & Video tư liệu'),
    });
  };

  const handleSelectKind = (nextKind: MediaAssetKind) => {
    if (nextKind === MediaAssetKind.VIDEO) {
      const videoSrc =
        mediaKind === MediaAssetKind.VIDEO
          ? block.src
          : (block.mediaItems?.find((it) => it.kind === MediaAssetKind.VIDEO)?.url ?? '');
      onUpdateBlock(block.id, {
        type: LessonBlockType.VIDEO,
        src: videoSrc,
        sourceType:
          block.sourceType === ImageSourceKind.UPLOAD
            ? VideoSourceKind.UPLOAD
            : VideoSourceKind.URL,
        caption: block.caption,
      } as Partial<LessonBlockItem>);
      return;
    }
    updateImage({
      mediaLayout: MediaDisplayLayout.SINGLE,
      mediaKind: nextKind,
      ...(nextKind !== mediaKind ? { src: '', fileName: undefined } : {}),
    });
  };

  return (
    <div className="space-y-3.5" data-testid="image-inspector-panel">
      <MediaAxisSwitcher
        presentation={isGallery ? MediaPresentationMode.GALLERY : MediaPresentationMode.SINGLE}
        activeKind={mediaKind}
        onSelectPresentation={handleSelectPresentation}
        onSelectKind={handleSelectKind}
      />

      {isGallery ? (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Bố cục bộ sưu tập
            </span>
            <div className={`grid grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
              {MEDIA_DISPLAY_LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateImage({ mediaLayout: opt.value })}
                  className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                    galleryLayout === opt.value
                      ? INSPECTOR_SEG_BTN_ACTIVE
                      : INSPECTOR_SEG_BTN_IDLE
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <p className="m-0 rounded-lg border border-amber-200/70 bg-amber-50/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
            {GALLERY_LAYOUT_DESCRIPTION[galleryLayout]}
          </p>
        </div>
      ) : (
        <>
          {mediaKind === MediaAssetKind.IMAGE && (
            <SingleImageInspectorFields block={block} updateImage={updateImage} />
          )}
          {mediaKind === MediaAssetKind.DOCUMENT && (
            <SingleDocumentInspectorFields block={block} updateImage={updateImage} />
          )}

          <div className="border-t border-slate-100 pt-3">
            <label className="block space-y-1">
              <span className="block text-[11px] font-semibold text-slate-600">Nguồn / Ghi chú</span>
              <input
                type="text"
                value={
                  block.credit && block.yearLabel
                    ? `${block.credit} · ${block.yearLabel}`
                    : (block.credit ?? block.yearLabel ?? '')
                }
                onChange={(e) =>
                  updateImage({
                    credit: e.target.value,
                    yearLabel: undefined,
                  })
                }
                placeholder="VD: TTXVN · 05/1954"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>
        </>
      )}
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

export function FaqBlockInspector({
  block,
  onUpdateBlock,
}: {
  block: FaqBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
}) {
  const initialVisible = resolveFaqInitialVisibleCount(block.initialVisibleCount);
  const allowMultipleOpen = Boolean(block.allowMultipleOpen);
  const updateFaq = (updates: Partial<FaqBlockData>) => onUpdateBlock(block.id, updates);

  return (
    <div className="space-y-3.5" data-testid="faq-inspector-panel">
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Số câu hiện ban đầu
        </span>
        <div className={`grid grid-cols-4 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {FAQ_INITIAL_VISIBLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateFaq({ initialVisibleCount: opt.value })}
              className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                initialVisible === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-3">
        <InspectorFieldRow label="Cho mở nhiều câu cùng lúc">
          <InspectorToggleSwitch
            ariaLabel="Cho mở nhiều câu cùng lúc"
            checked={allowMultipleOpen}
            onChange={(next) => updateFaq({ allowMultipleOpen: next })}
          />
        </InspectorFieldRow>
      </div>

      <p className="m-0 rounded-lg border border-amber-200/70 bg-amber-50/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
        Mặc định các câu hỏi thu gọn để bài đọc thoáng; bấm vào câu hỏi sẽ xổ đáp án.
      </p>
    </div>
  );
}
