'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Clock,
  Award,
  Folder,
  FileQuestion,
  HelpCircle,
  CheckCircle2,
  CircleDot,
  ArrowLeftRight,
} from 'lucide-react';
import { StandaloneQuizItem, CreateStandaloneQuizDto } from '@/services/entities/quiz.service';
import { KeyboardKey, QUIZ_SCOPE_META, QuizScope, QuizStatusEnum } from '@/constants/enums';
import { TopicItem } from '@/types/models';
import { TopicApiService } from '@/services/entities/topic.service';
import {
  QuizQuestion,
  QuizQuestionType,
  getQuizQuestionTypeMeta,
} from '@/features/lessons/types/editor.types';
import { QuestionBankPickerModal } from './QuestionBankPickerModal';
import { TopicCategoryModalPicker } from './QuestionBankModal';
import { TreeSelectTrigger } from '@/components/common/TreeSelectModal';
import { ConfirmDialog } from '@/components/common/CommonUi';
import type { QuestionBankItem } from '@/services/entities/quiz.service';
import { mergeInheritedTopics } from '../utils/practice-quiz.helper';
import { sanitizeRichHtml } from '@/utils/common';

export interface StandaloneQuizEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dto: CreateStandaloneQuizDto) => Promise<void>;
  editingQuiz: StandaloneQuizItem | null;
  topics?: TopicItem[];
  loading?: boolean;
}

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  [QuizQuestionType.SINGLE_CHOICE]: CircleDot,
  [QuizQuestionType.MULTIPLE_CHOICE]: CheckCircle2,
  [QuizQuestionType.TRUE_FALSE]: HelpCircle,
  [QuizQuestionType.ORDERING]: Clock,
  [QuizQuestionType.MATCHING]: ArrowLeftRight,
  [QuizQuestionType.PASSAGE_GROUP]: FileQuestion,
};

type PersistedQuizStatus = Exclude<QuizStatusEnum, QuizStatusEnum.ALL>;

function validateQuizDraftForm(input: {
  title: string;
  timeLimitMinutes: string | number;
  passingScorePercent: string | number;
  questionCount: number;
  targetStatus: PersistedQuizStatus;
}): { error: string } | { parsedTime: number; parsedPass: number } {
  if (!input.title.trim()) {
    return { error: 'Vui lòng nhập tiêu đề đề thi.' };
  }
  const parsedTime = Number(input.timeLimitMinutes);
  if (!Number.isFinite(parsedTime) || parsedTime < 1 || parsedTime > 180) {
    return { error: 'Thời gian làm bài phải nằm trong khoảng từ 1 đến 180 phút.' };
  }
  const parsedPass = Number(input.passingScorePercent);
  if (!Number.isFinite(parsedPass) || parsedPass < 0 || parsedPass > 100) {
    return { error: 'Điểm đạt chuẩn phải nằm trong khoảng từ 0% đến 100%.' };
  }
  if (input.targetStatus === QuizStatusEnum.ACTIVE && input.questionCount === 0) {
    return {
      error:
        'Đề thi cần có ít nhất 1 câu hỏi để phát hành. Bạn có thể bấm "Lưu nháp" để lưu trước.',
    };
  }
  return { parsedTime, parsedPass };
}

function QuizEditorFooterActions({
  loading,
  isEditingActive,
  onCancel,
  onSubmitStatus,
}: {
  loading: boolean;
  isEditingActive: boolean;
  onCancel: () => void;
  onSubmitStatus: (status: PersistedQuizStatus) => void;
}) {
  return (
    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
      <button
        type="button"
        onClick={onCancel}
        disabled={loading}
        className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition"
      >
        Hủy bỏ
      </button>
      {isEditingActive ? (
        <button
          type="button"
          disabled={loading}
          onClick={() => onSubmitStatus(QuizStatusEnum.ACTIVE)}
          className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
        >
          {loading ? 'Đang lưu đề thi...' : 'Lưu thay đổi'}
        </button>
      ) : (
        <>
          <button
            type="button"
            disabled={loading}
            onClick={() => onSubmitStatus(QuizStatusEnum.DRAFT)}
            className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-semibold transition disabled:opacity-50"
          >
            {loading ? 'Đang lưu...' : 'Lưu nháp'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onSubmitStatus(QuizStatusEnum.ACTIVE)}
            className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
          >
            {loading ? 'Đang phát hành...' : 'Phát hành đề thi'}
          </button>
        </>
      )}
    </div>
  );
}

