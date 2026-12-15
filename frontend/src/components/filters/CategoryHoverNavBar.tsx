'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import type { PublicCategory } from '@/services/public/public-content.service';
import { collectCategoryNodeLineage } from './CategoryHierarchyFilterSection';
import { CategoryMegaMenuPreviewColumn } from './CategoryMegaMenuPreviewColumn';

const HOVER_CLOSE_DELAY_MS = 160;
const MEGA_MENU_ESTIMATED_WIDTH_PX = 590;
const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]';

const SHORT_TAB_LABEL_BY_SLUG: Readonly<Record<string, string>> = {
  'trieu-dai': 'Triều đại',
  'nhan-vat': 'Nhân vật',
  'su-kien': 'Sự kiện',
  'di-tich': 'Địa danh',
  'van-hoa-khao-co': 'Văn hóa',
  'the-che-xa-hoi': 'Thể chế',
  'tac-pham-tu-lieu': 'Tác phẩm',
};

function resolveShortTabLabel(category: PublicCategory): string {
  const mapped = SHORT_TAB_LABEL_BY_SLUG[category.slug.toLocaleLowerCase('vi')];
  if (mapped) return mapped;
  return category.name.split(/[&,–-]/)[0]?.trim() || category.name;
}

function buildChildrenIndex(categories: PublicCategory[]): Map<string, PublicCategory[]> {
  const map = new Map<string, PublicCategory[]>();
  for (const cat of categories) {
    if (!cat.parentId) continue;
    const list = map.get(cat.parentId) ?? [];
    list.push(cat);
    map.set(cat.parentId, list);
  }
  return map;
}

