'use client';

import React from 'react';
import {
  Search, Plus, Eye, Edit3, Trash2, HelpCircle,
  Layers, Database, CheckCircle2, AlertCircle, FileText, Tag,
} from 'lucide-react';
import { Badge, ConfirmDialog } from '@/components/common/CommonUi';
import {
  ALL_FILTER_VALUE, QUIZ_SCOPE_META, QUIZ_STATUS_META, QuizScope, QuizStatusEnum,
} from '@/constants/enums';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { useAuthSession } from '@/services/auth/use-auth-session';
import {
  DEFAULT_CREATOR_LABEL,
  QUIZ_READONLY_TOOLTIP,
  canDeleteQuizEntity,
  canMutateQuizEntity,
} from '../utils/practice-quiz.helper';
import { useQuizManagementFacade } from '../facades/useQuizManagementFacade';
import { QuizPreviewModal } from './QuizPreviewModal';
import { QuizStatusActionButton } from './QuizStatusActionButton';
import { StandaloneQuizEditorModal } from './StandaloneQuizEditorModal';
import { TopicTreeFilterButton } from './TopicTreeFilterButton';

export function QuizManagementView() {
  const user = useAuthSession();
  const access = useCmsAccess();
  const canAuthorQuiz = access.can(CmsAction.CREATE, CmsResource.QUIZ);
  const {
    quizzes, topics, selectedTopicId, setSelectedTopicId, loading, actionLoading,
    search, setSearch, filterStatus, setFilterStatus, filterScope, setFilterScope, stats,
    handleChangeQuizStatus,
    previewQuiz, handleOpenQuizPreview, handleCloseQuizPreview,
    isEditorOpen, editingQuiz, handleOpenCreate, handleOpenEdit, handleCloseEditor,
    pendingDeleteQuizId, requestDeleteQuiz, confirmDeleteQuiz, cancelDeleteQuiz, handleSaveQuiz,
  } = useQuizManagementFacade();

  return (
    <div className="space-y-5">
      {/* 1. Header & KPI Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <FileText size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900">{stats.totalQuizzes}</div>
            <div className="text-xs text-slate-500 font-medium">Tổng số đề thi</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-emerald-700">{stats.activeQuizzes}</div>
            <div className="text-xs text-slate-500 font-medium">Đang phát hành</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
            <AlertCircle size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-amber-700">{stats.draftQuizzes}</div>
            <div className="text-xs text-slate-500 font-medium">Đề nháp · Chưa có câu hỏi</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700">
            <Database size={20} />
          </div>
          <div>
            <div className="text-xl font-bold text-indigo-700">{stats.totalQuestions}</div>
            <div className="text-xs text-slate-500 font-medium">Tổng câu hỏi trong đề</div>
          </div>
        </div>
      </div>

      {/* 2. Toolbar: Search, Filters & Action buttons */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Tìm theo tên đề thi, mã đề hoặc chủ đề..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-red-700 focus:outline-none"
            />
            <span className="absolute left-3 top-2.5 text-slate-400">
              <Search size={16} />
            </span>
          </div>

          {/* Topic filter */}
          <TopicTreeFilterButton
            topics={topics}
            selectedTopicId={selectedTopicId}
            onSelectTopic={setSelectedTopicId}
          />

          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as QuizStatusEnum | typeof ALL_FILTER_VALUE)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
          >
            <option value={ALL_FILTER_VALUE}>Tất cả trạng thái</option>
            <option value={QuizStatusEnum.ACTIVE}>Đang phát hành</option>
            <option value={QuizStatusEnum.DRAFT}>Bản nháp</option>
            <option value={QuizStatusEnum.ARCHIVED}>Đã lưu trữ</option>
          </select>

          {/* Scope filter */}
          <select
            value={filterScope}
            onChange={(e) => setFilterScope(e.target.value)}
            aria-label="Lọc theo phạm vi đề"
            className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
          >
            <option value={ALL_FILTER_VALUE}>Tất cả phạm vi</option>
            <option value={QuizScope.PRACTICE}>{QUIZ_SCOPE_META[QuizScope.PRACTICE].shortLabel}</option>
            <option value={QuizScope.CURRICULUM}>{QUIZ_SCOPE_META[QuizScope.CURRICULUM].shortLabel}</option>
          </select>
        </div>

        {/* Action Buttons */}
        {canAuthorQuiz && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors"
            >
              <Plus size={15} />
              <span>Tạo đề thi mới</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. DataTable or Empty/Loading States */}
      {loading ? (
        <div className="p-16 text-center bg-white rounded-xl border border-slate-200">
          <div className="inline-block animate-spin w-8 h-8 border-3 border-red-700 border-t-transparent rounded-full mb-3" />
          <p className="text-sm font-medium text-slate-600">Đang tải danh sách đề thi...</p>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200 p-8 space-y-3">
          <div className="inline-flex p-4 rounded-2xl bg-red-50 text-red-700 mb-1">
            <HelpCircle size={32} />
          </div>
          {search.trim() || selectedTopicId !== ALL_FILTER_VALUE || filterStatus !== ALL_FILTER_VALUE || filterScope !== ALL_FILTER_VALUE ? (
            <>
              <h3 className="text-base font-bold text-slate-800">Không tìm thấy đề thi phù hợp</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Không có đề thi nào khớp với từ khóa hoặc bộ lọc hiện tại. Thử thay đổi điều kiện lọc hoặc tạo đề thi mới.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-base font-bold text-slate-800">Chưa có đề thi nào</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Hãy bấm &quot;Tạo đề thi mới&quot; để ghép câu hỏi từ Ngân hàng câu hỏi thành một đề thi hoàn chỉnh.
              </p>
            </>
          )}
          {canAuthorQuiz && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus size={14} />
                <span>Tạo đề thi mới</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4 min-w-[240px]">Tên đề Quiz & Mã đề</th>
                  <th className="py-3.5 px-4 min-w-[220px]">Chủ đề bao phủ</th>
                  <th className="py-3.5 px-4 text-center min-w-[130px]">Câu hỏi & Nguồn</th>
                  <th className="py-3.5 px-4 text-center min-w-[120px]">Điều kiện đạt</th>
                  <th className="py-3.5 px-4 text-center min-w-[120px]">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right min-w-[160px]">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {quizzes.map((quiz) => {
                  const hasQuestions = quiz.questionCount > 0;
                  const quizCode = `QZ-${quiz.id.slice(0, 4).toUpperCase()}`;
                  const scopeMeta = QUIZ_SCOPE_META[quiz.scope ?? QuizScope.PRACTICE];
                  const canEdit = canMutateQuizEntity(user, quiz.createdBy);
                  const canDelete = canDeleteQuizEntity(user, quiz.createdBy);
                  const creatorLabel = quiz.creatorName || DEFAULT_CREATOR_LABEL;

                  return (
                    <tr key={quiz.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-red-50 text-red-700 shrink-0 mt-0.5">
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 hover:text-red-700 transition-colors line-clamp-1">
                                {quiz.title}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                {quizCode}
                              </span>
                              <span
                                title={scopeMeta.description}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${scopeMeta.badgeClass}`}
                              >
                                {scopeMeta.shortLabel}
                              </span>
                            </div>
                            {quiz.description && (
                              <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                {quiz.description}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Người tạo: <span className="font-medium text-slate-600">{creatorLabel}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Cột 2: Chủ đề bao phủ */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5 max-w-[260px]">
                          {quiz.topics && quiz.topics.length > 0 ? (
                            quiz.topics.map((topic) => (
                              <span
                                key={topic.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-red-50 text-red-700 border border-red-100"
                                title={topic.name}
                              >
                                <Tag size={10} className="shrink-0" />
                                <span className="truncate max-w-[120px]">{topic.name}</span>
                              </span>
                            ))
                          ) : quiz.topicTitle ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                              <Layers size={11} className="shrink-0 text-slate-500" />
                              <span className="truncate max-w-[140px]">{quiz.topicTitle}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa gắn chủ đề</span>
                          )}
                        </div>
                      </td>

                      {/* Cột 3: Câu hỏi & Nguồn */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          {hasQuestions ? (
                            <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold">
                              {quiz.questionCount} câu
                            </span>
                          ) : (
                            <span className="text-xs text-amber-600 italic font-medium">Chưa có câu</span>
                          )}
                          <span
                            className={`text-[10px] mt-0.5 ${
                              (quiz.attemptsCount ?? 0) > 0
                                ? 'text-slate-600 font-medium'
                                : 'text-slate-400'
                            }`}
                          >
                            {quiz.attemptsCount ?? 0} lượt làm
                          </span>
                        </div>
                      </td>

                      {/* Cột 4: Điều kiện đạt */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="text-xs font-medium text-slate-700">
                          <div>{quiz.passingScorePercent}% điểm</div>
                          <div className="text-[11px] text-slate-400">{quiz.timeLimitMinutes} phút</div>
                        </div>
                      </td>

                      {/* Cột 5: Trạng thái */}
                      <td className="py-3.5 px-4 text-center">
                        <Badge tone={QUIZ_STATUS_META[quiz.status].tone}>
                          {QUIZ_STATUS_META[quiz.status].label}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenQuizPreview(quiz)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Xem trước đề thi"
                          >
                            <Eye size={15} />
                          </button>
                          {canAuthorQuiz && (
                            <QuizStatusActionButton
                              quiz={quiz}
                              canEdit={canEdit}
                              disabled={actionLoading}
                              onChangeStatus={(item, nextStatus) => void handleChangeQuizStatus(item, nextStatus)}
                            />
                          )}
                          {canAuthorQuiz && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(quiz)}
                              disabled={!canEdit}
                              className={`p-1.5 rounded-lg transition-colors ${canEdit ? 'text-slate-500 hover:text-red-700 hover:bg-red-50' : 'text-slate-300 opacity-50 cursor-not-allowed'}`}
                              title={canEdit ? 'Chỉnh sửa đề thi' : QUIZ_READONLY_TOOLTIP}
                            >
                              <Edit3 size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => requestDeleteQuiz(quiz.id)}
                            disabled={actionLoading || !canDelete}
                            className={`p-1.5 rounded-lg transition-colors ${canDelete ? 'text-slate-400 hover:text-red-600 hover:bg-red-50' : 'text-slate-300 opacity-50 cursor-not-allowed'}`}
                            title={
                              canDelete
                                ? canEdit
                                  ? 'Xóa đề thi'
                                  : 'Xóa khẩn cấp (Quản trị hệ thống)'
                                : QUIZ_READONLY_TOOLTIP
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Modals */}
      <QuizPreviewModal
        isOpen={Boolean(previewQuiz)}
        onClose={handleCloseQuizPreview}
        quiz={previewQuiz}
      />
      <StandaloneQuizEditorModal
        isOpen={isEditorOpen}
        onClose={handleCloseEditor}
        onSave={handleSaveQuiz}
        editingQuiz={editingQuiz}
        topics={topics}
        loading={actionLoading}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteQuizId)}
        onClose={cancelDeleteQuiz}
        onConfirm={() => void confirmDeleteQuiz()}
        title="Xóa đề thi"
        message="Bạn có chắc chắn muốn xóa đề thi này không? Hành động này không thể hoàn tác."
        confirmLabel="Xóa đề thi"
        tone="danger"
      />
    </div>
  );
}
