'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import {
  MEDIA_ASSET_KIND_LABEL,
  MEDIA_FILE_ACCEPT_ATTR,
} from '../../constants/lesson.constants';
import { generateQuizId } from '../../types/editor.types';
import {
  MediaAssetKind,
  type ImageBlockData,
  type MediaGalleryItem,
} from '../../types/block-builder.types';
import {
  detectMediaAssetKind,
  uploadMediaAssetFile,
} from '../../utils/interactive-media.strategy';

const UPLOADING_LABEL = 'Đang tải...';

const KIND_ICON_MAP: Record<MediaAssetKind, React.FC<{ className?: string }>> = {
  [MediaAssetKind.IMAGE]: ImageIcon,
  [MediaAssetKind.VIDEO]: Film,
  [MediaAssetKind.AUDIO]: Headphones,
  [MediaAssetKind.DOCUMENT]: FileText,
};

function formatCreditDraft(item: MediaGalleryItem): string {
  if (item.credit && item.yearLabel) return `${item.credit} · ${item.yearLabel}`;
  return item.credit ?? item.yearLabel ?? '';
}

function GalleryManagerItemRow({
  item,
  index,
  total,
  onPatch,
  onMove,
  onRemove,
}: {
  item: MediaGalleryItem;
  index: number;
  total: number;
  onPatch: (patch: Partial<MediaGalleryItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const KindIcon = KIND_ICON_MAP[item.kind] ?? ImageIcon;
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3">
      <div className="relative h-20 w-full sm:w-28 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-white grid place-items-center">
        {item.kind === MediaAssetKind.IMAGE ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.url}
            alt={item.caption || item.title || ''}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-stone-600">
            <KindIcon className="h-5 w-5 text-[#7A1F24]" />
            <span className="text-[10px] font-bold">{MEDIA_ASSET_KIND_LABEL[item.kind]}</span>
          </div>
        )}
        <span className="absolute left-1.5 top-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
          #{index + 1}
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <input
          type="text"
          value={item.caption ?? item.title ?? ''}
          onChange={(e) => onPatch({ caption: e.target.value, title: e.target.value })}
          placeholder="Chú thích / tiêu đề tư liệu..."
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800 focus:border-stone-500 focus:outline-none"
        />
        <input
          type="text"
          value={formatCreditDraft(item)}
          onChange={(e) => onPatch({ credit: e.target.value, yearLabel: undefined })}
          placeholder="Nguồn / Ghi chú (VD: TTXVN · 1954)"
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-[11px] text-stone-700 focus:border-stone-500 focus:outline-none"
        />
      </div>

      <div className="flex sm:flex-col items-center justify-end gap-1 shrink-0">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          aria-label="Chuyển lên trước"
          className="grid size-7 cursor-pointer place-items-center rounded-md border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 disabled:opacity-35"
        >
          <ArrowLeft size={13} />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          aria-label="Chuyển ra sau"
          className="grid size-7 cursor-pointer place-items-center rounded-md border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 disabled:opacity-35"
        >
          <ArrowRight size={13} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Xóa tư liệu"
          className="grid size-7 cursor-pointer place-items-center rounded-md border border-stone-200 bg-white text-rose-600 hover:bg-rose-50"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

function MediaGalleryManagerModal({
  galleryTitle,
  items,
  uploading,
  error,
  urlDraft,
  onChangeTitle,
  onChangeUrlDraft,
  onAddByUrl,
  onTriggerUpload,
  onPatchItem,
  onMoveItem,
  onRemoveItem,
  onClose,
}: {
  galleryTitle: string;
  items: MediaGalleryItem[];
  uploading: boolean;
  error: string | null;
  urlDraft: string;
  onChangeTitle: (next: string) => void;
  onChangeUrlDraft: (next: string) => void;
  onAddByUrl: () => void;
  onTriggerUpload: () => void;
  onPatchItem: (id: string, patch: Partial<MediaGalleryItem>) => void;
  onMoveItem: (idx: number, dir: -1 | 1) => void;
  onRemoveItem: (id: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý bộ sưu tập tư liệu"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-3.5">
          <div>
            <h3 className="m-0 text-sm font-bold text-stone-900">
              Quản lý bộ sưu tập ({items.length})
            </h3>
            <p className="m-0 text-[11px] text-stone-500">
              Chỉnh chú thích, nguồn lưu trữ và thứ tự hiển thị cho từng tư liệu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ quản lý bộ sưu tập"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-600">
              Tiêu đề bộ sưu tập (tùy chọn)
            </label>
            <input
              type="text"
              value={galleryTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="VD: Ảnh & Video tư liệu chiến dịch..."
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-stone-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onTriggerUpload}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#5E161A] disabled:opacity-50"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? UPLOADING_LABEL : 'Tải nhiều tệp'}
            </button>

            <div className="flex flex-1 gap-1.5">
              <div className="relative flex-1">
                <Link2 size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={urlDraft}
                  onChange={(e) => onChangeUrlDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === KeyboardKey.ENTER) {
                      e.preventDefault();
                      onAddByUrl();
                    }
                  }}
                  placeholder="Dán URL ảnh / YouTube / MP3 / PDF..."
                  className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-8 pr-2.5 text-xs focus:border-stone-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onAddByUrl}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                <Plus size={13} /> Thêm
              </button>
            </div>
          </div>

          {error && <p className="m-0 text-xs font-medium text-rose-600">{error}</p>}

          {items.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-stone-200 bg-stone-50/50 p-8 text-center">
              <ImageIcon className="mx-auto mb-2 h-8 w-8 text-stone-400" />
              <p className="m-0 text-xs font-medium text-stone-600">
                Chưa có tư liệu nào. Bấm &quot;Tải nhiều tệp&quot; hoặc dán URL ở trên.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <GalleryManagerItemRow
                  key={item.id}
                  item={item}
                  index={idx}
                  total={items.length}
                  onPatch={(patch) => onPatchItem(item.id, patch)}
                  onMove={(dir) => onMoveItem(idx, dir)}
                  onRemove={() => onRemoveItem(item.id)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-stone-200 bg-stone-50/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Xong
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function CompactGalleryPreviewCard({
  items,
  previewIdx,
  onChangeIdx,
}: {
  items: MediaGalleryItem[];
  previewIdx: number;
  onChangeIdx: (next: number) => void;
}) {
  const safeIndex = previewIdx < items.length ? previewIdx : 0;
  const current = items[safeIndex];
  if (!current) return null;
  const KindIcon = KIND_ICON_MAP[current.kind] ?? ImageIcon;
  const captionLabel = current.caption?.trim() || current.title?.trim() || current.fileName || '';

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="relative h-36 w-full overflow-hidden bg-stone-100 grid place-items-center">
        {current.kind === MediaAssetKind.IMAGE ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.url}
            alt={captionLabel || 'Xem trước tư liệu'}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-stone-600">
            <KindIcon className="h-7 w-7 text-[#7A1F24]" />
            <span className="text-[11px] font-bold">{MEDIA_ASSET_KIND_LABEL[current.kind]}</span>
          </div>
        )}

        {items.length > 1 && (
          <>
            <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
              {safeIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeIdx((safeIndex - 1 + items.length) % items.length);
              }}
              aria-label="Xem tư liệu trước"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 grid size-7 cursor-pointer place-items-center rounded-full border border-stone-200 bg-white/95 text-stone-800 shadow-xs hover:bg-stone-50"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeIdx((safeIndex + 1) % items.length);
              }}
              aria-label="Xem tư liệu sau"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 grid size-7 cursor-pointer place-items-center rounded-full border border-stone-200 bg-white/95 text-stone-800 shadow-xs hover:bg-stone-50"
            >
              <ChevronRight size={14} />
            </button>
          </>
        )}
      </div>

      {captionLabel && (
        <p className="m-0 line-clamp-2 border-t border-stone-100 px-2.5 py-1.5 text-[11px] leading-snug text-stone-600">
          {captionLabel}
        </p>
      )}
    </div>
  );
}

