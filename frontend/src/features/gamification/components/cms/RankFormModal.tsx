'use client';

import React, { useState } from 'react';
import { Award, Loader2, X } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import {
  ACHIEVEMENT_ICON_MAP,
  ACHIEVEMENT_ICON_OPTIONS,
} from '../../constants/gamification.constants';
import {
  GamificationAdminApiService,
  type AdminScholarRankItem,
} from '../../services/gamification.service';

interface RankFormModalProps {
  initial?: AdminScholarRankItem | null;
  onClose: () => void;
  onSaved: () => void;
}

const MIN_XP_BASE = 0;

export function RankFormModal({
  initial,
  onClose,
  onSaved,
}: RankFormModalProps) {
  const isEditing = Boolean(initial);
  const isBaseRank = isEditing && initial?.minXp === MIN_XP_BASE;

  const [label, setLabel] = useState(initial?.label ?? '');
  const [minXp, setMinXp] = useState(initial?.minXp ?? 500);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [iconKey, setIconKey] = useState(initial?.iconKey ?? 'Award');
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const PreviewIcon = ACHIEVEMENT_ICON_MAP[iconKey] ?? Award;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const normalizedXp = isBaseRank
        ? MIN_XP_BASE
        : Math.max(0, Math.floor(minXp) || 0);
      const payload = {
        label: label.trim(),
        minXp: normalizedXp,
        description: description.trim() || null,
        iconKey,
        isActive: isBaseRank ? true : isActive,
      };
      if (isEditing && initial) {
        await GamificationAdminApiService.updateRank(initial.id, payload);
      } else {
        await GamificationAdminApiService.createRank(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không lưu được cấu hình cấp bậc.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rank-modal-title"
    >
      <div
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại cấp bậc"
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#8B261E] to-[#B8893F] text-white shadow-xs">
            <PreviewIcon size={22} />
          </div>
          <div>
            <h2 id="rank-modal-title" className="text-base font-extrabold text-slate-900">
              {isEditing ? 'Chỉnh sửa cấp bậc sử học' : 'Thêm cấp bậc sử học mới'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? `Mã định danh: ${initial?.code}`
                : 'Hệ thống sẽ tự động sinh mã định danh từ tên cấp bậc.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4 text-xs">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="rank-label" className="mb-1 block font-bold text-slate-700">
              Tên danh hiệu cấp bậc <span className="text-rose-600">*</span>
            </label>
            <input
              id="rank-label"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ví dụ: Thái sử lệnh, Đệ nhất Sử gia…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-[#8B261E] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="rank-min-xp" className="mb-1 block font-bold text-slate-700">
              Mốc XP tối thiểu <span className="text-rose-600">*</span>
            </label>
            <input
              id="rank-min-xp"
              type="number"
              required
              min={0}
              max={1000000}
              disabled={isBaseRank}
              value={minXp}
              onChange={(e) => setMinXp(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-[#8B261E] focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
            />
            {isBaseRank && (
              <p className="mt-1 text-[11px] text-amber-700">
                Đây là cấp bậc khởi đầu (0 XP) nên không thể đổi mốc điểm.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="rank-desc" className="mb-1 block font-bold text-slate-700">
              Mô tả ngắn
            </label>
            <textarea
              id="rank-desc"
              rows={2}
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hiển thị cho học viên hiểu ý nghĩa của danh hiệu này…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-[#8B261E] focus:bg-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block font-bold text-slate-700">Biểu tượng cấp bậc</span>
            <div className="grid grid-cols-4 gap-2">
              {ACHIEVEMENT_ICON_OPTIONS.map((opt) => {
                const Icon = ACHIEVEMENT_ICON_MAP[opt.key] ?? Award;
                const active = iconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIconKey(opt.key)}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 px-1 text-[10.5px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[#8B261E] bg-rose-50 text-[#8B261E]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={16} />
                    <span className="truncate max-w-full">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <div className="font-bold text-slate-800">Hiển thị và áp dụng cấp bậc</div>
              <div className="text-[11px] text-slate-500">
                {isBaseRank
                  ? 'Cấp khởi đầu luôn phải được bật.'
                  : 'Khi tắt, cấp này sẽ tạm ẩn khỏi lộ trình học viên.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={isBaseRank ? true : isActive}
              disabled={isBaseRank}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 accent-[#8B261E] disabled:opacity-50"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B261E] px-4 py-2 font-bold text-white shadow-xs hover:bg-[#701D17] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {isEditing ? 'Lưu thay đổi' : 'Tạo cấp bậc'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
