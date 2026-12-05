'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Search, X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { ALL_TOPICS_ID, type QuizTopicOption } from '../utils/practice-quiz.helper';

const BASE_INDENT_PX = 12;
const DEPTH_STEP_PX = 16;

function foldVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export interface TopicFilterDropdownProps {
  readonly selectedTopicId: string;
  readonly onSelectTopic: (topicId: string) => void;
  readonly topics: readonly QuizTopicOption[];
  readonly totalCount: number;
  readonly disabled: boolean;
}

/** Bộ lọc chủ đề dạng Popover tìm kiếm được, phân cấp rõ ràng thay cho native <select>. */
export function TopicFilterDropdown({
  selectedTopicId,
  onSelectTopic,
  topics,
  totalCount,
  disabled,
}: TopicFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTopic = useMemo(
    () => topics.find((item) => item.id === selectedTopicId) ?? null,
    [topics, selectedTopicId],
  );

  const filteredTopics = useMemo(() => {
    const keyword = foldVietnamese(searchText);
    if (!keyword) return topics;
    return topics.filter((item) => foldVietnamese(item.name).includes(keyword));
  }, [topics, searchText]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setSearchText('');
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
      return next;
    });
  };

  const handlePick = (topicId: string) => {
    onSelectTopic(topicId);
    setOpen(false);
    setSearchText('');
  };

  const triggerLabel = selectedTopic ? selectedTopic.name : 'Tất cả chủ đề';
  const triggerCount = selectedTopic ? selectedTopic.count : totalCount;
  const isFiltered = selectedTopicId !== ALL_TOPICS_ID;

  return (
    <div ref={containerRef} className="relative sm:w-80">
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Lọc theo chủ đề"
        className={`flex w-full items-center gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm transition outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
          open || isFiltered
            ? 'border-[#8B261E] ring-2 ring-[#8B261E]/15'
            : 'border-stone-200 hover:border-stone-300'
        }`}
      >
        <BookOpen
          size={16}
          className={`shrink-0 ${isFiltered ? 'text-[#8B261E]' : 'text-stone-400'}`}
        />
        <span className="min-w-0 flex-1 truncate font-medium text-stone-800">{triggerLabel}</span>
        <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
          {triggerCount}
        </span>
        {isFiltered && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Bỏ lọc chủ đề"
            onClick={(e) => {
              e.stopPropagation();
              handlePick(ALL_TOPICS_ID);
            }}
            onKeyDown={(e) => {
              if (e.key === KeyboardKey.ENTER || e.key === KeyboardKey.SPACE) {
                e.preventDefault();
                e.stopPropagation();
                handlePick(ALL_TOPICS_ID);
              }
            }}
            className="grid size-5 shrink-0 place-items-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X size={13} />
          </span>
        )}
        <ChevronDown
          size={15}
          className={`shrink-0 text-stone-400 transition-transform ${open ? 'rotate-180 text-[#8B261E]' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chọn chủ đề luyện tập"
          className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl"
        >
          <div className="border-b border-stone-100 p-2.5">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm nhanh chủ đề..."
                aria-label="Tìm nhanh chủ đề"
                className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 pr-7 pl-8 text-xs text-stone-900 placeholder-stone-400 outline-none focus:border-[#8B261E] focus:bg-white"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Xoá từ khoá tìm chủ đề"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:text-stone-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <ul
            role="listbox"
            aria-label="Danh sách chủ đề"
            className="max-h-72 overflow-y-auto py-1.5"
          >
            {!searchText.trim() && (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={selectedTopicId === ALL_TOPICS_ID}
                  onClick={() => handlePick(ALL_TOPICS_ID)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition cursor-pointer ${
                    selectedTopicId === ALL_TOPICS_ID
                      ? 'bg-[#8B261E]/8 font-bold text-[#8B261E]'
                      : 'font-semibold text-stone-800 hover:bg-stone-50'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Check
                      size={14}
                      className={
                        selectedTopicId === ALL_TOPICS_ID
                          ? 'shrink-0 text-[#8B261E]'
                          : 'shrink-0 opacity-0'
                      }
                    />
                    <span className="truncate">Tất cả chủ đề</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                    {totalCount}
                  </span>
                </button>
              </li>
            )}

            {filteredTopics.length === 0 ? (
              <li className="px-4 py-6 text-center text-xs text-stone-500">
                Không tìm thấy chủ đề phù hợp.
              </li>
            ) : (
              filteredTopics.map((topic) => {
                const isSelected = topic.id === selectedTopicId;
                const indentPx = BASE_INDENT_PX + topic.depth * DEPTH_STEP_PX;
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handlePick(topic.id)}
                      style={{ paddingLeft: `${indentPx}px` }}
                      className={`flex w-full items-center justify-between gap-2 py-2 pr-3 text-left text-xs transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#8B261E]/8 font-bold text-[#8B261E]'
                          : topic.depth === 0
                            ? 'font-medium text-stone-800 hover:bg-stone-50'
                            : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {isSelected ? (
                          <Check size={13} className="shrink-0 text-[#8B261E]" />
                        ) : topic.depth > 0 ? (
                          <span className="shrink-0 text-stone-300" aria-hidden="true">
                            └
                          </span>
                        ) : (
                          <span className="w-[13px] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate" title={topic.name}>
                          {topic.name}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isSelected
                            ? 'bg-[#8B261E]/15 text-[#8B261E]'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {topic.count}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
