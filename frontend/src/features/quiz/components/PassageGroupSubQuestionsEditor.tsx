'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookText, CheckCircle2, ChevronDown, CircleDot, Plus, Trash2 } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  generateQuizId,
  QuizQuestionType,
  type MultipleChoiceOption,
  type PassageSubQuestion,
} from '@/features/lessons/types/editor.types';

export interface PassageGroupSubQuestionsEditorProps {
  passageSource: string;
  subQuestions: PassageSubQuestion[];
  onChangePassageSource: (value: string) => void;
  onChangeSubQuestions: (next: PassageSubQuestion[]) => void;
}

function createSubQuestion(
  subType: QuizQuestionType.SINGLE_CHOICE | QuizQuestionType.TRUE_FALSE,
): PassageSubQuestion {
  const id = generateQuizId('sub');
  if (subType === QuizQuestionType.TRUE_FALSE) {
    return {
      id,
      type: QuizQuestionType.TRUE_FALSE,
      prompt: '',
      correctAnswer: true,
    };
  }
  return {
    id,
    type: QuizQuestionType.SINGLE_CHOICE,
    prompt: '',
    options: [
      { id: generateQuizId('opt'), text: '', isCorrect: true },
      { id: generateQuizId('opt'), text: '', isCorrect: false },
      { id: generateQuizId('opt'), text: '', isCorrect: false },
      { id: generateQuizId('opt'), text: '', isCorrect: false },
    ],
  };
}