export function StandaloneQuizEditorModal({
  isOpen,
  onClose,
  onSave,
  editingQuiz,
  topics: initialTopics = [],
  loading = false,
}: StandaloneQuizEditorModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topicIds, setTopicIds] = useState<string[]>([]);
  const [topicSyncNotice, setTopicSyncNotice] = useState(false);
  const [fetchedTopics, setFetchedTopics] = useState<TopicItem[]>([]);
  const topicsList = initialTopics.length > 0 ? initialTopics : fetchedTopics;
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [passingScorePercent, setPassingScorePercent] = useState<number>(80);
  const [scope, setScope] = useState<QuizScope>(QuizScope.PRACTICE);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);

  const isDirty = Boolean(
    editingQuiz
      ? title.trim() !== (editingQuiz.title || '').trim() ||
          description.trim() !== (editingQuiz.description || '').trim() ||
          questions.length !== (Array.isArray(editingQuiz.questions) ? editingQuiz.questions.length : 0)
      : title.trim() || description.trim() || topicIds.length > 0 || questions.length > 0
  );

  const handleRequestClose = React.useCallback(() => {
    if (loading) return;
    if (isDirty) {
      setCloseConfirmOpen(true);
      return;
    }
    onClose();
  }, [isDirty, loading, onClose]);

  useEffect(() => {
    if (!isOpen || isTopicModalOpen || isPickerOpen || closeConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) handleRequestClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isTopicModalOpen, isPickerOpen, closeConfirmOpen, handleRequestClose]);

  // Load danh sách chủ đề nếu chưa có
  useEffect(() => {
    if (!isOpen || initialTopics.length > 0) return;
    let isMounted = true;
    TopicApiService.getTopics({ limit: 100 })
      .then((res) => {
        if (isMounted && res?.items) setFetchedTopics(res.items);
      })
      .catch((err) => {
        console.warn('Không thể tải danh sách chủ đề:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, initialTopics.length]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = Promise.resolve().then(() => {
      if (editingQuiz) {
        setTitle(editingQuiz.title || '');
        setDescription(editingQuiz.description || '');
        setTopicIds(
          editingQuiz.topics?.map((t) => t.id) || editingQuiz.topicIds || []
        );
        setTimeLimitMinutes(editingQuiz.timeLimitMinutes || 15);
        setPassingScorePercent(editingQuiz.passingScorePercent || 80);
        setScope(editingQuiz.scope ?? QuizScope.PRACTICE);
        setQuestions(Array.isArray(editingQuiz.questions) ? editingQuiz.questions : []);
      } else {
        setTitle('');
        setDescription('');
        setTopicIds([]);
        setTimeLimitMinutes(15);
        setPassingScorePercent(80);
        setScope(QuizScope.PRACTICE);
        setQuestions([]);
      }
      setTopicSyncNotice(false);
    });

    return () => {
      void timer;
    };
  }, [editingQuiz, isOpen]);

  if (!isOpen) return null;

  const handlePickFromBank = (
    newQuestions: QuizQuestion[],
    pickedItems: QuestionBankItem[] = []
  ) => {
    setQuestions((prev) => {
      const existingIds = new Set(prev.map((q) => q.id));
      const uniqueAdded = newQuestions.filter((q) => !existingIds.has(q.id));
      return [...prev, ...uniqueAdded];
    });
    const merged = mergeInheritedTopics(topicIds, pickedItems);
    if (merged.autoApplied) {
      setTopicIds(merged.nextTopicIds);
      setTopicSyncNotice(true);
    }
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const submitWithStatus = async (targetStatus: PersistedQuizStatus) => {
    setFormError(null);
    const validated = validateQuizDraftForm({
      title,
      timeLimitMinutes,
      passingScorePercent,
      questionCount: questions.length,
      targetStatus,
    });
    if ('error' in validated) {
      setFormError(validated.error);
      return;
    }

    await onSave({
      title: title.trim(),
      description: description.trim() || undefined,
      scope,
      status: targetStatus,
      topicIds,
      timeLimitMinutes: validated.parsedTime,
      passingScorePercent: validated.parsedPass,
      questionItems: questions.map((q, displayOrder) => ({ questionId: q.id, displayOrder })),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const shouldPublish =
      editingQuiz?.status === QuizStatusEnum.ACTIVE || questions.length > 0;
    await submitWithStatus(
      shouldPublish ? QuizStatusEnum.ACTIVE : QuizStatusEnum.DRAFT,
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={handleRequestClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingQuiz ? 'Chỉnh sửa đề thi' : 'Tạo mới đề thi'}
          className="bg-white w-full max-w-3xl max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div>
              <span className="text-xs font-semibold text-red-700 uppercase tracking-wider">
                {editingQuiz ? 'Chỉnh sửa đề thi' : 'Tạo đề thi mới'}
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {editingQuiz ? editingQuiz.title : 'Thiết lập thông số & Cấu trúc đề thi'}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleRequestClose}
              disabled={loading}
              aria-label="Đóng cửa sổ"
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {formError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <span>{formError}</span>
                <button
                  type="button"
                  onClick={() => setFormError(null)}
                  className="text-rose-500 hover:text-rose-800 px-1"
                  aria-label="Đóng thông báo lỗi"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Title & Description */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Tiêu đề đề thi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Đề kiểm tra 15 phút — Chiến thắng Bạch Đằng 938"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-red-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5 flex items-center gap-2">
                  <span>Mô tả mục tiêu đánh giá</span>
                  <span className="text-[10px] font-medium normal-case tracking-normal text-slate-400">
                    Tùy chọn
                  </span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Mô tả phạm vi kiến thức, mức độ đánh giá như nhận biết, thông hiểu, vận dụng cao..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-red-700 focus:outline-none"
                />
              </div>
            </div>

            {/* Scope Selector: PRACTICE vs CURRICULUM */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Phạm vi hiển thị &amp; sử dụng đề
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[QuizScope.PRACTICE, QuizScope.CURRICULUM].map((optionScope) => {
                  const meta = QUIZ_SCOPE_META[optionScope];
                  const active = scope === optionScope;
                  return (
                    <button
                      key={optionScope}
                      type="button"
                      onClick={() => setScope(optionScope)}
                      className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                        active
                          ? 'border-red-700 bg-red-50/70 ring-1 ring-red-700/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{meta.label}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.badgeClass}`}>
                          {meta.shortLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-500">
                        {meta.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Config: Topics assignment, Time, Passing score */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
              {/* Cột 1: Chọn một hoặc nhiều Chủ đề lịch sử */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Folder size={13} className="text-slate-400" />
                  Chủ đề của đề thi
                </label>
                <TreeSelectTrigger
                  onClick={() => {
                    setTopicSyncNotice(false);
                    setIsTopicModalOpen(true);
                  }}
                  placeholder="Chọn chủ đề bao phủ..."
                  icon={<Folder size={13} className="text-slate-400 group-hover:text-emerald-600" />}
                  badgeColor="emerald"
                  selectedItems={topicIds.map((id) => ({
                    id,
                    label: topicsList.find((t) => t.id === id)?.name || 'Chủ đề đã chọn',
                  }))}
                  onRemoveItem={(id) => {
                    setTopicSyncNotice(false);
                    setTopicIds((prev) => prev.filter((item) => item !== id));
                  }}
                />
                {topicSyncNotice && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1">
                    Đã tự gắn chủ đề theo câu hỏi vừa chọn
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Clock size={13} className="text-slate-400" />
                  Thời gian làm bài · Phút
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:ring-2 focus:ring-red-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Award size={13} className="text-amber-500" />
                  Điểm đạt chuẩn · %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={passingScorePercent}
                  onChange={(e) => setPassingScorePercent(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:ring-2 focus:ring-red-700 focus:outline-none"
                />
              </div>
            </div>

            {/* Questions Section */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <span>Danh sách câu hỏi trong đề</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold normal-case tracking-normal">
                      {questions.length} câu
                    </span>
                  </h4>
                  <p className="text-xs text-slate-500">
                    Câu hỏi được tổng hợp trực tiếp từ Ngân hàng câu hỏi tập trung.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors whitespace-nowrap self-start sm:self-auto shrink-0"
                >
                  <Plus size={14} />
                  <span>Chọn từ Ngân hàng câu hỏi</span>
                </button>
              </div>

              {questions.length === 0 ? (
                <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <FileQuestion size={32} className="mx-auto text-slate-400 mb-2" />
                  <p className="text-xs font-semibold text-slate-700">Chưa có câu hỏi nào trong đề</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Hãy bấm &quot;Chọn từ Ngân hàng câu hỏi&quot; ở trên để chọn câu hỏi vào đề.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {questions.map((q, idx) => {
                    const TypeIcon = TYPE_ICONS[q?.type] || CircleDot;
                    const meta = getQuizQuestionTypeMeta(q?.type);

                    return (
                      <div
                        key={q.id || idx}
                        className="p-3.5 flex items-start gap-3 hover:bg-slate-50/60 transition-colors"
                      >
                        <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {idx + 1}
                        </span>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${meta.color}`}
                            >
                              <TypeIcon size={11} />
                              <span>{meta.label}</span>
                            </span>
                            <span className="text-xs text-slate-400 font-mono">
                              Mã: {q.id ? q.id.slice(0, 8) : 'Tự tạo'}
                            </span>
                          </div>

                          <div
                            className="text-xs font-medium text-slate-800 line-clamp-2"
                            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(q.prompt) }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveQuestion(q.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                          title="Xóa câu hỏi khỏi đề"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <QuizEditorFooterActions
              loading={loading}
              isEditingActive={editingQuiz?.status === QuizStatusEnum.ACTIVE}
              onCancel={handleRequestClose}
              onSubmitStatus={(status) => void submitWithStatus(status)}
            />
          </form>
        </div>
      </div>

      {/* Modal chọn nhiều Chủ đề */}
      <TopicCategoryModalPicker
        isOpen={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        topics={topicsList}
        selectedTopicIds={topicIds}
        onChangeSelected={setTopicIds}
      />

      {/* Picker Modal nhặt câu hỏi */}
      <QuestionBankPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onPick={handlePickFromBank}
        alreadySelectedIds={questions.map((q) => q.id)}
        newQuestionTopicIds={topicIds}
      />

      <ConfirmDialog
        isOpen={closeConfirmOpen}
        onClose={() => setCloseConfirmOpen(false)}
        onConfirm={onClose}
        title="Hủy thay đổi đề thi?"
        message="Bạn đã nhập dữ liệu cho đề thi nhưng chưa lưu. Đóng cửa sổ này sẽ bỏ toàn bộ thay đổi vừa nhập."
        confirmLabel="Đóng & bỏ thay đổi"
        cancelLabel="Tiếp tục chỉnh sửa"
        tone="warning"
      />
    </>
  );
}
