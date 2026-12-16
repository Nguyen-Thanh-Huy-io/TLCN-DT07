'use client';

import React from 'react';
import { Search, Plus, Edit3, Trash2, CircleDot, CheckCircle2, HelpCircle, Clock, ArrowLeftRight, BookOpen, Layers, ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/common/CommonUi';
import { QUIZ_QUESTION_TYPE_META, QuizQuestionType } from '@/features/lessons/types/editor.types';
import { ALL_FILTER_VALUE, DIFFICULTY_CONFIG } from '@/constants/enums';
import type { QuestionBankViewFacade } from '../facades/useQuizManagementFacade';
import type { QuestionAnswerStats } from '@/services/entities/quiz.service';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';

export interface OptionPreview {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuestionItemPreview {
  id: string;
  label: string;
}

export interface MatchingPairPreview {
  leftId: string;
  rightId: string;
}

export function formatOrderingPreview(data?: Record<string, unknown>): string {
  const items = (Array.isArray(data?.items) ? data.items : []) as QuestionItemPreview[];
  const correctOrder = (Array.isArray(data?.correctOrder) ? data.correctOrder : []) as string[];
  if (items.length === 0) return '';
  const labels =
    correctOrder.length === items.length
      ? correctOrder.map((id) => items.find((it) => it.id === id)?.label || id)
      : items.map((it) => it.label);
  return labels.map((lbl, i) => `${i + 1}. ${lbl}`).join(' → ');
}

export function formatMatchingPreview(data?: Record<string, unknown>): string {
  const leftItems = (Array.isArray(data?.leftItems) ? data.leftItems : []) as QuestionItemPreview[];
  const rightItems = (Array.isArray(data?.rightItems) ? data.rightItems : []) as QuestionItemPreview[];
  const correctPairs = (Array.isArray(data?.correctPairs) ? data.correctPairs : []) as MatchingPairPreview[];
  return correctPairs
    .map((p) => {
      const l = leftItems.find((i) => i.id === p.leftId)?.label || p.leftId;
      const r = rightItems.find((i) => i.id === p.rightId)?.label || p.rightId;
      return `${l} ↔ ${r}`;
    })
    .join(' | ');
}

export const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  [QuizQuestionType.SINGLE_CHOICE]: CircleDot,
  [QuizQuestionType.MULTIPLE_CHOICE]: CheckCircle2,
  [QuizQuestionType.TRUE_FALSE]: HelpCircle,
  [QuizQuestionType.ORDERING]: Clock,
  [QuizQuestionType.MATCHING]: ArrowLeftRight,
};

export function QuestionBankStats({ facade }: { facade: QuestionBankViewFacade }) {
  const { stats } = facade;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div className="bg-white p-3.5 px-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Tổng số câu hỏi
          </p>
          <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.total}</p>
        </div>
        <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
          <Layers size={16} />
        </span>
      </div>

      <div className="bg-white p-3.5 px-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Trắc nghiệm 1 đáp án
          </p>
          <p className="text-xl font-bold text-blue-600 mt-0.5">{stats.singleChoice}</p>
        </div>
        <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
          <CircleDot size={16} />
        </span>
      </div>

      <div className="bg-white p-3.5 px-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Đã dùng trong đề
          </p>
          <p className="text-xl font-bold text-emerald-600 mt-0.5">{stats.usedInQuiz}</p>
        </div>
        <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <BookOpen size={16} />
        </span>
      </div>
    </div>
  );
}