interface MediaGalleryBlockEditorProps {
  data: ImageBlockData;
  onChange: (updates: Partial<ImageBlockData>) => void;
}

export function MediaGalleryBlockEditor({
  data,
  onChange,
}: MediaGalleryBlockEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);

  const items = Array.isArray(data.mediaItems) ? data.mediaItems : [];

  const updateItems = (next: MediaGalleryItem[]) => {
    onChange({ mediaItems: next });
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      const added: MediaGalleryItem[] = [];
      for (const file of files) {
        const uploaded = await uploadMediaAssetFile(file);
        if (uploaded.url) {
          added.push({
            id: generateQuizId('media'),
            kind: uploaded.kind,
            url: uploaded.url,
            title: uploaded.fileName.replace(/\.[^/.]+$/, ''),
            fileName: uploaded.fileName,
          });
        }
      }
      if (added.length > 0) {
        updateItems([...items, ...added]);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải lên được một số tệp tư liệu.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAddByUrl = () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    const kind = detectMediaAssetKind(clean);
    updateItems([
      ...items,
      {
        id: generateQuizId('media'),
        kind,
        url: clean,
        title: MEDIA_ASSET_KIND_LABEL[kind],
      },
    ]);
    setUrlDraft('');
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateItems(next);
  };

  const patchItem = (id: string, patch: Partial<MediaGalleryItem>) => {
    updateItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept={MEDIA_FILE_ACCEPT_ATTR}
        onChange={(e) => void handleUploadFiles(e)}
        className="hidden"
      />

      {data.galleryTitle?.trim() && (
        <div className="truncate text-xs font-bold text-stone-800">{data.galleryTitle.trim()}</div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-stone-200 bg-stone-50/50 p-4 text-center space-y-2.5">
          <ImageIcon className="mx-auto h-7 w-7 text-stone-400" />
          <p className="m-0 text-[11px] font-medium text-stone-600">
            Chưa có tư liệu trong bộ sưu tập.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                fileRef.current?.click();
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7A1F24] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#5E161A] disabled:opacity-50"
            >
              {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              {uploading ? UPLOADING_LABEL : 'Chọn nhiều tệp'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsModalOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Link2 size={12} /> Dán URL
            </button>
          </div>
        </div>
      ) : (
        <>
          <CompactGalleryPreviewCard
            items={items}
            previewIdx={previewIdx}
            onChangeIdx={setPreviewIdx}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                fileRef.current?.click();
              }}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
            >
              {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              {uploading ? UPLOADING_LABEL : 'Tải thêm'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsModalOpen(true);
              }}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Pencil size={12} /> Chỉnh sửa ({items.length})
            </button>
          </div>
        </>
      )}

      {error && <p className="m-0 text-[11px] font-medium text-rose-600">{error}</p>}

      {isModalOpen && (
        <MediaGalleryManagerModal
          galleryTitle={data.galleryTitle ?? ''}
          items={items}
          uploading={uploading}
          error={error}
          urlDraft={urlDraft}
          onChangeTitle={(galleryTitle) => onChange({ galleryTitle })}
          onChangeUrlDraft={setUrlDraft}
          onAddByUrl={handleAddByUrl}
          onTriggerUpload={() => fileRef.current?.click()}
          onPatchItem={patchItem}
          onMoveItem={moveItem}
          onRemoveItem={(id) => updateItems(items.filter((it) => it.id !== id))}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
