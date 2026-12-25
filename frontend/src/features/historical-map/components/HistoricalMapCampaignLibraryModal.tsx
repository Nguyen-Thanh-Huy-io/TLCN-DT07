'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FolderTree, Search, X } from 'lucide-react';
import { normalizeVietnameseText } from '@/components/common/hierarchy-tree-picker.util';
import { expandCategorySubtreeIds } from '@/components/filters/CategoryHierarchyFilterSection';
import {
  TreeSelectModal,
  type TreeSelectNode,
} from '@/components/common/TreeSelectModal';
import type { PublicTopicRef } from '@/services/public/public-content.service';

export interface CampaignLibraryItem {
  readonly slug: string;
  readonly title: string;
  readonly topicId: string | null;
  readonly topicName: string | null;
  readonly nodeCount: number;
  readonly dateRangeLabel: string | null;
}

export interface HistoricalMapCampaignLibraryModalProps {
  readonly open: boolean;
  readonly items: readonly CampaignLibraryItem[];
  readonly topics?: readonly PublicTopicRef[];
  readonly selectedSlug: string;
  readonly onSelect: (slug: string) => void;
  readonly onClose: () => void;
}

const KEY_ESCAPE = 'Escape';
const EMPTY_TOPICS: readonly PublicTopicRef[] = [];

function matchesSearchQuery(item: CampaignLibraryItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = normalizeVietnameseText(
    [item.title, item.topicName ?? '', item.dateRangeLabel ?? ''].join(' '),
  );
  return haystack.includes(normalizedQuery);
}

function formatCampaignSubtitle(item: CampaignLibraryItem): string {
  const parts: string[] = [];
  const trimmedTopic = item.topicName?.trim();
  if (trimmedTopic) {
    parts.push(trimmedTopic);
  }
  parts.push(`${item.nodeCount} mốc`);
  const trimmedRange = item.dateRangeLabel?.trim();
  if (trimmedRange) {
    parts.push(trimmedRange);
  }
  return parts.join(' · ');
}

