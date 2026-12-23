'use client';

import type { CSSProperties, MouseEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import {
  HIERARCHY_ALL_ROOTS_ID,
  HierarchyTreeAccent,
  computeInitialExpandedIds,
  filterAndFlattenHierarchy,
  type HierarchyTreeOption,
} from './hierarchy-tree-picker.util';
import './hierarchy-tree-picker.css';

export interface HierarchyTreePickerProps {
  readonly options: readonly HierarchyTreeOption[];
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly ariaLabel: string;
  readonly accent?: HierarchyTreeAccent;
  readonly unitLabel?: string;
  readonly searchPlaceholder?: string;
  readonly emptyText?: string;
}

const KEY_ESCAPE = 'Escape';

const ACCENT_CLASS_MAP: Record<HierarchyTreeAccent, string> = {
  [HierarchyTreeAccent.DEFAULT]: 'is-accent-crimson',
  [HierarchyTreeAccent.CRIMSON]: 'is-accent-crimson',
  [HierarchyTreeAccent.BLUE]: 'is-accent-blue',
};

/**
 * Bộ chọn cây phân cấp dạng Popover dùng chung (HISGO editorial theme).
 * Không phụ thuộc domain (`Era`, `TopicItem`, ...); hỗ trợ tìm kiếm tiếng Việt không dấu,
 * lọc nhanh nhánh gốc động, thu/mở nhánh và đóng bằng `Escape` hoặc click ngoài.
 */
export function HierarchyTreePicker({
  options,
  value,
  onChange,
  ariaLabel,
  accent = HierarchyTreeAccent.DEFAULT,
  unitLabel = 'mốc',
  searchPlaceholder = 'Tìm kiếm nhanh...',
  emptyText = 'Không tìm thấy mục phù hợp.',
}: HierarchyTreePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [rootFilterId, setRootFilterId] = useState(HIERARCHY_ALL_ROOTS_ID);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() =>
    computeInitialExpandedIds(options, value),
  );

  const rootOptions = useMemo(
    () => options.filter((opt) => opt.depth === 0),
    [options],
  );
  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) ?? options[0],
    [options, value],
  );

  const { visibleItems, matchedCount, totalScopedCount, effectiveExpandedIds } = useMemo(
    () =>
      filterAndFlattenHierarchy(options, {
        query: searchQuery,
        rootFilterId,
        expandedIds,
      }),
    [options, searchQuery, rootFilterId, expandedIds],
  );

  const expandableIds = useMemo(
    () => options.filter((opt) => opt.hasChildren).map((opt) => opt.id),
    [options],
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideMouseDown = (event: globalThis.MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KEY_ESCAPE) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    searchInputRef.current?.focus();

    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggleOpen = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setSearchQuery('');
    setRootFilterId(HIERARCHY_ALL_ROOTS_ID);
    setExpandedIds(computeInitialExpandedIds(options, value));
    setIsOpen(true);
  };

  const handleToggleBranch = (optionId: string, event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(optionId)) {
        next.delete(optionId);
      } else {
        next.add(optionId);
      }
      return next;
    });
  };

  const handleSelectOption = (optionId: string) => {
    onChange(optionId);
    setIsOpen(false);
  };

  const handleExpandAll = () => {
    setExpandedIds(new Set(expandableIds));
  };

  const handleCollapseAll = () => {
    setExpandedIds(new Set(rootOptions.map((opt) => opt.id)));
  };

  const accentClass = ACCENT_CLASS_MAP[accent];

  return (
    <div
      ref={rootRef}
      className={`htp-root ${accentClass} ${isOpen ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="htp-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-selected-value={selectedOption?.id ?? ''}
        onClick={handleToggleOpen}
      >
        <span className="htp-trigger-main">
          {selectedOption?.parentTitle && (
            <span className="htp-trigger-crumb">
              {selectedOption.parentTitle} ›
            </span>
          )}
          <span className="htp-trigger-title">
            {selectedOption?.title ?? 'Chọn mục'}
          </span>
        </span>
        <span className="htp-trigger-meta">
          {typeof selectedOption?.badgeCount === 'number' && (
            <span className="htp-badge">
              {selectedOption.badgeCount.toLocaleString('vi-VN')} {unitLabel}
            </span>
          )}
          <ChevronDown size={15} className="htp-chevron" />
        </span>
      </button>

      {isOpen && (
        <div className="htp-popover">
          <div className="htp-search-box">
            <Search size={14} className="htp-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="htp-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={`Tìm kiếm trong ${ariaLabel}`}
            />
            {searchQuery && (
              <button
                type="button"
                className="htp-search-clear"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchQuery('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {rootOptions.length >= 2 && (
            <div className="htp-root-pills" role="group" aria-label="Lọc theo nhánh gốc">
              <button
                type="button"
                className={`htp-root-pill ${rootFilterId === HIERARCHY_ALL_ROOTS_ID ? 'is-active' : ''}`}
                onClick={() => setRootFilterId(HIERARCHY_ALL_ROOTS_ID)}
              >
                Tất cả
              </button>
              {rootOptions.map((root) => (
                <button
                  key={root.id}
                  type="button"
                  className={`htp-root-pill ${rootFilterId === root.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setRootFilterId(root.id);
                    setExpandedIds((prev) => new Set(prev).add(root.id));
                  }}
                >
                  {root.title}
                </button>
              ))}
            </div>
          )}

          <div className="htp-list" role="listbox" aria-label={ariaLabel}>
            {visibleItems.length === 0 ? (
              <div className="htp-empty">{emptyText}</div>
            ) : (
              visibleItems.map((opt) => {
                const isSelected = opt.id === selectedOption?.id;
                const isExpanded = effectiveExpandedIds.has(opt.id);
                const rowStyle = { '--htp-depth': opt.depth } as CSSProperties;

                return (
                  <div
                    key={opt.id}
                    role="option"
                    aria-selected={isSelected}
                    className={`htp-row ${opt.depth === 0 ? 'is-root' : ''} ${isSelected ? 'is-selected' : ''}`}
                    style={rowStyle}
                    onClick={() => handleSelectOption(opt.id)}
                  >
                    {opt.depth > 0 &&
                      Array.from({ length: opt.depth }, (_, level) => (
                        <span
                          key={level}
                          className="htp-guide-rail"
                          style={{ left: `${18 + level * 18}px` }}
                        />
                      ))}

                    {opt.hasChildren ? (
                      <button
                        type="button"
                        className="htp-toggle"
                        aria-label={`${isExpanded ? 'Thu gọn' : 'Mở rộng'} ${opt.title}`}
                        onClick={(e) => handleToggleBranch(opt.id, e)}
                      >
                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                    ) : (
                      <span className="htp-toggle-spacer" />
                    )}

                    <span className="htp-row-text">
                      <span className="htp-row-title">{opt.title}</span>
                      {opt.subtitle && (
                        <span className="htp-row-subtitle">{opt.subtitle}</span>
                      )}
                    </span>

                    <span className="htp-row-end">
                      {typeof opt.badgeCount === 'number' && (
                        <span className="htp-row-count">
                          {opt.badgeCount.toLocaleString('vi-VN')}
                        </span>
                      )}
                      {isSelected && <Check size={14} strokeWidth={2.5} className="htp-check" />}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="htp-footer">
            <span>
              {matchedCount} / {totalScopedCount} mục
            </span>
            {expandableIds.length > 0 && !searchQuery.trim() && (
              <span className="htp-footer-actions">
                <button
                  type="button"
                  className="htp-footer-btn"
                  onClick={handleExpandAll}
                >
                  Mở tất cả
                </button>
                <button
                  type="button"
                  className="htp-footer-btn"
                  onClick={handleCollapseAll}
                >
                  Thu gọn
                </button>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
