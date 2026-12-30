'use client';

import React, { useState } from 'react';
import { Icon } from '@/components/icons/Icon';
import { IconName, KeyboardKey } from '@/constants/enums';
import type { TopicItem } from '@/types/models';
import type { ParentBreadcrumb } from '../hooks/useTopicEditor';

const CARD_CLS = 'bg-white border border-slate-200 rounded-xl p-5';
const STEPPER_BTN_CLS =
  'px-2.5 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition font-bold text-xs cursor-pointer select-none';

export interface TopicCoreFieldsCardProps {
  name: string;
  description: string;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}

/** Khối 01 — tên và mô tả chủ đề. */
export function TopicCoreFieldsCard({ name, description, onNameChange, onDescriptionChange }: TopicCoreFieldsCardProps) {
  return (
    <div className={CARD_CLS}>
      <h2 className="text-sm font-semibold text-slate-900 mb-4">
        Thông tin chủ đề
      </h2>

      <div className="space-y-4">
        <label className="block">
          <span className="text-xs font-medium text-slate-700 block mb-1">
            Tên chủ đề <b className="text-rose-500">*</b>
          </span>
          <input
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Ví dụ: Lịch sử Châu Âu: Thời kỳ Khai sáng và Cách mạng"
            required
            className="w-full text-sm font-medium px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 transition"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-700 block mb-1">Mô tả</span>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Bối cảnh lịch sử, phạm vi kiến thức chính của chủ đề..."
            className="w-full text-xs px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 transition leading-relaxed"
          />
        </label>
      </div>
    </div>
  );
}

export interface TopicHierarchyCardProps {
  hasParent: boolean;
  rootLabel: string;
  breadcrumb: ParentBreadcrumb;
  displayOrder: number;
  orderExplanation: string;
  onOpenParentPicker: () => void;
  onDisplayOrderChange: (order: number) => void;
}

/** Khối 02 — chủ đề cấp trên và thứ tự hiển thị trong nhánh. */
export function TopicHierarchyCard({
  hasParent,
  rootLabel,
  breadcrumb,
  displayOrder,
  orderExplanation,
  onOpenParentPicker,
  onDisplayOrderChange,
}: TopicHierarchyCardProps) {
  return (
    <div className={`${CARD_CLS} space-y-4`}>
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Phân cấp & thứ tự
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">Chọn chủ đề cấp trên và vị trí hiển thị trong nhánh</p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-slate-500 text-xs font-medium shrink-0">Trực thuộc:</span>
          <span className="text-xs font-semibold text-slate-900 truncate" title={breadcrumb.pathText}>
            {hasParent ? breadcrumb.pathText : rootLabel}
          </span>
          <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded shrink-0">
            {breadcrumb.levelName}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenParentPicker}
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Icon name={IconName.FOLDER} size={14} className="text-slate-500" />
          <span>{hasParent ? 'Đổi vị trí' : 'Chọn chủ đề cấp trên'}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-medium text-slate-600 shrink-0">Thứ tự hiển thị:</span>
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => onDisplayOrderChange(Math.max(1, Number(displayOrder || 1) - 1))}
              className={STEPPER_BTN_CLS}
              title="Giảm thứ tự"
            >
              –
            </button>
            <input
              type="number"
              min={1}
              value={displayOrder}
              onChange={(e) => onDisplayOrderChange(Math.max(1, Number(e.target.value)))}
              className="w-12 text-center font-mono text-xs font-bold py-1 border-none focus:outline-none bg-transparent text-slate-900 tabular-nums"
            />
            <button
              type="button"
              onClick={() => onDisplayOrderChange(Number(displayOrder || 0) + 1)}
              className={STEPPER_BTN_CLS}
              title="Tăng thứ tự"
            >
              +
            </button>
          </div>

          <span className="text-xs text-slate-500">{orderExplanation}</span>
        </div>
      </div>
    </div>
  );
}

export interface TopicChildrenManagerProps {
  topicId: string;
  childrenTopics: TopicItem[];
  actionLoading: boolean;
  onOpenAttachPicker: () => void;
  onDetachChild: (id: string, name: string) => void;
  onQuickCreateChild: (name: string) => Promise<void>;
  onNavigateToCreate: () => void;
  onNavigateToEditChild: (childId: string) => void;
}

