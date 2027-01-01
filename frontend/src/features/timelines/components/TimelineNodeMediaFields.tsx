'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { isInternalUploadUrl, resolveBackendAssetUrl } from '@/constants/api-url';
import { KeyboardKey } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import {
  CmsContentPreviewModal,
  CmsPreviewKind,
} from '@/features/revisions/CmsContentPreviewModal';
import {
  getLinkedArticleStatusBadge,
  type LinkedArticleDraft,
} from '../utils/timeline-editor.util';

const FIELD_LABEL_CLS = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';
const FIELD_INPUT_CLS =
  'h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-slate-400';
const FIELD_INPUT_ERROR_CLS =
  'h-9 min-w-0 flex-1 rounded-lg border border-red-400 bg-red-50/40 px-3 text-sm text-slate-800 outline-none focus:border-red-500';
const UPLOAD_ERROR_FALLBACK = 'Không tải được ảnh mốc lên máy chủ.';
const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

function ImageLightboxModal({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const dialog = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={alt}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng xem ảnh phóng to"
          className="absolute right-3 top-3 z-10 inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-slate-900/80 text-white transition hover:bg-slate-800"
        >
          <X size={16} />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-[85vh] w-auto max-w-full object-contain" />
        {alt && (
          <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2 text-center text-xs text-slate-200">
            {alt}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
}

export function TimelineNodeImageField({
  value,
  error,
  disabled = false,
  alt = 'Ảnh minh họa mốc',
  onChange,
  onError,
}: {
  value: string | null | undefined;
  error?: string;
  disabled?: boolean;
  alt?: string;
  onChange: (url: string) => void;
  onError: (message: string) => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const rawValue = value ?? '';
  const trimmed = rawValue.trim();
  const resolvedUrl = trimmed ? resolveBackendAssetUrl(trimmed) : '';
  const showImage = Boolean(resolvedUrl) && failedUrl !== resolvedUrl;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const uploaded = await appToast.promise(UploadApiService.uploadImage(file), {
        loading: { title: 'Đang tải ảnh mốc lên...', message: file.name },
        success: { title: 'Đã tải ảnh mốc thành công' },
        error: (err) => ({
          title: 'Tải ảnh thất bại',
          message: extractErrorMessage(err, UPLOAD_ERROR_FALLBACK),
        }),
      });
      if (uploaded?.url) {
        setFailedUrl(null);
        onChange(uploaded.url);
      }
    } catch (err) {
      onError(extractErrorMessage(err, UPLOAD_ERROR_FALLBACK));
    }
  };

  return (
    <div className="sm:col-span-2">
      <label className={FIELD_LABEL_CLS}>Ảnh minh họa mốc</label>
      <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-2">
        {showImage ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            title="Bấm để phóng to ảnh"
            aria-label={`Phóng to ${alt}`}
            className="group relative h-14 w-24 shrink-0 cursor-zoom-in overflow-hidden rounded-md border border-slate-200 bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedUrl}
              alt={alt}
              onError={() => setFailedUrl(resolvedUrl)}
              className="h-full w-full object-cover"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/0 text-white opacity-0 transition group-hover:bg-slate-950/35 group-hover:opacity-100"
            >
              <ZoomIn size={16} />
            </span>
          </button>
        ) : (
          <div
            aria-label="Chưa có ảnh minh họa hợp lệ"
            className="flex h-14 w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border border-slate-200 bg-white text-[10px] text-slate-400"
          >
            <ImageIcon size={16} aria-hidden="true" />
            <span>{trimmed ? 'Lỗi ảnh' : 'Chưa có'}</span>
          </div>
        )}

        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isInternalUploadUrl(trimmed) ? (
            <div className="flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 text-xs font-semibold text-emerald-900">
              <CheckCircle2 size={14} className="shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="truncate">Đã tải ảnh minh họa lên</span>
            </div>
          ) : (
            <input
              className={error ? FIELD_INPUT_ERROR_CLS : FIELD_INPUT_CLS}
              aria-invalid={Boolean(error) || undefined}
              value={rawValue}
              disabled={disabled}
              onChange={(e) => {
                setFailedUrl(null);
                onChange(e.target.value);
              }}
              placeholder="Dán URL hoặc tải ảnh lên..."
            />
          )}
          <label
            className={`secondary-button !h-9 shrink-0 cursor-pointer !px-3 !text-xs ${
              disabled ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload size={13} />
            <span>Tải ảnh</span>
            <input
              type="file"
              accept={IMAGE_ACCEPT}
              className="hidden"
              disabled={disabled}
              onChange={(e) => void handleFileChange(e)}
            />
          </label>
          {trimmed && !disabled && (
            <button
              type="button"
              onClick={() => {
                setFailedUrl(null);
                onChange('');
              }}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:bg-red-50 hover:text-red-600"
              title="Xóa ảnh minh họa mốc"
              aria-label="Xóa ảnh minh họa mốc"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
          <AlertCircle size={13} className="shrink-0" />
          {error}
        </p>
      )}

      {lightboxOpen && showImage && (
        <ImageLightboxModal
          src={resolvedUrl}
          alt={alt}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}

export function TimelineNodeArticlesField({
  linkedArticles,
  searchBox,
  disabled = false,
  onDetach,
}: {
  linkedArticles: readonly LinkedArticleDraft[];
  searchBox: ReactNode;
  disabled?: boolean;
  onDetach: (articleId: string) => void;
}) {
  const [previewArticleId, setPreviewArticleId] = useState<string | null>(null);

  return (
    <div className="sm:col-span-2">
      <label className={FIELD_LABEL_CLS}>
        Bài viết gắn với mốc ({linkedArticles.length})
      </label>
      {linkedArticles.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {linkedArticles.map((art) => {
            const statusBadge = getLinkedArticleStatusBadge(art.status);
            return (
            <span
              key={art.id}
              className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                statusBadge
                  ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => setPreviewArticleId(art.id)}
                title={`Xem nhanh bài viết: ${art.title}`}
                aria-label={`Xem nhanh bài viết ${art.title}`}
                className="group inline-flex min-w-0 cursor-pointer items-center gap-1 text-left transition hover:text-[#7A1F24]"
              >
                <span className="truncate">{art.title}</span>
                <Eye
                  size={12}
                  className="shrink-0 text-slate-400 transition group-hover:text-[#7A1F24]"
                  aria-hidden="true"
                />
              </button>
              {statusBadge && (
                <span
                  title={statusBadge.title}
                  className="shrink-0 rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-900"
                >
                  {statusBadge.label}
                </span>
              )}
              <a
                href={APP_ROUTES.ARTICLES.DETAIL(art.id)}
                target="_blank"
                rel="noopener noreferrer"
                title={`Mở trình soạn thảo bài ${art.title} trong tab mới`}
                aria-label={`Mở bài viết ${art.title} trong tab mới`}
                className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              >
                <ExternalLink size={11} aria-hidden="true" />
              </a>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Bỏ bài ${art.title}`}
                  onClick={() => onDetach(art.id)}
                  className="shrink-0 cursor-pointer text-slate-400 hover:text-red-600"
                >
                  <X size={12} />
                </button>
              )}
            </span>
            );
          })}
        </div>
      )}
      {searchBox}

      {previewArticleId && typeof document !== 'undefined'
        ? createPortal(
            <CmsContentPreviewModal
              isOpen
              kind={CmsPreviewKind.ARTICLE}
              contentId={previewArticleId}
              onClose={() => setPreviewArticleId(null)}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
