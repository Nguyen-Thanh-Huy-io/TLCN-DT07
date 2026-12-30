'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Search, Upload, X } from 'lucide-react';
import { isInternalUploadUrl } from '@/constants/api-url';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import { ArticleApiService, type ArticleItem } from '@/services/entities/article.service';
import { appToast } from '@/components/common/AppToastHost';

export function TimelineCoverImageField({
  value,
  onChange,
  disabled = false,
  onError,
}: {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  onError?: (message: string) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const trimmed = value.trim();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const uploaded = await appToast.promise(UploadApiService.uploadImage(file), {
        loading: { title: 'Đang tải ảnh bìa lên...', message: file.name },
        success: { title: 'Đã tải ảnh bìa thành công' },
        error: (err) => ({
          title: 'Tải ảnh thất bại',
          message: extractErrorMessage(err, 'Không tải được ảnh bìa lên máy chủ.'),
        }),
      });
      if (uploaded?.url) {
        setImgError(false);
        onChange(uploaded.url);
      }
    } catch (err) {
      onError?.(extractErrorMessage(err, 'Không tải được ảnh bìa lên máy chủ.'));
    }
  };

  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5">
      {trimmed && !imgError ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={trimmed}
          alt="Ảnh bìa dòng thời gian"
          onError={() => setImgError(true)}
          className="h-14 w-24 shrink-0 rounded-md border border-slate-200 bg-white object-cover"
        />
      ) : (
        <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400">
          <Upload size={16} />
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Ảnh bìa dòng thời gian
          </span>
          <span className="text-[11px] text-slate-400">(tùy chọn)</span>
        </div>
        <div className="flex items-center gap-2">
          {isInternalUploadUrl(trimmed) ? (
            <div className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/80 px-2.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 size={13} className="shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="truncate">Đã tải ảnh bìa lên</span>
            </div>
          ) : (
            <input
              type="url"
              className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-slate-400"
              value={value}
              disabled={disabled}
              onChange={(e) => {
                setImgError(false);
                onChange(e.target.value);
              }}
              placeholder="Dán URL ảnh bìa (https://...) hoặc tải ảnh lên"
            />
          )}
          <label
            className={`secondary-button !h-8 shrink-0 cursor-pointer !px-2.5 !text-xs ${
              disabled ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload size={13} />
            <span>Tải ảnh</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              disabled={disabled}
              onChange={(e) => void handleFileChange(e)}
            />
          </label>
          {trimmed && !disabled && (
            <button
              type="button"
              onClick={() => {
                setImgError(false);
                onChange('');
              }}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 hover:bg-red-50 hover:text-red-600"
              title="Xóa ảnh bìa"
              aria-label="Xóa ảnh bìa"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function NodeArticleSearchBox({
  onPick,
  placeholder = 'Tìm và thêm bài viết vào mốc...',
}: {
  onPick: (article: ArticleItem) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(
          (
            await ArticleApiService.list({
              search: query.trim() || undefined,
              limit: 10,
              sort: 'title',
            })
          ).items,
        );
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <Search size={14} className="text-slate-400" />
        <input
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full text-sm outline-none"
        />
      </div>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {loading && <li className="px-3 py-2 text-sm text-slate-500">Đang tìm…</li>}
          {!loading && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-500">Không có bài viết phù hợp.</li>
          )}
          {results.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(a);
                  setOpen(false);
                  setQuery('');
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-800">{a.title}</span>
                <span className="text-xs text-slate-500">
                  {[
                    a.category?.name,
                    a.dateText || a.startYear,
                    a.status !== ContentStatus.PUBLISHED ? 'chưa xuất bản' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
