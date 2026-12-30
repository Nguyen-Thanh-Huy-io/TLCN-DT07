'use client';

import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  Upload,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { resolveBackendAssetUrl } from '@/constants/api-url';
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
import { VideoThumbnailPreview } from '../islands/InteractiveMediaGalleryParts';
import {
  GALLERY_KIND_ICON_MAP,
  GALLERY_UPLOADING_LABEL,
  MediaGalleryManagerModal,
} from './MediaGalleryManagerModal';

function CompactGalleryPreviewMedia({
  item,
  captionLabel,
}: {
  item: MediaGalleryItem;
  captionLabel: string;
}) {
  const KindIcon = GALLERY_KIND_ICON_MAP[item.kind] ?? ImageIcon;
  const resolved = resolveBackendAssetUrl(item.url) || item.url;

  if (item.kind === MediaAssetKind.IMAGE) {
    return (
      <RemoteImage
        src={resolved}
        alt={captionLabel || 'Xem trước tư liệu'}
        className="h-full w-full object-cover"
      />
    );
  }
  if (item.kind === MediaAssetKind.VIDEO) {
    return (
      <VideoThumbnailPreview
        url={item.url}
        title={captionLabel || 'Xem trước video'}
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-1.5 text-stone-600">
      <KindIcon className="h-7 w-7 text-[#7A1F24]" />
      <span className="text-[11px] font-bold">{MEDIA_ASSET_KIND_LABEL[item.kind]}</span>
    </div>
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
  const captionLabel = current.caption?.trim() || current.title?.trim() || current.fileName || '';

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="relative h-36 w-full overflow-hidden bg-stone-100 grid place-items-center">
        <CompactGalleryPreviewMedia item={current} captionLabel={captionLabel} />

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
              {uploading ? GALLERY_UPLOADING_LABEL : 'Chọn nhiều tệp'}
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
              {uploading ? GALLERY_UPLOADING_LABEL : 'Tải thêm'}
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
