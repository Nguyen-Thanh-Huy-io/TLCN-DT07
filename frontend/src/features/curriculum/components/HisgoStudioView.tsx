'use client';

import { Info } from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { CurriculumExplorer } from './CurriculumExplorer';
import { StudioHeader } from './studio/StudioPanels';
import { LearningPathToolbar } from './studio/StudioPanels';
import { ChapterList } from './studio/ChapterList';
import { LessonLibraryPanel } from './studio/LessonLibraryPanel';
import { LearningPathListPanel } from './studio/StudioPanels';
import { AddLessonsToChapterModal } from './studio/StudioModals';
import { LearningPathFormModal } from './studio/StudioModals';
import { CreateChapterModal } from './studio/StudioModals';
import { CurriculumTrackFormModal } from './studio/StudioModals';
import { ManageChapterQuizzesModal } from './studio/ChapterQuizzesModal';
import { ConfirmDeleteModal, ConfirmDialog } from '@/components/common/CommonUi';
import { EditorRevisionBanner } from '@/features/revisions/RevisionPanels';
import { StudioTab, NoticeTone } from '@/constants/enums';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isTaxonomyManagerRole } from '@/services/auth/public-auth.service';
import { useHisgoStudio } from './useHisgoStudio';

export { StudioTab };

type HisgoStudioState = ReturnType<typeof useHisgoStudio>;