function CampaignLibraryCard({
  item,
  isSelected,
  onSelect,
}: {
  readonly item: CampaignLibraryItem;
  readonly isSelected: boolean;
  readonly onSelect: (slug: string) => void;
}) {
  const subtitle = formatCampaignSubtitle(item);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.slug)}
      aria-pressed={isSelected}
      className={`flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-colors ${
        isSelected
          ? 'border-[#7A1F24]/55 bg-[#F8EBDC] text-[#4F3B2C] shadow-sm'
          : 'border-[#B8893F]/30 bg-white/85 text-[#4F3B2C] hover:border-[#B8893F]/60 hover:bg-[#FAF2E1]'
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block whitespace-normal break-words font-serif text-sm font-bold leading-snug text-[#5C191C]">
          {item.title}
        </span>
        <span className="mt-1 block whitespace-normal break-words text-xs leading-snug text-[#6F5744]">
          {subtitle}
        </span>
      </span>
      {isSelected ? (
        <span
          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7A1F24] text-[#FFF6E3]"
          aria-hidden="true"
        >
          <Check size={12} strokeWidth={2.75} />
        </span>
      ) : null}
    </button>
  );
}

interface CampaignLibraryDialogProps {
  readonly items: readonly CampaignLibraryItem[];
  readonly topics: readonly PublicTopicRef[];
  readonly selectedSlug: string;
  readonly onSelect: (slug: string) => void;
  readonly onClose: () => void;
}

function buildTopicTreeSelectNodes(topics: readonly PublicTopicRef[]): TreeSelectNode[] {
  const byId = new Map<string, TreeSelectNode>();
  for (const topic of topics) {
    byId.set(topic.id, {
      id: topic.id,
      label: topic.name,
      selectable: true,
      selectChildrenOnClick: false,
      children: [],
    });
  }
  const roots: TreeSelectNode[] = [];
  for (const topic of topics) {
    const node = byId.get(topic.id);
    if (!node) continue;
    const parent = topic.parentId ? byId.get(topic.parentId) : undefined;
    if (parent && parent.children) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function CampaignLibraryDialog({
  items,
  topics,
  selectedSlug,
  onSelect,
  onClose,
}: CampaignLibraryDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchInputRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KEY_ESCAPE && !topicModalOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, topicModalOpen]);

  const topicNodes = useMemo(
    () =>
      topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        slug: topic.slug,
        parentId: topic.parentId ?? null,
      })),
    [topics],
  );

  const treeNodes = useMemo(() => buildTopicTreeSelectNodes(topics), [topics]);

  const allowedTopicIds = useMemo(
    () => expandCategorySubtreeIds(selectedTopicIds, topicNodes),
    [selectedTopicIds, topicNodes],
  );
  const hasActiveTopicFilter = selectedTopicIds.length > 0;

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeVietnameseText(searchQuery);
    return items.filter((item) => {
      if (allowedTopicIds.size > 0 && (!item.topicId || !allowedTopicIds.has(item.topicId))) {
        return false;
      }
      return matchesSearchQuery(item, normalizedQuery);
    });
  }, [items, allowedTopicIds, searchQuery]);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const handleSelectItem = (slug: string) => {
    onSelect(slug);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[600] flex items-center justify-center bg-[#2B1D14]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-library-modal-title"
      onClick={handleBackdropClick}
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#B8893F]/40 bg-[#FFFBF2] text-[#4F3B2C] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#B8893F]/25 px-5 py-4">
          <div>
            <h2
              id="campaign-library-modal-title"
              className="m-0 font-serif text-lg font-bold text-[#5C191C]"
            >
              Thư viện chiến dịch &amp; biến động địa giới
            </h2>
            <p className="m-0 mt-0.5 text-xs text-[#6F5744]">
              Chọn một chuyên đề bản đồ để khám phá các mốc thời gian và không gian lịch sử.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thư viện chiến dịch"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#B8893F]/30 bg-white text-[#6B4C1F] transition-colors hover:bg-[#F3E7CC]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#B8893F]/20 px-5 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex min-w-0 flex-1 items-center">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 text-[#8A7058]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Tìm chiến dịch, chủ đề, khoảng thời gian (hỗ trợ gõ không dấu)..."
                aria-label="Tìm kiếm chiến dịch"
                className="w-full rounded-xl border border-[#B8893F]/35 bg-white/90 py-2 pl-9 pr-3 text-sm text-[#4F3B2C] placeholder:text-[#8A7058]/75 focus:border-[#B8893F] focus:outline-none focus:ring-2 focus:ring-[#B8893F]/25"
              />
            </div>

            {treeNodes.length > 0 && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTopicModalOpen(true)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    hasActiveTopicFilter
                      ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FFF6E3]'
                      : 'border-[#B8893F]/40 bg-white text-[#5C191C] hover:bg-[#F3E7CC]'
                  }`}
                >
                  <FolderTree size={14} aria-hidden="true" />
                  <span>
                    Lọc theo Chủ đề
                    {hasActiveTopicFilter ? ` (${selectedTopicIds.length})` : ''}
                  </span>
                </button>
                {hasActiveTopicFilter && (
                  <button
                    type="button"
                    onClick={() => setSelectedTopicIds([])}
                    aria-label="Xóa lọc chủ đề"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#7A1F24] transition hover:bg-[#F3E7CC]"
                  >
                    <X size={13} aria-hidden="true" />
                    <span className="hidden sm:inline">Xóa lọc</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-[#B8893F]/25 bg-white/75 px-4 py-10 text-center text-sm text-[#6F5744]">
              Không tìm thấy chiến dịch phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredItems.map((item) => (
                <CampaignLibraryCard
                  key={item.slug}
                  item={item}
                  isSelected={item.slug === selectedSlug}
                  onSelect={handleSelectItem}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <TreeSelectModal
        isOpen={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        title="Lọc theo Chủ đề"
        subtitle="Chọn một chủ đề gốc hoặc nhánh con để lọc danh sách bản đồ"
        nodes={treeNodes}
        selectedIds={selectedTopicIds}
        onChangeSelected={setSelectedTopicIds}
        multiple={true}
        unitLabel="chủ đề"
        searchPlaceholder="Tìm nhanh chủ đề..."
        zIndexClassName="z-[650]"
      />
    </div>
  );
}

export function HistoricalMapCampaignLibraryModal({
  open,
  items,
  topics = EMPTY_TOPICS,
  selectedSlug,
  onSelect,
  onClose,
}: HistoricalMapCampaignLibraryModalProps) {
  if (!open) return null;

  return (
    <CampaignLibraryDialog
      items={items}
      topics={topics}
      selectedSlug={selectedSlug}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}
