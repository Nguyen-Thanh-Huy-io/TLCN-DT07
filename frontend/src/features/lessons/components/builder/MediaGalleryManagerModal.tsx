'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { MEDIA_ASSET_KIND_LABEL } from '../../constants/lesson.constants';
import {
  MediaAssetKind,
  type MediaGalleryItem,
} from '../../types/block-builder.types';
import { VideoThumbnailPreview } from '../islands/InteractiveMediaGalleryParts';

export const GALLERY_UPLOADING_LABEL = 'Đang tải...';

export const GALLERY_KIND_ICON_MAP: Record<MediaAssetKind, React.FC<{ className?: string }>> = {
  [MediaAssetKind.IMAGE]: ImageIcon,
  [MediaAssetKind.VIDEO]: Film,
  [MediaAssetKind.AUDIO]: Headphones,
  [MediaAssetKind.DOCUMENT]: FileText,
};

function formatCreditDraft(item: MediaGalleryItem): string {
  if (item.credit && item.yearLabel) return `${item.credit} · ${item.yearLabel}`;
  return item.credit ?? item.yearLabel ?? '';
}

function GalleryManagerThumb({ item }: { item: MediaGalleryItem }) {
  const KindIcon = GALLERY_KIND_ICON_MAP[item.kind] ?? ImageIcon;
  const resolved = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.IMAGE) {
    return (
      <RemoteImage
        src={resolved}
        alt={item.caption || item.title || ''}
        className="h-full w-full object-cover"
      />
    );
  }
  if (item.kind === MediaAssetKind.VIDEO) {
    return (
      <VideoThumbnailPreview
        url={item.url}
        title={item.caption || item.title || 'Video tư liệu'}
        compact
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-1 text-stone-600">
      <KindIcon className="h-5 w-5 text-[#7A1F24]" />
      <span className="text-[10px] font-bold">{MEDIA_ASSET_KIND_LABEL[item.kind]}</span>
    </div>
  );
}

export function GalleryManagerItemRow({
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
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3">
      <div className="relative h-20 w-full sm:w-28 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-white grid place-items-center">
        <GalleryManagerThumb item={item} />
        <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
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

export function MediaGalleryManagerModal({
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
              {uploading ? GALLERY_UPLOADING_LABEL : 'Tải nhiều tệp'}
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