function StudioNoticeBanner({
  notice,
  onClose,
}: {
  notice: NonNullable<HisgoStudioState['notice']>;
  onClose: () => void;
}) {
  const toneClass =
    notice.tone === NoticeTone.ERROR
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${toneClass}`}
    >
      <span>{notice.text}</span>
      <button
        type="button"
        onClick={onClose}
        className="text-xs font-semibold opacity-70 hover:opacity-100"
      >
        Đóng
      </button>
    </div>
  );
}

function FrameworkReadOnlyBanner() {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-2.5 text-xs text-sky-900"
    >
      <Info size={15} className="mt-0.5 shrink-0 text-sky-600" />
      <span>
        Cây Chủ đề / Thời kỳ do Quản lý nội dung thiết lập. Bạn vẫn có thể tự tạo và đề xuất Lộ trình / Chuyên đề ở tab Chương trình học.
      </span>
    </div>
  );
}

function StudioCurriculumSection({
  studio,
  isReviewer,
}: {
  studio: HisgoStudioState;
  isReviewer: boolean;
}) {
  const { currentPath } = studio;

  if (!currentPath) {
    return (
      <LearningPathListPanel
        paths={studio.learningPaths}
        tracks={studio.tracks}
        loading={studio.loading}
        onSelectPath={studio.selectPath}
        onCreatePath={() => studio.setShowCreatePathModal(true)}
        onEditPath={(path) => studio.handleOpenEditPathModal(path)}
        onDeletePath={(path) => studio.handleDeletePath(path)}
        onCreateTrack={studio.handleOpenCreateTrackModal}
        onEditTrack={studio.handleOpenEditTrackModal}
        onDeleteTrack={studio.handleDeleteTrack}
        onCreateStageInTrack={studio.handleOpenCreateStageInTrack}
        onCreateThematicPath={studio.handleOpenCreateThematicPath}
        canManageTracks={true}
        isReviewer={isReviewer}
      />
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <LearningPathToolbar
        currentPath={currentPath}
        onBackToList={() => studio.selectPath(null)}
        onOpenEditPath={() => studio.handleOpenEditPathModal()}
        onOpenCreateLesson={() => studio.router.push(APP_ROUTES.LESSONS.CREATE)}
        onChangePathStatus={studio.handleChangePathStatus}
        onDeletePath={() => studio.handleDeletePath()}
        canPublish={isReviewer}
        actionLoading={studio.actionLoading}
      />

      <div className="mt-3">
        <EditorRevisionBanner
          type="LEARNING_PATH"
          contentId={currentPath.id}
          status={currentPath.status}
          pending={studio.pathPending?.revision ?? null}
          notice={studio.revisionNotice}
          onChanged={(message) => {
            studio.setRevisionNotice(message);
            void studio.loadLearningPaths();
            void studio.refreshPathPending();
          }}
        />
      </div>

      {studio.structureLocked && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Lộ trình đang <strong>xuất bản</strong>: tên, mô tả lộ trình và chương sửa được (thành bản sửa chờ duyệt);
          thêm/bớt chương hoặc bài học do người duyệt thực hiện.
        </div>
      )}

      <ChapterList
        loading={studio.loading}
        chapters={currentPath.chapters}
        expandedChapters={studio.expandedChapters}
        onToggleExpand={studio.toggleChapterExpand}
        onOpenCreateChapter={() => {
          studio.setNewChapterTitle('');
          studio.setNewChapterDesc('');
          studio.setNewChapterSearchTerm('');
          studio.setNewChapterSelectedLessonIds([]);
          studio.setNewChapterQuizItems([]);
          studio.setShowCreateChapterModal(true);
        }}
        onOpenAddLessons={studio.handleOpenAddLessonsModal}
        onOpenManageQuizzes={studio.handleOpenManageChapterQuizzes}
        onCreateLessonInChapter={(chapter) =>
          studio.router.push(`${APP_ROUTES.LESSONS.CREATE}?chapterId=${encodeURIComponent(chapter.id)}`)
        }
        onOpenLesson={(lessonId) => studio.router.push(`/lessons/create?id=${lessonId}`)}
        onDeleteChapter={studio.handleDeleteChapter}
        onRemoveLesson={studio.handleRemoveLessonFromChapter}
        onMoveLessonOrder={studio.handleMoveLessonOrder}
        draggingLessonId={studio.draggingLessonId}
        dragOverLessonId={studio.dragOverLessonId}
        onDragStart={studio.handleDragStart}
        onDragOver={studio.handleDragOver}
        onDrop={studio.handleDrop}
        isReviewer={isReviewer}
        readOnly={studio.structureLocked}
        onEditChapter={(chapter) => void studio.handleOpenEditChapter(chapter)}
      />
    </div>
  );
}

function StudioChapterModals({ studio }: { studio: HisgoStudioState }) {
  return (
    <>
      <LearningPathFormModal
        isOpen={Boolean(studio.editChapter)}
        heading="Sửa chương"
        title={studio.editChapter?.title ?? ''}
        onTitleChange={(title) => studio.setEditChapter((c) => (c ? { ...c, title } : c))}
        description={studio.editChapter?.description ?? ''}
        onDescriptionChange={(description) =>
          studio.setEditChapter((c) => (c ? { ...c, description } : c))
        }
        onClose={() => studio.setEditChapter(null)}
        onSubmit={studio.handleUpdateChapter}
        submitLabel="Lưu thay đổi"
        submitLoadingLabel="Đang lưu..."
        loading={studio.actionLoading}
        submitId="btn-confirm-edit-chapter"
      />

      <CreateChapterModal
        isOpen={studio.showCreateChapterModal}
        pathTitle={studio.currentPath?.title}
        title={studio.newChapterTitle}
        onTitleChange={studio.setNewChapterTitle}
        description={studio.newChapterDesc}
        onDescriptionChange={studio.setNewChapterDesc}
        onClose={() => studio.setShowCreateChapterModal(false)}
        onSubmit={studio.handleCreateChapter}
        loading={studio.actionLoading}
        searchTerm={studio.newChapterSearchTerm}
        onSearchChange={studio.setNewChapterSearchTerm}
        allLessons={studio.libraryLessons}
        filteredLessons={studio.newChapterFilteredLessons}
        selectedLessonIds={studio.newChapterSelectedLessonIds}
        onToggleLesson={studio.handleToggleLessonForNewChapter}
        onMoveSelectedLesson={studio.handleMoveNewChapterLessonOrder}
        availableQuizzes={studio.availableQuizzes}
        selectedQuizItems={studio.newChapterQuizItems}
        onChangeQuizItems={studio.setNewChapterQuizItems}
      />

      <ManageChapterQuizzesModal
        isOpen={studio.showChapterQuizzesModal}
        chapter={studio.targetChapterForQuizzes}
        availableQuizzes={studio.availableQuizzes}
        selectedItems={studio.chapterQuizItemsDraft}
        onChangeSelectedItems={studio.setChapterQuizItemsDraft}
        onClose={() => studio.setShowChapterQuizzesModal(false)}
        onConfirm={studio.handleConfirmChapterQuizzes}
        loading={studio.actionLoading}
      />
    </>
  );
}

function StudioModalsSection({
  studio,
  modalTracks,
  modalPrerequisitePaths,
}: {
  studio: HisgoStudioState;
  modalTracks: HisgoStudioState['tracks'];
  modalPrerequisitePaths: HisgoStudioState['learningPaths'];
}) {
  const activeEditPath = studio.editingPath ?? studio.currentPath;
  const trackHeading = studio.editingTrackId
    ? 'Sửa mạch tiến trình'
    : 'Tạo mạch tiến trình mới';
  const trackSubmitLabel = studio.editingTrackId ? 'Lưu thay đổi' : 'Tạo mạch';
  const deleteLessonLabel = studio.isDeletingLibraryLesson
    ? 'Đang xóa...'
    : 'Xác nhận xóa';

  return (
    <>
      <ConfirmDeleteModal
        isOpen={Boolean(studio.deletingLibraryLesson)}
        title="Xóa Bài học lịch sử"
        message={`Bạn có chắc chắn muốn xóa bài học "${studio.deletingLibraryLesson?.title}"? Dữ liệu nội dung và cấu trúc bài học này sẽ bị xóa vĩnh viễn.`}
        confirmLabel={deleteLessonLabel}
        onConfirm={studio.handleDeleteLibraryLesson}
        onClose={() => studio.setDeletingLibraryLesson(null)}
      />

      <AddLessonsToChapterModal
        isOpen={studio.showAddLessonModal}
        chapter={studio.targetChapterForLessons}
        onClose={() => studio.setShowAddLessonModal(false)}
        quickCreateTitle={studio.quickCreateTitle}
        onQuickCreateTitleChange={studio.setQuickCreateTitle}
        quickCreateTopic={studio.quickCreateTopic}
        onQuickCreateTopicChange={studio.setQuickCreateTopic}
        onQuickCreate={studio.handleQuickCreateLesson}
        isQuickCreating={studio.isQuickCreating}
        allLessons={studio.libraryLessons}
        searchTerm={studio.modalSearchTerm}
        onSearchChange={studio.setModalSearchTerm}
        filteredLessons={studio.modalFilteredLessons}
        selectedLessonIds={studio.selectedLessonIdsForChapter}
        onToggleLesson={studio.handleToggleSelectLessonInModal}
        onMoveSelectedLesson={studio.handleMoveSelectedLessonInModal}
        onConfirm={studio.handleConfirmAddLessonsToChapter}
        actionLoading={studio.actionLoading}
      />

      <LearningPathFormModal
        isOpen={studio.showCreatePathModal}
        heading="Tạo Lộ trình học mới"
        title={studio.newPathTitle}
        onTitleChange={studio.setNewPathTitle}
        titlePlaceholder="Ví dụ: Lịch sử Việt Nam 1945 - 1975"
        description={studio.newPathDesc}
        onDescriptionChange={studio.setNewPathDesc}
        coverImageUrl={studio.newPathCover}
        onCoverImageUrlChange={studio.setNewPathCover}
        isSequential={studio.newPathSequential}
        onIsSequentialChange={studio.setNewPathSequential}
        pathType={studio.newPathType}
        onPathTypeChange={studio.setNewPathType}
        trackId={studio.newPathTrackId}
        onTrackIdChange={studio.setNewPathTrackId}
        availableTracks={modalTracks}
        prerequisitePathId={studio.newPathPrerequisiteId}
        onPrerequisitePathIdChange={studio.setNewPathPrerequisiteId}
        availablePrerequisitePaths={modalPrerequisitePaths}
        stageExamQuizId={studio.newPathStageExamQuizId}
        onStageExamQuizIdChange={studio.setNewPathStageExamQuizId}
        stageExamPassScore={studio.newPathStageExamPassScore}
        onStageExamPassScoreChange={studio.setNewPathStageExamPassScore}
        availableQuizzes={studio.availableQuizzes}
        onClose={() => studio.setShowCreatePathModal(false)}
        onSubmit={studio.handleCreatePath}
        submitLabel="Tạo lộ trình"
        submitLoadingLabel="Đang tạo..."
        loading={studio.actionLoading}
        submitId="btn-confirm-create-path"
      />

      <LearningPathFormModal
        isOpen={studio.showEditPathModal && Boolean(activeEditPath)}
        currentPathId={activeEditPath?.id}
        heading="Sửa Lộ trình học"
        title={studio.editPathTitle}
        onTitleChange={studio.setEditPathTitle}
        description={studio.editPathDesc}
        onDescriptionChange={studio.setEditPathDesc}
        coverImageUrl={studio.editPathCover}
        onCoverImageUrlChange={studio.setEditPathCover}
        isSequential={studio.editPathSequential}
        onIsSequentialChange={studio.setEditPathSequential}
        pathType={studio.editPathType}
        onPathTypeChange={studio.setEditPathType}
        trackId={studio.editPathTrackId}
        onTrackIdChange={studio.setEditPathTrackId}
        availableTracks={modalTracks}
        prerequisitePathId={studio.editPathPrerequisiteId}
        onPrerequisitePathIdChange={studio.setEditPathPrerequisiteId}
        availablePrerequisitePaths={modalPrerequisitePaths}
        stageExamQuizId={studio.editPathStageExamQuizId}
        onStageExamQuizIdChange={studio.setEditPathStageExamQuizId}
        stageExamPassScore={studio.editPathStageExamPassScore}
        onStageExamPassScoreChange={studio.setEditPathStageExamPassScore}
        availableQuizzes={studio.availableQuizzes}
        onClose={() => studio.setShowEditPathModal(false)}
        onSubmit={studio.handleUpdatePath}
        submitLabel="Lưu thay đổi"
        submitLoadingLabel="Đang lưu..."
        loading={studio.actionLoading}
        submitId="btn-confirm-edit-path"
      />

      <StudioChapterModals studio={studio} />

      <CurriculumTrackFormModal
        isOpen={studio.showTrackModal}
        heading={trackHeading}
        title={studio.trackTitle}
        onTitleChange={studio.setTrackTitle}
        description={studio.trackDesc}
        onDescriptionChange={studio.setTrackDesc}
        onClose={() => studio.setShowTrackModal(false)}
        onSubmit={studio.handleSaveTrack}
        submitLabel={trackSubmitLabel}
        loading={studio.actionLoading}
      />

      <ConfirmDialog
        isOpen={Boolean(studio.pendingConfirm)}
        onClose={studio.closeConfirm}
        onConfirm={() => {
          if (studio.pendingConfirm) void studio.pendingConfirm.onConfirm();
        }}
        title={studio.pendingConfirm?.title ?? ''}
        message={studio.pendingConfirm?.message ?? ''}
        confirmLabel={studio.pendingConfirm?.confirmLabel}
        tone="danger"
      />
    </>
  );
}

/**
 * HISGO Studio — bộ điều phối: giữ toàn bộ state & nghiệp vụ (gọi API, cập nhật lạc
 * quan, drag & drop...), còn phần hiển thị được tách ra các component con trong
 * `studio/` để file này không phình quá lớn (trước đây hơn 1300 dòng dồn hết vào 1 file).
 */
export function HisgoStudioView() {
  const sessionUser = useAuthSession();
  const isReviewer = Boolean(sessionUser && isTaxonomyManagerRole(sessionUser.role));
  const currentUserId = sessionUser?.id ?? null;
  const showFrameworkReadOnlyBanner = Boolean(sessionUser && !isReviewer);
  const studio = useHisgoStudio();

  const modalTracks = isReviewer
    ? studio.tracks
    : studio.tracks.filter((t) => Boolean(currentUserId && t.createdBy === currentUserId));
  const modalPrerequisitePaths = isReviewer
    ? studio.learningPaths
    : studio.learningPaths.filter((p) => Boolean(currentUserId && p.createdBy === currentUserId));

  return (
    <div className="hisgo-studio-container w-full space-y-5">
      {studio.notice && (
        <StudioNoticeBanner
          notice={studio.notice}
          onClose={() => studio.setNotice(null)}
        />
      )}

      <StudioHeader
        activeTab={studio.activeTab}
        onTabChange={studio.setActiveTab}
        currentPath={studio.currentPath}
      />

      {showFrameworkReadOnlyBanner &&
        studio.activeTab === StudioTab.TOPIC_TREE && (
          <FrameworkReadOnlyBanner />
        )}

      {studio.activeTab === StudioTab.CURRICULUM && (
        <StudioCurriculumSection studio={studio} isReviewer={isReviewer} />
      )}

      {studio.activeTab === StudioTab.TOPIC_TREE && (
        <CurriculumExplorer isReviewer={isReviewer} />
      )}

      {studio.activeTab === StudioTab.LESSON_LIBRARY && (
        <LessonLibraryPanel
          lessons={studio.filteredLibraryLessons}
          searchTerm={studio.librarySearchTerm}
          onSearchChange={studio.setLibrarySearchTerm}
          statusFilter={studio.libraryStatusFilter}
          onStatusFilterChange={studio.setLibraryStatusFilter}
          onCreateLesson={() => studio.router.push(APP_ROUTES.LESSONS.CREATE)}
          onOpenLesson={(lessonId) => studio.router.push(`/lessons/create?id=${lessonId}`)}
          onDeleteLesson={(lesson) => studio.setDeletingLibraryLesson(lesson)}
        />
      )}

      <StudioModalsSection
        studio={studio}
        modalTracks={modalTracks}
        modalPrerequisitePaths={modalPrerequisitePaths}
      />
    </div>
  );
}
