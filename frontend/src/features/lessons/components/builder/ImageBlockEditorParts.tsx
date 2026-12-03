'use client';

import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Database,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { generateQuizId } from '../../types/editor.types';
import {
  ImageInteractionMode,
  type ImageBlockData,
  type ImageHotspotItem,
} from '../../types/block-builder.types';

const DEFAULT_BEFORE_LABEL = 'Tư liệu xưa';
const DEFAULT_AFTER_LABEL = 'Hiện nay';

const QUICK_MODE_OPTIONS: ReadonlyArray<{
  id: ImageInteractionMode;
  label: string;
}> = [
  { id: ImageInteractionMode.STANDARD, label: 'Ảnh chuẩn' },
  { id: ImageInteractionMode.HOTSPOTS, label: 'Ghim điểm nóng' },
  { id: ImageInteractionMode.BEFORE_AFTER, label: 'Xưa ⇄ Nay' },
];

export interface ImageInteractiveStudioProps {
  data: ImageBlockData;
  onChange: (updates: Partial<ImageBlockData>) => void;
  onRequestPickArticle: (hotspotId: string) => void;
}

export function ImageInteractiveStudio({
  data,
  onChange,
  onRequestPickArticle,
}: ImageInteractiveStudioProps) {
  const compareFileRef = useRef<HTMLInputElement>(null);
  const [uploadingCompare, setUploadingCompare] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [expandedPinId, setExpandedPinId] = useState<string | null>(null);

  const mode = data.interactionMode ?? ImageInteractionMode.STANDARD;
  const hotspots = data.hotspots ?? [];
  const resolvedPrimarySrc = resolveBackendAssetUrl(data.src) || data.src;
  const resolvedCompareSrc = data.beforeAfter?.compareSrc
    ? resolveBackendAssetUrl(data.beforeAfter.compareSrc) || data.beforeAfter.compareSrc
    : '';

  const handleImageClickAddHotspot = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== ImageInteractionMode.HOTSPOTS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPercent = Math.min(
      96,
      Math.max(4, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10),
    );
    const yPercent = Math.min(
      96,
      Math.max(4, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10),
    );
    const id = generateQuizId('hs');
    const nextPin: ImageHotspotItem = {
      id,
      xPercent,
      yPercent,
      title: `Điểm chú giải ${hotspots.length + 1}`,
      description: '',
    };
    onChange({
      interactionMode: ImageInteractionMode.HOTSPOTS,
      hotspots: [...hotspots, nextPin],
    });
    setExpandedPinId(id);
  };

  const updateHotspot = (id: string, updates: Partial<ImageHotspotItem>) => {
    onChange({
      hotspots: hotspots.map((h) => (h.id === id ? { ...h, ...updates } : h)),
    });
  };

  const handleUploadCompareImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCompareError('Vui lòng chọn tệp hình ảnh hợp lệ.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCompareError('Ảnh tối đa 10MB.');
      return;
    }
    setCompareError(null);
    setUploadingCompare(true);
    try {
      const res = await UploadApiService.uploadImage(file);
      if (res?.url) {
        onChange({
          interactionMode: ImageInteractionMode.BEFORE_AFTER,
          beforeAfter: {
            beforeLabel: data.beforeAfter?.beforeLabel || DEFAULT_BEFORE_LABEL,
            afterLabel: data.beforeAfter?.afterLabel || DEFAULT_AFTER_LABEL,
            initialPositionPercent: data.beforeAfter?.initialPositionPercent ?? 50,
            compareSrc: res.url,
          },
        });
      } else {
        setCompareError('Tải ảnh đối chiếu thất bại.');
      }
    } catch (err) {
      setCompareError(extractErrorMessage(err, 'Lỗi kết nối khi tải ảnh đối chiếu.'));
    } finally {
      setUploadingCompare(false);
      if (compareFileRef.current) compareFileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5" onClick={(e) => e.stopPropagation()}>
      {/* Khung ảnh sạch sẽ + chuyển nhanh chế độ nhỏ gọn ở góc (cài đặt khung/niên đại/nguồn nằm ở Cột Thuộc tính) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-semibold">
          {QUICK_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ interactionMode: opt.id })}
              className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                mode === opt.id
                  ? 'bg-[#7A1F24] text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {(data.yearLabel || data.credit) && (
          <span className="text-[11px] text-stone-400">
            {[data.yearLabel, data.credit].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>

      {/* Khung xem trước ảnh */}
      <div
        onClick={handleImageClickAddHotspot}
        title={
          mode === ImageInteractionMode.HOTSPOTS
            ? 'Bấm trực tiếp lên ảnh để đặt điểm ghim chú giải'
            : undefined
        }
        className={`relative overflow-hidden rounded-xl border border-stone-200 bg-stone-100 text-center ${
          mode === ImageInteractionMode.HOTSPOTS ? 'cursor-crosshair' : ''
        }`}
      >
        <RemoteImage
          src={resolvedPrimarySrc}
          alt={data.alt || 'Ảnh tư liệu'}
          className="mx-auto block max-h-72 w-full object-contain"
        />

        {mode === ImageInteractionMode.HOTSPOTS &&
          hotspots.map((pin, idx) => (
            <span
              key={pin.id}
              style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex size-6 items-center justify-center rounded-full border-2 border-white bg-[#7A1F24] text-[11px] font-extrabold text-white shadow-md"
            >
              {idx + 1}
            </span>
          ))}
      </div>

      {/* Danh sách điểm nóng thu gọn 1 dòng */}
      {mode === ImageInteractionMode.HOTSPOTS && (
        <div className="space-y-1.5">
          <p className="m-0 flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
            <MapPin size={12} className="text-[#7A1F24]" />
            Bấm trực tiếp lên ảnh ở trên để đặt điểm ghim ({hotspots.length} điểm).
          </p>

          {hotspots.map((pin, idx) => {
            const isOpen = expandedPinId === pin.id;
            return (
              <div
                key={pin.id}
                data-testid={`image-hotspot-editor-${idx}`}
                className={`rounded-xl border transition ${
                  isOpen
                    ? 'border-amber-300 bg-[#FFFCF7]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div
                  onClick={() => setExpandedPinId(isOpen ? null : pin.id)}
                  className="flex cursor-pointer items-center gap-2 px-2.5 py-2 text-xs"
                >
                  <span className="text-slate-400">
                    {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#7A1F24] text-[10px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">
                    {pin.title || `Điểm chú giải ${idx + 1}`}
                  </span>
                  {pin.articleTitle && (
                    <span className="hidden max-w-[140px] truncate rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900 sm:inline">
                      {pin.articleTitle}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (expandedPinId === pin.id) setExpandedPinId(null);
                      onChange({ hotspots: hotspots.filter((h) => h.id !== pin.id) });
                    }}
                    aria-label={`Xóa điểm nóng ${idx + 1}`}
                    className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {isOpen && (
                  <div className="space-y-2 border-t border-amber-200/70 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pin.title}
                        onChange={(e) => updateHotspot(pin.id, { title: e.target.value })}
                        placeholder="Tiêu đề điểm nóng..."
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onRequestPickArticle(pin.id)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#7A1F24] hover:bg-amber-50"
                      >
                        <Database size={11} />
                        <span>{pin.articleTitle ? 'Đổi bài' : 'Gắn bài HISGO'}</span>
                      </button>
                    </div>

                    {pin.articleSlug && (
                      <div className="flex items-center justify-between rounded-lg bg-amber-50/80 px-2.5 py-1 text-[11px] text-amber-950">
                        <span>
                          Hồ sơ liên kết: <strong>{pin.articleTitle || pin.articleSlug}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateHotspot(pin.id, {
                              articleSlug: undefined,
                              articleTitle: undefined,
                            })
                          }
                          className="cursor-pointer text-slate-500 hover:text-rose-600"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={pin.description}
                      onChange={(e) => updateHotspot(pin.id, { description: e.target.value })}
                      placeholder="Thuyết minh ngắn khi người học bấm vào điểm số này..."
                      className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ảnh đối chiếu Xưa ⇄ Nay */}
      {mode === ImageInteractionMode.BEFORE_AFTER && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <ArrowLeftRight size={13} className="text-[#7A1F24]" /> Ảnh đối chiếu thứ 2
            </span>
            <input
              ref={compareFileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadCompareImage}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingCompare}
              onClick={() => compareFileRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7A1F24] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#5E161A] disabled:opacity-50"
            >
              {uploadingCompare ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Upload size={12} />
              )}
              <span>{resolvedCompareSrc ? 'Đổi ảnh thứ 2' : 'Tải ảnh thứ 2'}</span>
            </button>
          </div>

          {compareError && <p className="text-xs font-semibold text-rose-600">{compareError}</p>}

          {resolvedCompareSrc ? (
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-center">
              <RemoteImage
                src={resolvedCompareSrc}
                alt="Ảnh đối chiếu thứ 2"
                className="mx-auto max-h-36 rounded object-contain"
              />
            </div>
          ) : (
            <div
              onClick={() => compareFileRef.current?.click()}
              className="cursor-pointer rounded-lg border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500 hover:border-amber-600"
            >
              <ImageIcon className="mx-auto mb-1 size-4 text-slate-400" />
              Tải ảnh thứ 2 để bật thanh kéo Xưa ⇄ Nay
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={data.beforeAfter?.beforeLabel ?? DEFAULT_BEFORE_LABEL}
              onChange={(e) =>
                onChange({
                  beforeAfter: {
                    compareSrc: data.beforeAfter?.compareSrc ?? '',
                    afterLabel: data.beforeAfter?.afterLabel ?? DEFAULT_AFTER_LABEL,
                    initialPositionPercent: data.beforeAfter?.initialPositionPercent ?? 50,
                    beforeLabel: e.target.value,
                  },
                })
              }
              placeholder="Nhãn ảnh 1 (VD: Năm 1954)"
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
            />
            <input
              type="text"
              value={data.beforeAfter?.afterLabel ?? DEFAULT_AFTER_LABEL}
              onChange={(e) =>
                onChange({
                  beforeAfter: {
                    compareSrc: data.beforeAfter?.compareSrc ?? '',
                    beforeLabel: data.beforeAfter?.beforeLabel ?? DEFAULT_BEFORE_LABEL,
                    initialPositionPercent: data.beforeAfter?.initialPositionPercent ?? 50,
                    afterLabel: e.target.value,
                  },
                })
              }
              placeholder="Nhãn ảnh 2 (VD: Ngày nay)"
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}