export function QuestionBankFilters({ facade }: { facade: QuestionBankViewFacade }) {
  const access = useCmsAccess();
  const canAuthorQuestion = access.can(CmsAction.CREATE, CmsResource.QUESTION);
  const { topics, selectedType, setSelectedType, selectedDifficulty, setSelectedDifficulty, selectedTopicId, setSelectedTopicId, search, setSearch, selectedIds, setSelectedIds, setCurrentPage, handleBulkDelete, handleOpenCreateModal } = facade;
  return (
    <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        {/* Search Input */}
        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Tìm kiếm nội dung, giải thích, chủ đề..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3.5 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all placeholder:text-slate-400"
          />
          <Search
            size={14}
            className="absolute left-3 top-2.5 text-slate-400 pointer-events-none"
          />
        </div>

        {/* Type Filter */}
        <select
          value={selectedType}
          onChange={(e) => {
            setSelectedType(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value={ALL_FILTER_VALUE}>Tất cả loại câu hỏi</option>
          {Object.values(QuizQuestionType)
            .filter((t) => t !== QuizQuestionType.FILL_IN_BLANK)
            .map((t) => (
              <option key={t} value={t}>
                {QUIZ_QUESTION_TYPE_META[t]?.label || t}
              </option>
            ))}
        </select>

        <select
          value={selectedTopicId}
          onChange={(e) => {
            setSelectedTopicId(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-xs truncate"
        >
          <option value={ALL_FILTER_VALUE}>Tất cả chủ đề</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        {/* Difficulty Filter */}
        <select
          value={selectedDifficulty}
          onChange={(e) => {
            setSelectedDifficulty(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
        >
          <option value={ALL_FILTER_VALUE}>Tất cả độ khó</option>
          <option value="EASY">Dễ</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="HARD">Khó</option>
        </select>
      </div>

      {/* Bulk Action Controls */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
          <span className="text-xs font-semibold text-red-900">
            Đã chọn <strong>{selectedIds.length}</strong>
          </span>
          <button
            type="button"
            onClick={handleBulkDelete}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 py-0.5 rounded hover:bg-rose-100/70 transition"
          >
            Xóa đã chọn
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-xs text-slate-500 hover:text-slate-700 px-1.5 py-0.5 rounded hover:bg-slate-200 transition"
          >
            Bỏ chọn
          </button>
        </div>
      )}

      {canAuthorQuestion && (
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors"
        >
          <Plus size={15} />
          <span>Tạo câu hỏi mới</span>
        </button>
      )}
    </div>
  );
}

export function QuestionBankTable({ facade }: { facade: QuestionBankViewFacade }) {
  const access = useCmsAccess();
  const canAuthorQuestion = access.can(CmsAction.EDIT, CmsResource.QUESTION);
  const { loading, selectedIds, currentPage, setCurrentPage, itemsPerPage, handleOpenCreateModal, handleOpenEditModal, handleDeleteQuestion, filteredQuestions, totalPages, paginatedQuestions, handleSelectAll, handleToggleSelectOne, isAllSelected, search, selectedType, selectedDifficulty, selectedTopicId } = facade;
  const hasActiveFilter = Boolean(
    search.trim() ||
      selectedType !== ALL_FILTER_VALUE ||
      selectedDifficulty !== ALL_FILTER_VALUE ||
      selectedTopicId !== ALL_FILTER_VALUE
  );
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      {loading ? (
        <div className="p-16 text-center">
          <div className="inline-block w-8 h-8 border-3 border-red-700 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-medium text-slate-500">
            Đang tải danh sách câu hỏi...
          </p>
        </div>
      ) : paginatedQuestions.length === 0 ? (
        <div className="text-center py-16 p-8">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-3">
            <CircleDot size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            {hasActiveFilter ? 'Không tìm thấy câu hỏi phù hợp' : 'Chưa có câu hỏi nào'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto mb-4">
            {hasActiveFilter
              ? 'Không có câu hỏi nào khớp với từ khóa hoặc bộ lọc hiện tại.'
              : 'Bắt đầu tạo câu hỏi đầu tiên để xây dựng Ngân hàng câu hỏi cho các đề thi.'}
          </p>
          {canAuthorQuestion && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus size={14} />
              <span>Tạo câu hỏi mới</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-2 w-12 text-center">#</th>
                <th className="py-3.5 px-4 min-w-[280px]">Nội dung câu hỏi</th>
                <th className="py-3.5 px-3 w-40">Dạng câu hỏi</th>
                <th className="py-3.5 px-3 min-w-[160px]">Chủ đề / Sử dụng</th>
                <th className="py-3.5 px-3 w-28 text-center">Độ khó</th>
                <th className="py-3.5 px-3 w-20 text-center">Điểm</th>
                <th className="py-3.5 px-3 w-24 text-center" title="Tỷ lệ trả lời đúng trên mọi đề">
                  % đúng
                </th>
                <th className="py-3.5 pl-2 pr-4 w-24 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedQuestions.map((q, idx) => {
                const globalIdx = (currentPage - 1) * itemsPerPage + idx + 1;
                const isChecked = selectedIds.includes(q.id);
                const TypeIcon = TYPE_ICONS[q.type] || CircleDot;
                const meta = QUIZ_QUESTION_TYPE_META[q.type] || {
                  label: q.type,
                  color: 'text-slate-600 bg-slate-100 border-slate-200',
                };

                // Tìm danh sách các đáp án đúng nếu có (Single/Multiple Choice hoặc True/False)
                const optionsList = Array.isArray(q.data?.options)
                  ? (q.data.options as OptionPreview[])
                  : [];
                const correctOptions = optionsList.filter((opt) => opt.isCorrect);
                const hasTrueFalseAnswer =
                  q.type === QuizQuestionType.TRUE_FALSE &&
                  typeof q.data?.correctAnswer === 'boolean';
                const orderingPreview =
                  q.type === QuizQuestionType.ORDERING
                    ? formatOrderingPreview(q.data as Record<string, unknown>)
                    : '';
                const matchingPreview =
                  q.type === QuizQuestionType.MATCHING
                    ? formatMatchingPreview(q.data as Record<string, unknown>)
                    : '';
                const subCount =
                  q.type === QuizQuestionType.PASSAGE_GROUP &&
                  Array.isArray(q.data?.subQuestions)
                    ? q.data.subQuestions.length
                    : 0;

                return (
                  <tr
                    key={q.id}
                    className={`hover:bg-slate-50/80 transition-colors group ${
                      isChecked ? 'bg-blue-50/30' : ''
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="py-3.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleSelectOne(q.id)}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                      />
                    </td>

                    {/* STT */}
                    <td className="py-3.5 px-2 text-center text-slate-400 font-medium">
                      {globalIdx}
                    </td>

                    {/* Prompt & Options preview */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <p
                          className="font-semibold text-slate-900 leading-snug line-clamp-2"
                          title={q.prompt.replace(/<[^>]+>/g, ' ').trim()}
                        >
                          {q.prompt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
                        </p>

                        {/* Quick Answer Preview */}
                        {correctOptions.length > 0 && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span className="shrink-0">
                              Đáp án đúng{correctOptions.length > 1 ? ` · ${correctOptions.length} đáp án` : ''}:
                            </span>
                            <strong className="text-emerald-700 truncate max-w-md">
                              {correctOptions.map((o) => o.text).join(' • ')}
                            </strong>
                          </div>
                        )}

                        {hasTrueFalseAnswer && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                q.data.correctAnswer ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            <span className="shrink-0">Đáp án đúng:</span>
                            <strong
                              className={
                                q.data.correctAnswer ? 'text-emerald-700' : 'text-rose-700'
                              }
                            >
                              {q.data.correctAnswer ? 'Đúng' : 'Sai'}
                            </strong>
                          </div>
                        )}

                        {orderingPreview && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span className="shrink-0">Thứ tự đúng:</span>
                            <strong className="text-amber-800 truncate max-w-md">
                              {orderingPreview}
                            </strong>
                          </div>
                        )}

                        {matchingPreview && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500 shrink-0" />
                            <span className="shrink-0">Cặp nối đúng:</span>
                            <strong className="text-violet-800 truncate max-w-md">
                              {matchingPreview}
                            </strong>
                          </div>
                        )}

                        {subCount > 0 && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span>Chùm đọc hiểu:</span>
                            <strong className="text-amber-800">{subCount} câu hỏi con</strong>
                          </div>
                        )}

                        {q.explanation && (
                          <p className="text-[10px] text-slate-400 italic line-clamp-1">
                            💡 {q.explanation}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Question Type */}
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-blue-200 bg-blue-50/60 text-blue-800">
                        <TypeIcon size={12} className="text-blue-600" />
                        <span>{meta.label}</span>
                      </span>
                    </td>

                    {/* Chủ đề + số đề dùng câu */}
                    <td className="py-3.5 px-3">
                      <div className="space-y-1">
                        {q.topics && q.topics.length > 0 && (
                          <div className="flex flex-col gap-0.5">
                            {q.topics.slice(0, 2).map((t) => (
                              <div
                                key={t.id}
                                className="flex items-center gap-1.5 text-emerald-900"
                                title={`Chủ đề: ${t.name}`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                                <span className="truncate max-w-[190px] font-semibold text-[11px]">
                                  {t.name}
                                </span>
                              </div>
                            ))}
                            {q.topics.length > 2 && (
                              <span className="text-[10px] font-semibold text-emerald-700 pl-3">
                                +{q.topics.length - 2} chủ đề khác
                              </span>
                            )}
                          </div>
                        )}

                        {(!q.topics || q.topics.length === 0) && (
                          <span className="text-slate-400 italic text-[11px]">Chưa gắn chủ đề</span>
                        )}
                        {(q._count?.quizQuestions ?? 0) > 0 && (
                          <div className="flex items-center gap-1 text-slate-600" title="Số đề thi đang dùng câu này">
                            <BookOpen size={12} className="text-slate-400 shrink-0" />
                            <span className="font-medium text-[11px]">Dùng trong {q._count?.quizQuestions} đề</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Difficulty */}
                    <td className="py-3.5 px-3 text-center">
                      <Badge tone={DIFFICULTY_CONFIG[q.difficulty]?.tone || 'neutral'}>
                        {DIFFICULTY_CONFIG[q.difficulty]?.label || q.difficulty}
                      </Badge>
                    </td>

                    {/* Points / Mark */}
                    <td className="py-3.5 px-3 text-center">
                      <span className="font-bold text-slate-700">
                        {q.points ?? 1}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-0.5">đ</span>
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <CorrectRateCell stats={q.answerStats} />
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 pl-2 pr-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canAuthorQuestion && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(q)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                            title="Sửa câu hỏi"
                          >
                            <Edit3 size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Xóa câu hỏi"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Pagination Footer */}
      <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          Hiển thị{' '}
          <strong className="text-slate-800">
            {filteredQuestions.length === 0
              ? 0
              : (currentPage - 1) * itemsPerPage + 1}
          </strong>{' '}
          -{' '}
          <strong className="text-slate-800">
            {Math.min(currentPage * itemsPerPage, filteredQuestions.length)}
          </strong>{' '}
          trong tổng số{' '}
          <strong className="text-slate-800">{filteredQuestions.length}</strong> câu hỏi
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
            title="Trang trước"
          >
            <ChevronLeft size={14} />
          </button>

          <span className="px-3 py-1 font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg">
            {currentPage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
            title="Trang sau"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Đúng < 40%: câu khó / dễ gây nhầm, đáng soát lại đáp án hoặc lời dẫn. */
const LOW_CORRECT_RATE_PERCENT = 40;

function CorrectRateCell({ stats }: { stats?: QuestionAnswerStats }) {
  if (!stats || stats.answered === 0) {
    return <span className="text-[11px] text-slate-400 italic">Chưa có lượt</span>;
  }
  const rate = Math.round((stats.correct / stats.answered) * 100);
  return (
    <div title={`${stats.correct}/${stats.answered} lượt trả lời đúng`}>
      <div className={`font-bold ${rate < LOW_CORRECT_RATE_PERCENT ? 'text-rose-700' : 'text-slate-700'}`}>
        {rate}%
      </div>
      <div className="text-[10px] text-slate-400">{stats.answered} lượt</div>
    </div>
  );
}
