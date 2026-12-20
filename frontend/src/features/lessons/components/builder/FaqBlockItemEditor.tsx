'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { FAQ_DEFAULT_TITLE } from '../../constants/lesson.constants';
import { createBlockUUID } from '../../strategies/row-layout.strategy';
import type { FaqBlockData, FaqQuestionItem } from '../../types/block-builder.types';
import { CompactRichTextField } from './CompactRichTextField';

function FaqEditorRow({
  item,
  index,
  total,
  isExpanded,
  onToggleExpand,
  onPatch,
  onMove,
  onRemove,
}: {
  item: FaqQuestionItem;
  index: number;
  total: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onPatch: (patch: Partial<FaqQuestionItem>) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const headingText = item.question.trim() || 'Chưa nhập câu hỏi...';

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="flex items-center gap-1.5 px-2.5 py-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand();
          }}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
        >
          <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-600">
            {index + 1}
          </span>
          <span
            className={`truncate text-xs font-semibold ${
              item.question.trim() ? 'text-stone-800' : 'italic text-stone-400'
            }`}
          >
            {headingText}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(-1);
            }}
            aria-label="Chuyển câu hỏi lên"
            className="grid size-6 cursor-pointer place-items-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30"
          >
            <ArrowUp size={12} />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(1);
            }}
            aria-label="Chuyển câu hỏi xuống"
            className="grid size-6 cursor-pointer place-items-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30"
          >
            <ArrowDown size={12} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label="Xóa câu hỏi"
            className="grid size-6 cursor-pointer place-items-center rounded text-stone-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 size={12} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            aria-label={isExpanded ? 'Thu gọn câu hỏi' : 'Mở sửa câu hỏi'}
            className="grid size-6 cursor-pointer place-items-center rounded text-stone-500 hover:bg-stone-100"
          >
            <ChevronDown
              size={14}
              className={`transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="space-y-2 border-t border-stone-100 bg-stone-50/50 p-2.5"
        >
          <input
            type="text"
            value={item.question}
            onChange={(e) => onPatch({ question: e.target.value })}
            placeholder="Nhập câu hỏi trọng tâm..."
            className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 focus:border-indigo-500 focus:outline-none"
          />
          <CompactRichTextField
            value={item.answer}
            onChange={(val) => onPatch({ answer: val })}
            placeholder="Nhập câu trả lời (hỗ trợ in đậm, danh sách, Ctrl+K gắn hyperlink)..."
          />
        </div>
      )}
    </div>
  );
}

export interface FaqBlockItemEditorProps {
  data: FaqBlockData;
  onChange: (updates: Partial<FaqBlockData>) => void;
}

export function FaqBlockItemEditor({ data, onChange }: FaqBlockItemEditorProps) {
  const items = Array.isArray(data.items) ? data.items : [];
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const first = items[0];
    return first && !first.question.trim() ? first.id : null;
  });

  const updateItems = (next: FaqQuestionItem[]) => {
    onChange({ items: next });
  };

  const addItem = () => {
    const newItem: FaqQuestionItem = {
      id: createBlockUUID('faq'),
      question: '',
      answer: '',
    };
    updateItems([...items, newItem]);
    setExpandedId(newItem.id);
  };

  const patchItem = (id: string, patch: Partial<FaqQuestionItem>) => {
    updateItems(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const moveItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateItems(next);
  };

  const removeItem = (id: string) => {
    updateItems(items.filter((item) => item.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  return (
    <div className="space-y-2.5">
      <input
        type="text"
        value={data.title ?? ''}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder={`Tiêu đề mục (VD: ${FAQ_DEFAULT_TITLE})...`}
        className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 focus:border-indigo-500 focus:outline-none"
      />

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/50 p-3 text-center text-xs text-stone-500">
          Chưa có câu hỏi nào. Bấm &quot;Thêm câu hỏi&quot; để bắt đầu.
        </div>
      ) : (
        <div className="space-y-1.5">
          {items.map((item, idx) => (
            <FaqEditorRow
              key={item.id}
              item={item}
              index={idx}
              total={items.length}
              isExpanded={expandedId === item.id}
              onToggleExpand={() => setExpandedId((cur) => (cur === item.id ? null : item.id))}
              onPatch={(patch) => patchItem(item.id, patch)}
              onMove={(delta) => moveItem(idx, delta)}
              onRemove={() => removeItem(item.id)}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          addItem();
        }}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-indigo-400 hover:bg-indigo-50/60 hover:text-indigo-800"
      >
        <Plus size={13} />
        <span>Thêm câu hỏi</span>
      </button>
    </div>
  );
}
