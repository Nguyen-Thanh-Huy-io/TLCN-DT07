'use client';

import React from 'react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CURRICULUM_STATUS_FILTER_OPTIONS,
  CurriculumStatusFilter,
} from './learning-path-list.util';

function StatusFilterSelect({
  value,
  onSelect,
}: {
  readonly value: CurriculumStatusFilter;
  readonly onSelect: (next: CurriculumStatusFilter) => void;
}) {
  return (
    <select
      aria-label="Lọc theo trạng thái"
      value={value}
      onChange={(e) => {
        const matched = CURRICULUM_STATUS_FILTER_OPTIONS.find(
          (option) => option.value === e.target.value,
        );
        if (matched) onSelect(matched.value);
      }}
      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-slate-400 cursor-pointer"
    >
      {CURRICULUM_STATUS_FILTER_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function CurriculumToolbar({
  search,
  onSearchChange,
  statusFilter,
  onStatusSelect,
  showCollapseToggle,
  areAllCollapsed,
  onToggleAll,
  canManage,
  onCreateThematicPath,
  onCreateTrack,
}: {
  readonly search: string;
  readonly onSearchChange: (value: string) => void;
  readonly statusFilter: CurriculumStatusFilter;
  readonly onStatusSelect: (next: CurriculumStatusFilter) => void;
  readonly showCollapseToggle: boolean;
  readonly areAllCollapsed: boolean;
  readonly onToggleAll: () => void;
  readonly canManage: boolean;
  readonly onCreateThematicPath?: () => void;
  readonly onCreateTrack?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm mạch, chặng, chuyên đề..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-7 text-xs text-slate-800 outline-none focus:border-slate-400"
          />
          {search && (
            <button
              type="button"
              aria-label="Xoá tìm kiếm"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <StatusFilterSelect value={statusFilter} onSelect={onStatusSelect} />

        {showCollapseToggle && (
          <button
            type="button"
            onClick={onToggleAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
          >
            {areAllCollapsed ? (
              <>
                <ChevronsUpDown size={14} />
                <span>Mở rộng</span>
              </>
            ) : (
              <>
                <ChevronsDownUp size={14} />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canManage && onCreateThematicPath && (
          <button
            type="button"
            onClick={onCreateThematicPath}
            className="secondary-button !h-9 !px-3.5 !text-xs font-semibold"
          >
            <Plus size={14} /> Tạo chuyên đề
          </button>
        )}
        {canManage && onCreateTrack && (
          <button
            type="button"
            onClick={onCreateTrack}
            className="primary-button !h-9 !px-3.5 !text-xs font-bold"
          >
            <Plus size={14} /> Tạo mạch mới
          </button>
        )}
      </div>
    </div>
  );
}
