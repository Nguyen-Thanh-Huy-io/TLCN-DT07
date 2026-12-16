'use client';

import React from 'react';
import { BookText, CheckCircle2, CircleDot, Plus, Trash2 } from 'lucide-react';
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
    if (subQuestions.length <= 1) return;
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-3">
        <div>
          <h4 className="text-xs font-bold text-slate-800">
            Danh sách câu hỏi con bên dưới đoạn tư liệu ({subQuestions.length} câu)
          </h4>
          <p className="text-[11px] text-slate-500">
            Mỗi câu con đúng sẽ được cộng điểm tương ứng (chấm từng phần).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeSubQuestions([
                ...subQuestions,
                createSubQuestion(QuizQuestionType.SINGLE_CHOICE),
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            <Plus size={12} /> + Câu trắc nghiệm
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeSubQuestions([
                ...subQuestions,
                createSubQuestion(QuizQuestionType.TRUE_FALSE),
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          >
            <Plus size={12} /> + Mệnh đề Đúng/Sai
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {subQuestions.map((sub, idx) => {
          const letter = String.fromCharCode(97 + idx);
          const isSingle = sub.type === QuizQuestionType.SINGLE_CHOICE;
          return (
            <div
              key={sub.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    Ý {letter})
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
                    disabled={subQuestions.length <= 1}
                    onClick={() => removeSub(sub.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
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
                  {sub.options.map((opt, optIdx) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`sub-correct-${sub.id}`}
                        checked={opt.isCorrect}
                        onChange={() =>
                          updateSubOptions(
                            sub.id,
                            sub.options.map((o) => ({ ...o, isCorrect: o.id === opt.id })),
                          )
                        }
                        className="h-3.5 w-3.5 text-emerald-600 cursor-pointer"
                        title="Chọn làm đáp án đúng"
                      />
                      <span className="w-5 text-xs font-bold text-slate-500">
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
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-red-600"
                      />
                      {sub.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = sub.options.filter((o) => o.id !== opt.id);
                            if (!next.some((o) => o.isCorrect)) next[0].isCorrect = true;
                            updateSubOptions(sub.id, next);
                          }}
                          className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Xóa phương án"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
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
    </div>
  );
}
