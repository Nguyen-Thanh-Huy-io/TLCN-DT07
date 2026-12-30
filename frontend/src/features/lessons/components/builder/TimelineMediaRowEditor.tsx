'use client';

import React, { useRef, useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { MediaType } from '@/constants/enums';
import { isInternalUploadUrl, resolveBackendAssetUrl } from '@/constants/api-url';
import { extractErrorMessage } from '@/services/api';
import { MediaAssetKind, type TimelineNodeMedia } from '../../types/block-builder.types';
import { uploadMediaAssetFile } from '../../utils/interactive-media.strategy';
import { VideoThumbnailPreview } from '../islands/InteractiveMediaGalleryParts';
import { UPLOADED_MEDIA_KIND_LABELS, UploadedFilePill } from './ImageBlockEditorParts';

const MAX_TIMELINE_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_TIMELINE_VIDEO_BYTES = 100 * 1024 * 1024;
const VIDEO_EXT_RE = /\.(?:mp4|webm|mov|m4v)$/i;

interface MediaUploadRule {
  accept: string;
  buttonLabel: string;
  placeholder: string;
  badgeClass: string;
  badgeLabel: string;
  validate: (file: File) => string | null;
  failedMessage: string;
  errorFallback: string;
}

const MEDIA_UPLOAD_RULES: Record<MediaType.IMAGE | MediaType.VIDEO, MediaUploadRule> = {
  [MediaType.IMAGE]: {
    accept: 'image/*',
    buttonLabel: 'Tải ảnh',
    placeholder: 'Dán đường dẫn ảnh (https://...) hoặc tải từ máy...',
    badgeClass: 'bg-emerald-50 text-emerald-700',
    badgeLabel: 'Ảnh',
    validate: (file) => {
      if (!file.type.startsWith('image/')) return 'Vui lòng chọn tệp hình ảnh hợp lệ.';
      if (file.size > MAX_TIMELINE_IMAGE_BYTES) return 'Ảnh tối đa 10MB.';
      return null;
    },
    failedMessage: 'Tải ảnh lên thất bại.',
    errorFallback: 'Lỗi kết nối khi tải ảnh lên.',
  },
  [MediaType.VIDEO]: {
    accept: 'video/mp4,video/webm,video/quicktime',
    buttonLabel: 'Tải video',
    placeholder: 'Dán link YouTube (watch / youtu.be / embed), .mp4 hoặc tải từ máy...',
    badgeClass: 'bg-sky-50 text-sky-700',
    badgeLabel: 'Video',
    validate: (file) => {
      const isValidVideo = file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name);
      if (!isValidVideo) return 'Vui lòng chọn tệp video hợp lệ (.MP4, .WEBM, .MOV).';
      if (file.size > MAX_TIMELINE_VIDEO_BYTES) return 'Dung lượng video tối đa 100MB.';
      return null;
    },
    failedMessage: 'Tải video lên thất bại.',
    errorFallback: 'Lỗi kết nối khi tải video lên.',
  },
};

export interface TimelineMediaRowEditorProps {
  item: TimelineNodeMedia;
  onChange: (patch: Partial<TimelineNodeMedia>) => void;
  onRemove: () => void;
}

export function TimelineMediaRowEditor({
  item,
  onChange,
  onRemove,
}: TimelineMediaRowEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isImage = item.type === MediaType.IMAGE;
  const mediaKey = isImage ? MediaType.IMAGE : MediaType.VIDEO;
  const rule = MEDIA_UPLOAD_RULES[mediaKey];
  const trimmedUrl = item.url?.trim() ?? '';
  const resolvedUrl = trimmedUrl ? resolveBackendAssetUrl(trimmedUrl) || trimmedUrl : '';

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = rule.validate(file);
    if (validationError) {
      setUploadError(validationError);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const uploaded = await uploadMediaAssetFile(file);
      if (uploaded?.url) {
        onChange({ url: uploaded.url });
      } else {
        setUploadError(rule.failedMessage);
      }
    } catch (err) {
      setUploadError(extractErrorMessage(err, rule.errorFallback));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${rule.badgeClass}`}
        >
          {isImage ? <ImageIcon size={11} /> : <Film size={11} />}
          <span>{rule.badgeLabel}</span>
        </span>

        {isInternalUploadUrl(trimmedUrl) ? (
          <UploadedFilePill
            label={UPLOADED_MEDIA_KIND_LABELS[isImage ? MediaAssetKind.IMAGE : MediaAssetKind.VIDEO]}
            className="min-w-[160px] py-1 text-[11px]"
          />
        ) : (
          <input
            type="url"
            value={item.url || ''}
            onChange={(e) => onChange({ url: e.target.value })}
            placeholder={rule.placeholder}
            className="min-w-[160px] flex-1 rounded-md border border-stone-200 px-2 py-1 text-[11px] text-stone-800 focus:border-stone-600 focus:outline-none"
          />
        )}

        <input
          ref={fileRef}
          type="file"
          accept={rule.accept}
          onChange={(e) => void handleUploadFile(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer disabled:opacity-50"
        >
          {uploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
          <span>{uploading ? 'Đang tải...' : rule.buttonLabel}</span>
        </button>

        <button
          type="button"
          onClick={onRemove}
          title="Xóa tư liệu này"
          className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
        >
          <Trash2 size={12} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        {resolvedUrl &&
          (isImage ? (
            <RemoteImage
              src={resolvedUrl}
              alt={item.caption || 'Xem trước ảnh mốc sự kiện'}
              className="h-10 w-14 rounded object-cover border border-stone-200 shrink-0 bg-stone-100"
            />
          ) : (
            <div className="h-10 w-16 rounded overflow-hidden border border-stone-200 shrink-0 bg-black">
              <VideoThumbnailPreview
                url={trimmedUrl}
                title={item.caption || 'Xem trước video mốc sự kiện'}
                compact
              />
            </div>
          ))}
        <input
          type="text"
          value={item.caption || ''}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="Chú thích tư liệu (tùy chọn)..."
          className="w-full rounded-md border border-stone-200 px-2 py-1 text-[11px] text-stone-600 focus:border-stone-500 focus:outline-none"
        />
      </div>

      {uploadError && (
        <p role="alert" className="text-[11px] text-rose-600 font-medium">
          {uploadError}
        </p>
      )}
    </div>
  );
}
