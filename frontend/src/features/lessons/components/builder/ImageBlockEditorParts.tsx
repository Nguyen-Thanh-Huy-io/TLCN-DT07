'use client';

import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Database,
  Frame,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Maximize2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { generateQuizId } from '../../types/editor.types';
import {
  ImageFrameStyle,
  ImageInteractionMode,
  type ImageBlockData,
  type ImageHotspotItem,
} from '../../types/block-builder.types';

const DEFAULT_BEFORE_LABEL = 'Tư liệu xưa';
const DEFAULT_AFTER_LABEL = 'Hiện nay';

const MODE_OPTIONS: ReadonlyArray<{
  id: ImageInteractionMode;
  label: string;
}> = [
  { id: ImageInteractionMode.STANDARD, label: 'Ảnh chuẩn' },
  { id: ImageInteractionMode.HOTSPOTS, label: 'Ghim điểm nóng (Hotspots)' },
  { id: ImageInteractionMode.BEFORE_AFTER, label: 'Xưa ⇄ Nay' },
];

const FRAME_OPTIONS: ReadonlyArray<{
  id: ImageFrameStyle;
  label: string;
}> = [
  { id: ImageFrameStyle.CLEAN, label: 'Sáng gọn' },
  { id: ImageFrameStyle.ARCHIVE, label: 'Hồ sơ lưu trữ' },
  { id: ImageFrameStyle.MUSEUM, label: 'Khung bảo tàng tối' },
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

  const mode = data.interactionMode ?? ImageInteractionMode.STANDARD;
  const frameStyle = data.frameStyle ?? ImageFrameStyle.CLEAN;
  const enableLightbox = data.enableLightbox !== false;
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
    const nextPin: ImageHotspotItem = {
      id: generateQuizId('hs'),
      xPercent,
      yPercent,
      title: `Điểm chú giải ${hotspots.length + 1}`,
      description: '',
    };
    onChange({
      interactionMode: ImageInteractionMode.HOTSPOTS,
      hotspots: [...hotspots, nextPin],
    });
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
    <div
      className="space-y-3 rounded-xl border border-amber-200/80 bg-[#FFFCF5] p-3"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Hàng chọn Chế độ tương tác 3 tab */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E2D5B8] bg-white p-1">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ interactionMode: opt.id })}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                mode === opt.id
                  ? 'bg-[#7A1F24] text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-stone-700">
          <input
            type="checkbox"
            checked={enableLightbox}
            onChange={(e) => onChange({ enableLightbox: e.target.checked })}
            className="rounded border-stone-300 accent-[#7A1F24]"
          />
          <Maximize2 size={12} className="text-[#7A1F24]" />
          <span>Kính lúp Lightbox</span>
        </label>
      </div>

      {/* Khung xem trước & click đặt Hotspot */}
      <div
        onClick={handleImageClickAddHotspot}
        title={
          mode === ImageInteractionMode.HOTSPOTS
            ? 'Bấm trực tiếp lên vị trí bất kỳ trên ảnh để đặt điểm ghim chú giải'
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

      {mode === ImageInteractionMode.HOTSPOTS && (
        <div className="space-y-2">
          <p className="m-0 flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-900">
            <MapPin size={13} className="text-[#7A1F24]" />
            Bấm trực tiếp lên ảnh ở trên để thả điểm ghim số thứ tự ({hotspots.length} điểm).
          </p>

          {hotspots.map((pin, idx) => (
            <div
              key={pin.id}
              data-testid={`image-hotspot-editor-${idx}`}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#7A1F24] text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={pin.title}
                  onChange={(e) => updateHotspot(pin.id, { title: e.target.value })}
                  placeholder="Tiêu đề điểm nóng (VD: Trận địa cọc ngầm cửa Nam Triệu)..."
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-amber-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onRequestPickArticle(pin.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-[#7A1F24] hover:bg-amber-50"
                >
                  <Database size={11} />
                  <span>{pin.articleTitle ? 'Đổi bài gắn' : 'Gắn bài HISGO'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ hotspots: hotspots.filter((h) => h.id !== pin.id) })
                  }
                  aria-label={`Xóa điểm nóng ${idx + 1}`}
                  className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              {pin.articleSlug && (
                <div className="flex items-center justify-between rounded-lg bg-amber-50/80 px-2.5 py-1 text-[11px] text-amber-950">
                  <span>
                    Liên kết hồ sơ: <strong>{pin.articleTitle || pin.articleSlug}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateHotspot(pin.id, { articleSlug: undefined, articleTitle: undefined })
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
                className="w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-700 focus:border-amber-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      )}

      {mode === ImageInteractionMode.BEFORE_AFTER && (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <ArrowLeftRight size={13} className="text-[#7A1F24]" /> Ảnh đối chiếu thứ 2 (Hiện nay / Giai đoạn sau)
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7A1F24] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5E161A] disabled:opacity-50"
            >
              {uploadingCompare ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Upload size={13} />
              )}
              <span>{resolvedCompareSrc ? 'Đổi ảnh thứ 2' : 'Tải ảnh thứ 2'}</span>
            </button>
          </div>

          {compareError && <p className="text-xs font-semibold text-rose-600">{compareError}</p>}

          {resolvedCompareSrc ? (
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
              <RemoteImage
                src={resolvedCompareSrc}
                alt="Ảnh đối chiếu thứ 2"
                className="mx-auto max-h-40 rounded object-contain"
              />
            </div>
          ) : (
            <div
              onClick={() => compareFileRef.current?.click()}
              className="cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 hover:border-amber-600"
            >
              <ImageIcon className="mx-auto mb-1 size-5 text-slate-400" />
              Tải ảnh thứ 2 để kích hoạt thanh kéo đối chiếu Xưa ⇄ Nay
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
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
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
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      )}

      {/* Khung trình bày + Niên đại + Nguồn lưu trữ */}
      <div className="grid gap-2 border-t border-[#E8DEC8] pt-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-1.5">
          <Frame size={13} className="shrink-0 text-stone-500" />
          <select
            value={frameStyle}
            aria-label="Kiểu khung ảnh tư liệu"
            onChange={(e) => onChange({ frameStyle: e.target.value as ImageFrameStyle })}
            className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700"
          >
            {FRAME_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={data.yearLabel ?? ''}
          onChange={(e) => onChange({ yearLabel: e.target.value })}
          placeholder="Niên đại ảnh (VD: Tháng 5/1954)"
          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-700"
        />

        <input
          type="text"
          value={data.credit ?? ''}
          onChange={(e) => onChange({ credit: e.target.value })}
          placeholder="Nguồn lưu trữ (VD: TTXVN)"
          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-700"
        />
      </div>
    </div>
  );
}