export function TopicChildrenManager({
  childrenTopics,
  actionLoading,
  onOpenAttachPicker,
  onDetachChild,
  onQuickCreateChild,
  onNavigateToCreate,
  onNavigateToEditChild,
}: TopicChildrenManagerProps) {
  const [isQuickChildOpen, setIsQuickChildOpen] = useState(false);
  const [quickChildName, setQuickChildName] = useState('');
  const [quickCreating, setQuickCreating] = useState(false);

  const handleQuickCreate = async () => {
    const trimmed = quickChildName.trim();
    if (!trimmed) {
      alert('Vui lòng nhập tên chủ đề trực thuộc');
      return;
    }
    try {
      setQuickCreating(true);
      await onQuickCreateChild(trimmed);
      setQuickChildName('');
      setIsQuickChildOpen(false);
    } finally {
      setQuickCreating(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">
            Chủ đề trực thuộc ({childrenTopics.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Các nhánh con nằm trực tiếp dưới chủ đề này
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsQuickChildOpen((prev) => !prev)}
            className={`whitespace-nowrap text-xs font-semibold flex items-center gap-1 px-3 py-1.5 rounded-lg border transition cursor-pointer ${
              isQuickChildOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
            }`}
          >
            <span>{isQuickChildOpen ? 'Đóng' : '+ Tạo nhanh'}</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToCreate}
            className="whitespace-nowrap text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 transition cursor-pointer"
            title="Mở trang tạo đầy đủ"
          >
            <span>Mở trang tạo ↗</span>
          </button>
        </div>
      </div>

      {/* Thanh tạo nhanh chủ đề trực thuộc */}
      {isQuickChildOpen && (
        <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <div className="text-xs font-medium text-slate-700 mb-2">
            Tên chủ đề trực thuộc mới
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={quickChildName}
              onChange={(e) => setQuickChildName(e.target.value)}
              onKeyDown={(e) => e.key === KeyboardKey.ENTER && handleQuickCreate()}
              placeholder="Nhập tên chủ đề trực thuộc..."
              autoFocus
              disabled={quickCreating}
              className="min-w-0 flex-1 text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-500"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsQuickChildOpen(false);
                  setQuickChildName('');
                }}
                disabled={quickCreating}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleQuickCreate}
                disabled={quickCreating || !quickChildName.trim()}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition cursor-pointer whitespace-nowrap"
              >
                {quickCreating ? 'Đang tạo...' : 'Tạo ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Danh sách chủ đề trực thuộc hiện tại */}
      {childrenTopics.length > 0 ? (
        <div className="space-y-2 mb-4">
          {childrenTopics.map((child) => (
            <div
              key={child.id}
              className="flex items-center justify-between bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-lg text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Icon name={IconName.FOLDER} size={15} className="text-slate-400 shrink-0" />
                <span className="font-medium text-slate-900 truncate">{child.name}</span>
                {child._count?.lessons !== undefined && (
                  <span className="text-[10px] text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded shrink-0 tabular-nums">
                    {child._count.lessons} bài học
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateToEditChild(child.id)}
                  className="text-[11px] font-medium text-slate-700 hover:text-slate-900 px-2 py-1 rounded hover:bg-white transition cursor-pointer"
                >
                  Xem / Sửa
                </button>
                <button
                  type="button"
                  onClick={() => onDetachChild(child.id, child.name)}
                  disabled={actionLoading}
                  className="text-[11px] font-medium text-rose-600 hover:text-rose-800 px-2 py-1 rounded hover:bg-rose-50 transition cursor-pointer"
                  title="Tách chủ đề này ra thành chủ đề gốc độc lập"
                >
                  Tách ra
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-xs text-slate-500 bg-slate-50/50 border border-dashed border-slate-200 rounded-lg p-5 text-center mb-4">
          Chưa có chủ đề trực thuộc nào.
        </div>
      )}

      {/* Gắn thêm chủ đề hiện có qua hộp thoại cây có tìm kiếm */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
        <span className="text-xs text-slate-500">
          Chuyển một chủ đề khác vào làm nhánh con của chủ đề này
        </span>
        <button
          type="button"
          onClick={onOpenAttachPicker}
          disabled={actionLoading}
          className="inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Icon name={IconName.FOLDER} size={13} className="text-slate-500" />
          <span>{actionLoading ? 'Đang gắn...' : 'Chọn chủ đề để gắn'}</span>
        </button>
      </div>
    </div>
  );
}