function CascadingSubmenuColumn({
  items,
  branchCategoryCounts,
  activeIds,
  hoveredId,
  onHoverItem,
  onSelectItem,
}: {
  items: PublicCategory[];
  branchCategoryCounts: Map<string, number>;
  activeIds: Set<string>;
  hoveredId: string | null;
  onHoverItem: (id: string) => void;
  onSelectItem: (cat: PublicCategory) => void;
}) {
  return (
    <ul className="w-[245px] space-y-0.5 p-2" role="menu">
      {items.map((item) => {
        const count = branchCategoryCounts.get(item.id) ?? 0;
        const isActive = activeIds.has(item.id);
        const isHovered = hoveredId === item.id;
        return (
          <li key={item.id} role="none">
            <button
              type="button"
              role="menuitem"
              onMouseEnter={() => onHoverItem(item.id)}
              onFocus={() => onHoverItem(item.id)}
              onClick={() => onSelectItem(item)}
              className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-transparent px-3 py-2 text-left text-xs transition-all duration-150 ${FOCUS_RING_CLASS} ${
                isHovered
                  ? 'bg-[#7A1F24] font-bold text-[#FFF8EC] shadow-xs'
                  : isActive
                    ? 'border-[#7A1F24]/35 bg-[#F5E9D4] font-bold text-[#7A1F24]'
                    : 'font-medium text-[#2D1A10] hover:bg-[#7A1F24] hover:font-bold hover:text-[#FFF8EC]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {isActive && (
                  <Check
                    size={13}
                    className={`shrink-0 ${isHovered ? 'text-[#FDE4BF]' : 'text-[#7A1F24]'}`}
                  />
                )}
                <span className="truncate">{item.name}</span>
              </span>
              <span
                className={`flex shrink-0 items-center gap-1 text-[11px] tabular-nums ${
                  isHovered
                    ? 'font-semibold text-[#FDE4BF]'
                    : isActive
                      ? 'font-semibold text-[#7A1F24]'
                      : 'text-[#635343]'
                }`}
              >
                <span>{count.toLocaleString('vi-VN')}</span>
                <ChevronRight
                  size={13}
                  className={
                    isHovered
                      ? 'translate-x-0.5 text-[#FDE4BF] transition-transform'
                      : isActive
                        ? 'text-[#7A1F24]'
                        : 'text-[#8C7B68]'
                  }
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface CategoryHoverNavBarProps {
  categories: PublicCategory[];
  branchCategoryCounts: Map<string, number>;
  selectedRootId: string | null;
  selectedSubIds: string[];
  totalCount: number;
  onSelectAll: () => void;
  onSelectCategory: (rootId: string, subLineageIds: string[]) => void;
}

/**
 * Thanh tab chuyên mục gạch chân 1 hàng kết hợp Hover Layer (Mega Menu 2 cột):
 * - Cấp 1: Tab gạch chân tối giản (không khung bọc, không viền/nền/icon/chevron).
 * - Hover vào tab có danh mục con → bung lớp Mega Menu (cấp 2 + cấp 3 kèm ô tìm nhanh).
 */
export function CategoryHoverNavBar({
  categories,
  branchCategoryCounts,
  selectedRootId,
  selectedSubIds,
  totalCount,
  onSelectAll,
  onSelectCategory,
}: CategoryHoverNavBarProps) {
  const navRef = useRef<HTMLElement>(null);
  const scrollRowRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [openRootId, setOpenRootId] = useState<string | null>(null);
  const [hoveredLevel2Id, setHoveredLevel2Id] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [menuLeftPx, setMenuLeftPx] = useState(0);
  const [showRightFade, setShowRightFade] = useState(false);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories],
  );
  const childrenByParent = useMemo(() => buildChildrenIndex(categories), [categories]);

  const activeIdSet = useMemo(() => {
    const set = new Set<string>(selectedSubIds);
    if (selectedRootId) set.add(selectedRootId);
    return set;
  }, [selectedRootId, selectedSubIds]);

  const isAllActive = !selectedRootId && selectedSubIds.length === 0;

  const updateRightFade = useCallback(() => {
    const el = scrollRowRef.current;
    if (!el) return;
    setShowRightFade(el.scrollWidth - el.clientWidth - el.scrollLeft > 6);
  }, []);

  useEffect(() => {
    updateRightFade();
    window.addEventListener('resize', updateRightFade);
    return () => window.removeEventListener('resize', updateRightFade);
  }, [updateRightFade, rootCategories.length]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) return;
    activeTabRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [selectedRootId, isAllActive]);

  const cancelScheduledClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const closeMenuImmediately = () => {
    cancelScheduledClose();
    setSearchFocused(false);
    setOpenRootId(null);
    setHoveredLevel2Id(null);
  };

  const scheduleClose = () => {
    if (searchFocused) return;
    cancelScheduledClose();
    closeTimerRef.current = setTimeout(() => {
      setOpenRootId(null);
      setHoveredLevel2Id(null);
    }, HOVER_CLOSE_DELAY_MS);
  };

  useEffect(() => () => cancelScheduledClose(), []);

  useEffect(() => {
    if (!openRootId) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        closeMenuImmediately();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        closeMenuImmediately();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  });

  const handleEnterRoot = (rootId: string, triggerEl: HTMLElement | null) => {
    const children = childrenByParent.get(rootId) ?? [];
    cancelScheduledClose();
    if (children.length === 0) {
      if (!searchFocused) setOpenRootId(null);
      return;
    }
    setOpenRootId(rootId);
    const activeChild = children.find((c) => activeIdSet.has(c.id));
    setHoveredLevel2Id(activeChild?.id ?? children[0]?.id ?? null);

    if (triggerEl && navRef.current) {
      const navRect = navRef.current.getBoundingClientRect();
      const triggerRect = triggerEl.getBoundingClientRect();
      const desiredLeft = triggerRect.left - navRect.left;
      const maxLeft = Math.max(0, navRect.width - MEGA_MENU_ESTIMATED_WIDTH_PX);
      setMenuLeftPx(Math.max(0, Math.min(desiredLeft, maxLeft)));
    }
  };

  const handlePickNode = (rootId: string, node: PublicCategory) => {
    closeMenuImmediately();
    if (node.id === rootId) {
      onSelectCategory(rootId, []);
      return;
    }
    const lineage = collectCategoryNodeLineage(node.id, categories);
    const subIds = lineage.filter((n) => n.id !== rootId).map((n) => n.id);
    onSelectCategory(rootId, subIds);
  };

  const openRoot = openRootId
    ? rootCategories.find((c) => c.id === openRootId) ?? null
    : null;
  const openRootChildren = openRoot ? (childrenByParent.get(openRoot.id) ?? []) : [];
  const openRootCount = openRoot ? (branchCategoryCounts.get(openRoot.id) ?? 0) : 0;
  const activePreviewCategory = openRoot
    ? openRootChildren.find((c) => c.id === hoveredLevel2Id) ?? openRootChildren[0] ?? null
    : null;
  const activePreviewCount = activePreviewCategory
    ? (branchCategoryCounts.get(activePreviewCategory.id) ?? openRootCount)
    : 0;

  return (
    <nav
      ref={navRef}
      aria-label="Danh mục bài viết lịch sử"
      className="relative z-20 mb-4"
      onMouseLeave={scheduleClose}
      onMouseEnter={cancelScheduledClose}
    >
      <div className="relative border-b border-[#DDD0B8]">
        <div
          ref={scrollRowRef}
          role="tablist"
          aria-label="Chọn danh mục lịch sử"
          onScroll={updateRightFade}
          className="flex flex-nowrap items-center gap-4 overflow-x-auto pr-10 [scrollbar-width:none] sm:justify-between sm:gap-2 sm:overflow-visible sm:pr-0 [&::-webkit-scrollbar]:hidden"
        >
          <button
            ref={isAllActive ? activeTabRef : undefined}
            type="button"
            role="tab"
            aria-selected={isAllActive}
            onMouseEnter={() => {
              cancelScheduledClose();
              if (!searchFocused) setOpenRootId(null);
            }}
            onClick={() => {
              closeMenuImmediately();
              onSelectAll();
            }}
            className={`group relative -mb-px inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg border-b-2 px-2.5 py-2.5 text-sm whitespace-nowrap transition-all duration-150 ${FOCUS_RING_CLASS} ${
              isAllActive
                ? 'border-[#7A1F24] bg-transparent font-semibold text-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FFF8EC]'
                : 'border-transparent bg-transparent font-medium text-[#2D1A10] hover:border-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FFF8EC]'
            }`}
          >
            <span>Tất cả</span>
            <span
              className={`text-xs font-normal tabular-nums transition-colors ${
                isAllActive
                  ? 'text-[#7A1F24]/80 group-hover:text-[#FDE4BF]'
                  : 'text-[#635343] group-hover:text-[#FDE4BF]'
              }`}
            >
              {totalCount.toLocaleString('vi-VN')}
            </span>
          </button>

          {rootCategories.map((root) => {
            const isSelected = selectedRootId === root.id;
            const isOpen = openRootId === root.id;
            const count = branchCategoryCounts.get(root.id) ?? 0;
            const shortLabel = resolveShortTabLabel(root);

            return (
              <button
                key={root.id}
                ref={isSelected ? activeTabRef : undefined}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-expanded={openRootChildren.length > 0 && isOpen ? true : undefined}
                title={root.name}
                onMouseEnter={(e) => handleEnterRoot(root.id, e.currentTarget)}
                onClick={() => handlePickNode(root.id, root)}
                className={`group relative -mb-px inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg border-b-2 px-2.5 py-2.5 text-sm whitespace-nowrap transition-all duration-150 ${FOCUS_RING_CLASS} ${
                  isOpen
                    ? 'border-[#7A1F24] bg-[#7A1F24] font-semibold text-[#FFF8EC] shadow-xs'
                    : isSelected
                      ? 'border-[#7A1F24] bg-transparent font-semibold text-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FFF8EC]'
                      : 'border-transparent bg-transparent font-medium text-[#2D1A10] hover:border-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FFF8EC]'
                }`}
              >
                <span>{shortLabel}</span>
                <span
                  className={`text-xs font-normal tabular-nums transition-colors ${
                    isOpen
                      ? 'text-[#FDE4BF]'
                      : isSelected
                        ? 'text-[#7A1F24]/80 group-hover:text-[#FDE4BF]'
                        : 'text-[#635343] group-hover:text-[#FDE4BF]'
                  }`}
                >
                  {count.toLocaleString('vi-VN')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mờ dần ở mép phải chỉ trên mobile (<640px) khi còn có thể cuộn ngang */}
        {showRightFade && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[var(--bg-page)] via-[var(--bg-page)]/85 to-transparent sm:hidden"
          />
        )}
      </div>

      {/* Hover Layer (Mega Menu 2 cột: Cấp 2 + Cấp 3 kèm tìm nhanh) */}
      {openRoot && openRootChildren.length > 0 && activePreviewCategory && (
        <div
          style={{ left: `${menuLeftPx}px` }}
          className="absolute top-full z-40 hidden max-w-[calc(100vw-2rem)] pt-1.5 sm:block"
          onMouseEnter={cancelScheduledClose}
          onMouseLeave={scheduleClose}
        >
          <div className="flex overflow-hidden rounded-2xl border border-[#D7C5A1] bg-white shadow-[0_18px_46px_rgba(61,32,20,0.18)] ring-1 ring-black/5">
            <div className="flex flex-col bg-[#FCF9F2]">
              <div className="border-b border-[#EFE4CE] px-3.5 py-2">
                <button
                  type="button"
                  onClick={() => handlePickNode(openRoot.id, openRoot)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1 text-left text-xs font-extrabold text-[#7A1F24] hover:underline ${FOCUS_RING_CLASS}`}
                >
                  <span>Tất cả {openRoot.name}</span>
                  <span className="font-semibold tabular-nums text-[#635343]">
                    {openRootCount.toLocaleString('vi-VN')}
                  </span>
                </button>
              </div>
              <CascadingSubmenuColumn
                items={openRootChildren}
                branchCategoryCounts={branchCategoryCounts}
                activeIds={activeIdSet}
                hoveredId={activePreviewCategory.id}
                onHoverItem={setHoveredLevel2Id}
                onSelectItem={(item) => handlePickNode(openRoot.id, item)}
              />
            </div>

            <CategoryMegaMenuPreviewColumn
              key={activePreviewCategory.id}
              category={activePreviewCategory}
              totalCount={activePreviewCount}
              onSelectAllInCategory={() => handlePickNode(openRoot.id, activePreviewCategory)}
              onNavigateArticle={closeMenuImmediately}
              onSearchFocusChange={setSearchFocused}
            />
          </div>
        </div>
      )}
    </nav>
  );
}
