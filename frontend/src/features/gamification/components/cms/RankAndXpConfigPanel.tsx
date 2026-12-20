'use client';

import React, { useState } from 'react';
import { Award, Loader2, Pencil, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { appToast } from '@/components/common/AppToastHost';
import { ConfirmDialog } from '@/components/common/CommonUi';
import { extractErrorMessage } from '@/services/api';
import {
  ACHIEVEMENT_ICON_MAP,
  ACTIVITY_TYPE_UI_META,
  GamificationActivityType,
} from '../../constants/gamification.constants';
import {
  GamificationAdminApiService,
  type AdminScholarRankItem,
  type GamificationXpRuleItem,
} from '../../services/gamification.service';
import { RankFormModal } from './RankFormModal';

const BASE_RANK_MIN_XP = 0;

interface XpRuleDraft {
  activityType: GamificationActivityType;
  label: string;
  description: string;
  xpAmount: number;
  failedXpAmount: number;
  isActive: boolean;
}

function toDrafts(rules: GamificationXpRuleItem[]): XpRuleDraft[] {
  return rules.map((rule) => ({
    activityType: rule.activityType,
    label: rule.label || ACTIVITY_TYPE_UI_META[rule.activityType]?.label || '',
    description: rule.description ?? '',
    xpAmount: rule.xpAmount,
    failedXpAmount: rule.failedXpAmount ?? 0,
    isActive: rule.isActive,
  }));
}

function XpRulesEditorForm({
  rules,
  onSaved,
}: {
  rules: GamificationXpRuleItem[];
  onSaved: () => void;
}) {
  const [drafts, setDrafts] = useState<XpRuleDraft[]>(() => toDrafts(rules));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateDraft = (
    activityType: GamificationActivityType,
    patch: Partial<XpRuleDraft>,
  ) => {
    setDrafts((prev) =>
      prev.map((item) =>
        item.activityType === activityType ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await GamificationAdminApiService.updateXpRules(
        drafts.map((item) => ({
          activityType: item.activityType,
          label: item.label.trim() || undefined,
          description: item.description.trim() || null,
          xpAmount: Math.max(0, Math.min(1000, Math.floor(item.xpAmount) || 0)),
          failedXpAmount:
            item.activityType === GamificationActivityType.QUIZ_SUBMITTED
              ? Math.max(0, Math.min(1000, Math.floor(item.failedXpAmount) || 0))
              : null,
          isActive: item.isActive,
        })),
      );
      appToast.success('Đã lưu cấu hình điểm thưởng XP');
      onSaved();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không lưu được cấu hình điểm thưởng XP.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles size={16} className="text-amber-600" />
            Quy tắc điểm thưởng XP theo hoạt động
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Thay đổi có hiệu lực ngay cho các hoạt động học tập phát sinh sau khi lưu.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving || drafts.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B261E] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#701D17] disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Lưu cấu hình XP
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Hoạt động</th>
              <th className="px-4 py-3">XP thưởng</th>
              <th className="px-4 py-3">XP chưa đạt (Quiz)</th>
              <th className="px-4 py-3">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {drafts.map((item) => {
              const meta = ACTIVITY_TYPE_UI_META[item.activityType];
              const Icon = ACHIEVEMENT_ICON_MAP[meta?.iconKey ?? 'Sparkles'] ?? Sparkles;
              const isQuiz = item.activityType === GamificationActivityType.QUIZ_SUBMITTED;

              return (
                <tr key={item.activityType} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 max-w-sm">
                        <div className="font-bold text-slate-900">
                          {item.label || meta?.label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.description || meta?.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        aria-label={`XP thưởng cho ${item.label}`}
                        value={item.xpAmount}
                        onChange={(e) =>
                          updateDraft(item.activityType, {
                            xpAmount: Number(e.target.value),
                          })
                        }
                        className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-bold text-slate-900 outline-none focus:border-[#8B261E] focus:bg-white"
                      />
                      <span className="font-semibold text-slate-500">XP</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {isQuiz ? (
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          aria-label="XP khi làm Quiz chưa đạt"
                          value={item.failedXpAmount}
                          onChange={(e) =>
                            updateDraft(item.activityType, {
                              failedXpAmount: Number(e.target.value),
                            })
                          }
                          className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-bold text-slate-900 outline-none focus:border-[#8B261E] focus:bg-white"
                        />
                        <span className="font-semibold text-slate-500">XP</span>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(item.activityType, { isActive: !item.isActive })
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        item.isActive
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {item.isActive ? 'Đang bật' : 'Đã tắt'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {drafts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                  Chưa có quy tắc điểm XP nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </form>
  );
}

interface RankAndXpConfigPanelProps {
  ranks: AdminScholarRankItem[];
  xpRules: GamificationXpRuleItem[];
  onRefresh: () => void;
}

export function RankAndXpConfigPanel({
  ranks,
  xpRules,
  onRefresh,
}: RankAndXpConfigPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRank, setEditingRank] = useState<AdminScholarRankItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminScholarRankItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const orderedRanks = [...ranks].sort((a, b) => a.minXp - b.minXp);
  const xpRulesKey = xpRules
    .map((r) => `${r.activityType}:${r.xpAmount}:${r.failedXpAmount ?? ''}:${r.isActive}`)
    .join('|');

  const toggleRankActive = async (item: AdminScholarRankItem) => {
    setActionError(null);
    try {
      await GamificationAdminApiService.updateRank(item.id, {
        isActive: !item.isActive,
      });
      onRefresh();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Không đổi được trạng thái cấp bậc.'));
    }
  };

  const confirmDeleteRank = async () => {
    if (!pendingDelete) return;
    setActionError(null);
    try {
      await GamificationAdminApiService.deleteRank(pendingDelete.id);
      appToast.success('Đã xoá cấp bậc sử học');
      setPendingDelete(null);
      onRefresh();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Không xoá được cấp bậc.'));
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          {actionError}
        </div>
      )}

      {/* Khối 1: Quản lý Cấp bậc sử học */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Award size={16} className="text-[#8B261E]" />
              Danh mục Cấp bậc sử học ({orderedRanks.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Hệ thống tự xếp cấp theo mốc XP tăng dần và luôn bảo vệ cấp khởi đầu (0 XP).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingRank(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B261E] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#701D17] cursor-pointer"
          >
            <Plus size={14} /> Thêm cấp bậc
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Cấp</th>
                <th className="px-4 py-3">Danh hiệu</th>
                <th className="px-4 py-3">Mốc XP</th>
                <th className="px-4 py-3">Học viên</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orderedRanks.map((item, idx) => {
                const Icon = ACHIEVEMENT_ICON_MAP[item.iconKey ?? 'Award'] ?? Award;
                const isBaseRank = item.minXp === BASE_RANK_MIN_XP;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-extrabold text-slate-500">
                      Cấp {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-rose-50 text-[#8B261E] border border-rose-200">
                          <Icon size={16} />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{item.label}</div>
                          <div className="font-mono text-[10.5px] text-slate-400">
                            {item.code}
                          </div>
                          {item.description && (
                            <div className="mt-0.5 text-[11px] text-slate-500 max-w-xs line-clamp-1">
                              {item.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-700">
                      {item.minXp} XP
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {item.learnerCount} người
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={isBaseRank}
                        onClick={() => void toggleRankActive(item)}
                        title={
                          isBaseRank
                            ? 'Không thể tắt cấp bậc khởi đầu (0 XP)'
                            : 'Bật/tắt cấp bậc'
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                          item.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {item.isActive ? 'Đang bật' : 'Đã tắt'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRank(item);
                            setModalOpen(true);
                          }}
                          title="Chỉnh sửa cấp bậc"
                          aria-label="Chỉnh sửa cấp bậc"
                          className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={isBaseRank}
                          onClick={() => setPendingDelete(item)}
                          title={
                            isBaseRank
                              ? 'Không thể xoá cấp bậc khởi đầu (0 XP)'
                              : 'Xoá cấp bậc'
                          }
                          aria-label="Xoá cấp bậc"
                          className="grid size-8 place-items-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {orderedRanks.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Chưa có cấp bậc nào trong hệ thống.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Khối 2: Quy tắc điểm XP (keyed để tránh setState trong useEffect) */}
      <XpRulesEditorForm key={xpRulesKey} rules={xpRules} onSaved={onRefresh} />

      {modalOpen && (
        <RankFormModal
          initial={editingRank}
          onClose={() => setModalOpen(false)}
          onSaved={onRefresh}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void confirmDeleteRank()}
        title="Xoá cấp bậc sử học"
        message={
          pendingDelete
            ? `Bạn có chắc muốn xoá cấp bậc "${pendingDelete.label}" (${pendingDelete.minXp} XP)?`
            : ''
        }
        confirmLabel="Xoá cấp bậc"
        tone="danger"
      />
    </div>
  );
}