function AddSubQuestionDropdown({
  onPick,
}: {
  onPick: (subType: QuizQuestionType.SINGLE_CHOICE | QuizQuestionType.TRUE_FALSE) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) setOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (subType: QuizQuestionType.SINGLE_CHOICE | QuizQuestionType.TRUE_FALSE) => {
    onPick(subType);
    setOpen(false);
  };

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-50 cursor-pointer"
      >
        <Plus size={13} />
        <span>Thêm câu hỏi</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-20 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(QuizQuestionType.SINGLE_CHOICE)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
          >
            <CircleDot size={14} className="shrink-0 text-blue-600" />
            <span>Trắc nghiệm 1 đáp án</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(QuizQuestionType.TRUE_FALSE)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
          >
            <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
            <span>Đúng / Sai</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function PassageGroupSubQuestionsEditor({
  passageSource,
  subQuestions,
  onChangePassageSource,
  onChangeSubQuestions,
}: PassageGroupSubQuestionsEditorProps) {
  const updateSub = (subId: string, patch: Partial<PassageSubQuestion>) => {
    onChangeSubQuestions(
      subQuestions.map((s) => (s.id === subId ? ({ ...s, ...patch } as PassageSubQuestion) : s)),
    );
  };

  const moveSub = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= subQuestions.length) return;
    const copy = [...subQuestions];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChangeSubQuestions(copy);
  };

  const removeSub = (subId: string) => {
    onChangeSubQuestions(subQuestions.filter((s) => s.id !== subId));
  };

  const updateSubOptions = (subId: string, nextOptions: MultipleChoiceOption[]) => {
    onChangeSubQuestions(
      subQuestions.map((s) =>
        s.id === subId && s.type === QuizQuestionType.SINGLE_CHOICE
          ? { ...s, options: nextOptions }
          : s,
      ),
    );
  };

  return (
    <div className="space-y-4 rounded-xl border border-amber-200/90 bg-amber-50/35 p-4">
      <div>
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <BookText size={14} className="text-amber-700" />
          <span>Nguồn trích dẫn tư liệu (tùy chọn)</span>
        </label>
        <input
          type="text"
          value={passageSource}
          onChange={(e) => onChangePassageSource(e.target.value)}
          placeholder="Ví dụ: Hồ Chí Minh Toàn tập, Tập 4 · hoặc SGK Lịch sử 12 (CTST)"
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-500/20"
        />
      </div>

      <div className="border-t border-amber-200/70 pt-3">
        <h4 className="text-xs font-bold text-slate-800">
          Câu hỏi con ({subQuestions.length})
        </h4>
      </div>

      {subQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-300/80 bg-white/70 px-4 py-4 text-center text-xs text-slate-500">
          Chưa có câu hỏi con nào.
        </div>
      ) : (
        <div className="space-y-3">
          {subQuestions.map((sub, idx) => {
          const isSingle = sub.type === QuizQuestionType.SINGLE_CHOICE;
          return (
            <div
              key={sub.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    Câu {idx + 1}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                      isSingle
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {isSingle ? <CircleDot size={11} /> : <CheckCircle2 size={11} />}
                    {isSingle ? 'Trắc nghiệm 1 đáp án' : 'Đúng / Sai'}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSub(idx, -1)}
                    className="rounded p-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    title="Đưa lên"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    disabled={idx === subQuestions.length - 1}
                    onClick={() => moveSub(idx, 1)}
                    className="rounded p-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    title="Đưa xuống"
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSub(sub.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    title="Xóa câu con"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={sub.prompt}
                onChange={(e) => updateSub(sub.id, { prompt: e.target.value })}
                placeholder={
                  isSingle
                    ? 'Nhập câu hỏi đọc hiểu theo đoạn tư liệu...'
                    : 'Nhập mệnh đề nhận định Đúng hoặc Sai dựa trên tư liệu...'
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-red-600"
              />

              {sub.type === QuizQuestionType.SINGLE_CHOICE ? (
                <div className="space-y-2">
                  {sub.options.map((opt, optIdx) => {
                    const isSelected = Boolean(opt.isCorrect);
                    return (
                      <div
                        key={opt.id}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-50/70'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <span
                          className={`w-5 shrink-0 text-xs font-bold ${
                            isSelected ? 'text-emerald-800' : 'text-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) =>
                            updateSubOptions(
                              sub.id,
                              sub.options.map((o) =>
                                o.id === opt.id ? { ...o, text: e.target.value } : o,
                              ),
                            )
                          }
                          placeholder={`Phương án ${String.fromCharCode(65 + optIdx)}...`}
                          className="min-w-0 flex-1 border-0 bg-transparent py-0.5 text-xs text-slate-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            updateSubOptions(
                              sub.id,
                              sub.options.map((o) => ({ ...o, isCorrect: o.id === opt.id })),
                            )
                          }
                          className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                          }`}
                          title={isSelected ? 'Đáp án đúng' : 'Chọn làm đáp án đúng'}
                        >
                          {isSelected ? '✓ Đúng' : 'Chọn'}
                        </button>
                        {sub.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = sub.options.filter((o) => o.id !== opt.id);
                              if (!next.some((o) => o.isCorrect)) next[0].isCorrect = true;
                              updateSubOptions(sub.id, next);
                            }}
                            className="shrink-0 rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Xóa phương án"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateSubOptions(sub.id, [
                        ...sub.options,
                        { id: generateQuizId('opt'), text: '', isCorrect: false },
                      ])
                    }
                    className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    + Thêm phương án
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {[
                    { value: true, label: 'Đáp án: Đúng' },
                    { value: false, label: 'Đáp án: Sai' },
                  ].map((choice) => (
                    <button
                      key={choice.label}
                      type="button"
                      onClick={() => updateSub(sub.id, { correctAnswer: choice.value })}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        sub.correctAnswer === choice.value
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={sub.explanation ?? ''}
                onChange={(e) => updateSub(sub.id, { explanation: e.target.value })}
                placeholder="Giải thích ngắn cho câu con này (tùy chọn)..."
                className="w-full rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 outline-none focus:border-slate-300"
              />
            </div>
          );
        })}
        </div>
      )}

      <div className="pt-1">
        <AddSubQuestionDropdown
          onPick={(subType) => onChangeSubQuestions([...subQuestions, createSubQuestion(subType)])}
        />
      </div>
    </div>
  );
}
