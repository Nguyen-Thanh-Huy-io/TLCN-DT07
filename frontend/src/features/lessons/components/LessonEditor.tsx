'use client';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ContentStatus, DifficultyLevel, MediaType, LessonFieldKey } from '@/constants/enums';

import { useLessonEditorFacade } from '../facades/useLessonEditorFacade';
import { useLessonBlockManager } from '../facades/useLessonBlockManager';
import { BlockBuilderCanvas } from './builder/BlockBuilderCanvas';
import {
  EditorViewMode,
  LeftSidebarMode,
  LessonBlockType,
  LessonEditorMainTab,
  LessonHeaderMetaData,
} from '../types/editor.types';
import { TopicParentModalPicker } from '@/features/topics/components/TopicParentModalPicker';
import { CurriculumSidePanel } from '@/features/curriculum/components/CurriculumSidePanel';
import { CurriculumTreePreviewModal } from '@/features/curriculum/components/CurriculumTreeParts';
import { LessonEditorHeader, LessonEditorSubHeader } from './LessonEditorHeader';
import { LessonInfoProfileTab } from './LessonInfoProfileTab';
import { LessonLeftToolSidebar } from './LessonLeftToolSidebar';
import { LessonPreviewContent } from './LessonPreviewContent';
import { LessonPropertiesPanel } from './builder/BlockPropertyInspector';
import { findBlockLocation } from '../strategies/row-layout.strategy';
import { buildLessonTocAndHtml } from '../utils/lesson-toc.util';
import { collectInteractiveBlocks } from '../utils/interactive-media.strategy';
import { collectQuizBlocks } from '../utils/lesson-quiz.util';
import { EditorRevisionBanner, RevisionHistoryModal } from '@/features/revisions/RevisionPanels';
import { ActiveEditorProvider } from '../hooks/useLessonAnnotations';
import { EditorAccessDeniedView } from '@/components/common/EditorAccessDeniedView';
import { APP_ROUTES } from '@/constants/routes';
import { useSmartBack } from '@/hooks/useSmartBack';
import { USER_ROLE, USER_ROLE_LABELS } from '@/services/auth/public-auth.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';

function shouldBlockModeratorLessonEditor(params: {
  lessonId?: string | null;
  formError: string | null;
  canEditLesson: boolean;
  role?: string | null;
}): boolean {
  return (
    Boolean(params.lessonId) &&
    !params.formError &&
    !params.canEditLesson &&
    params.role === USER_ROLE.MODERATOR
  );
}

function computeSubmitStatus(title: string, hasTopic: boolean, blockCount: number) {
  const missing: string[] = [];
  if (!title.trim()) missing.push('Tiêu đề');
  if (!hasTopic) missing.push('Chủ đề');
  if (blockCount === 0) missing.push('Nội dung');
  const canSubmit = Boolean(title.trim()) && hasTopic;
  const submitHint =
    missing.length === 0
      ? 'Đủ điều kiện gửi duyệt'
      : `Điều kiện gửi duyệt — cần bổ sung: ${missing.join(', ')}`;
  return { canSubmit, submitHint };
}

function resolveActiveBlockMeta(
  blocks: Parameters<typeof findBlockLocation>[0],
  activeBlockId: string | null,
) {
  const location = findBlockLocation(blocks, activeBlockId);
  const hasParentRow =
    location?.parentRowId !== undefined &&
    location.parentRowIndex !== undefined &&
    location.columnIndex !== undefined;
  return {
    activeBlock: location?.block ?? null,
    activeBlockIndex: location?.parentRowId ? undefined : location?.topLevelIndex,
    parentRowInfo: hasParentRow
      ? {
          rowId: location.parentRowId!,
          rowIndex: location.parentRowIndex!,
          columnIndex: location.columnIndex!,
        }
      : undefined,
  };
}

export interface LessonEditorProps {
  lessonId?: string;
}

function resolveLessonSnapshotHandler(
  canEditLesson: boolean,
  canPublish: boolean,
  applySnapshotToForm: ReturnType<typeof useLessonEditorFacade>['applySnapshotToForm'],
) {
  return canEditLesson && !canPublish ? applySnapshotToForm : undefined;
}

function resolveAssigneeDisplay(
  user: ReturnType<typeof useCmsAccess>['user'],
): { name: string; roleLabel: string } {
  const name =
    (user && 'username' in user && typeof user.username === 'string' && user.username) ||
    (user && 'email' in user && typeof user.email === 'string' && user.email) ||
    'Biên tập viên';
  const roleLabel = user?.role ? (USER_ROLE_LABELS[user.role] || user.role) : 'Nhân sự nội dung';
  return { name, roleLabel };
}

function useSnapshotBlockReload(
  snapshotLoadSeq: number,
  initialBlockContent: unknown,
  loadFromContent: (content: unknown) => void,
) {
  useEffect(() => {
    if (snapshotLoadSeq === 0) return;
    if (initialBlockContent === undefined || initialBlockContent === null) return;
    loadFromContent(initialBlockContent);
  }, [snapshotLoadSeq, initialBlockContent, loadFromContent]);
}

function LessonRevisionBannerSlot({
  lessonId,
  status,
  pendingRevision,
  revisionNotice,
  onRevisionChanged,
  onUseSnapshot,
}: {
  lessonId: string | null;
  status: ContentStatus;
  pendingRevision: ReturnType<typeof useLessonEditorFacade>['pendingRevision'];
  revisionNotice: string | null;
  onRevisionChanged: (msg: string) => void;
  onUseSnapshot?: ReturnType<typeof useLessonEditorFacade>['applySnapshotToForm'];
}) {
  return (
    <div className="px-4 pt-3 sm:px-6">
      <EditorRevisionBanner
        type="LESSON"
        contentId={lessonId}
        status={status}
        pending={pendingRevision}
        notice={revisionNotice}
        onChanged={onRevisionChanged}
        onUseSnapshot={onUseSnapshot}
      />
    </div>
  );
}

/**
 * LessonEditor — bộ điều phối: giữ toàn bộ state & nghiệp vụ (facade bài học, facade
 * khối nội dung, đồng bộ HTML/TOC...), còn phần hiển thị được tách ra các component con
 * (`LessonEditorHeader`, `LessonEditorSubHeader`, `LessonLeftToolSidebar`,
 * `LessonPreviewContent`, `properties/LessonPropertiesPanel`...) để file này không phình
 * quá lớn (trước đây gần 1500 dòng dồn hết vào 1 file).
 */
export function LessonEditor({ lessonId: propLessonId }: LessonEditorProps = {}) {
  const [mainTab, setMainTab] = useState<LessonEditorMainTab>(LessonEditorMainTab.INFO);
  const [activeTab, setActiveTab] = useState<EditorViewMode>(EditorViewMode.EDIT);
  // Focus Editor: mặc định đóng cột Thuộc tính phải để vùng viết bài thoáng rộng (~880px+);
  // biên tập viên bấm nút "Thuộc tính" bất kỳ lúc nào để mở panel tinh chỉnh sâu.
  const [showSidebar, setShowSidebar] = useState(false);
  // Đề xuất: Sidebar trái có thể thu gọn thành thanh công cụ mỏng hoặc mở theo nhu cầu
  const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);
  const [showLeftToc, setShowLeftToc] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024
  );
  const [leftSidebarMode, setLeftSidebarMode] = useState<LeftSidebarMode>(LeftSidebarMode.BLOCKS);
  const [isTopicPickerOpen, setIsTopicPickerOpen] = useState(false);
  const [isCurriculumPreviewOpen, setIsCurriculumPreviewOpen] = useState(false);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Đóng MoreMenu khi nhấp chuột ra ngoài
  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  // Facade Hook
  const access = useCmsAccess();
  const user = access.user;
  const goBack = useSmartBack(APP_ROUTES.CURRICULUM);
  const canPublish = access.can(CmsAction.REVIEW, CmsResource.LESSON);
  const {
    authorId,
    authorRole,
    title,
    setTitle,
    slug,
    setSlug,
    description,
    setDescription,
    selectedTopicId,
    setSelectedTopicId,
    contentRichText,
    setContentRichText,
    difficulty,
    setDifficulty,
    sourceReferenceNote,
    setSourceReferenceNote,
    thumbnailUrl,
    setThumbnailUrl,
    displayOrder,
    setDisplayOrder,
    status,
    rejectionReason,
    reviewerName,
    mediaList,
    addMediaItem,
    removeMediaItem,
    initialBlockContent,
    snapshotLoadSeq,
    applySnapshotToForm,
    topics,
    loadingLesson,
    saving,
    wordCount,
    estimatedReadMinutes,
    lessonId,
    hasLocalDraft,
    lastSavedTime,
    lastSavedAt,
    autoSaveState,
    restoreDraft,
    dismissDraft,
    selectedTags,
    setSelectedTags,
    submitLesson,
    changeArchiveStatus,
    formError,
    clearFormError,
    pendingRevision,
    revisionNotice,
    onRevisionChanged,
  } = useLessonEditorFacade(propLessonId);

  // Facade quản lý danh sách các Khối nội dung độc lập (Block-based Page Builder)
  // Lưu ý: khởi tạo với `contentRichText` ở đây CHỈ có tác dụng cho lần render đầu tiên
  // (lúc đó luôn rỗng nếu đang sửa bài học có sẵn, vì API chưa trả dữ liệu kịp) — nội dung
  // thật được nạp lại đúng 1 lần ở effect "nạp nội dung thật" ngay dưới đây.
  const blockManager = useLessonBlockManager(contentRichText);

  // Nạp nội dung khối THẬT của bài học vào Block Builder — đúng 1 lần, ngay khi API tải xong
  // (lessonId tồn tại và loadingLesson chuyển từ true -> false). Nếu không có effect này,
  // canvas sẽ mãi hiển thị khối mẫu rỗng khởi tạo ban đầu thay vì nội dung bài học thật.
  const hasLoadedRealContentRef = useRef(false);
  const { loadFromContent } = blockManager;
  useEffect(() => {
    if (!lessonId || loadingLesson || hasLoadedRealContentRef.current) return;
    if (initialBlockContent === undefined || initialBlockContent === null) return;
    loadFromContent(initialBlockContent);
    hasLoadedRealContentRef.current = true;
  }, [lessonId, loadingLesson, initialBlockContent, loadFromContent]);

  useSnapshotBlockReload(snapshotLoadSeq, initialBlockContent, loadFromContent);

  // Đồng bộ HTML từ danh sách khối sang contentRichText để tự động cập nhật Mục lục TOC, số từ và xem trước
  const { blocks, resourceLinks, compileToHtml } = blockManager;
  useEffect(() => {
    const html = compileToHtml();
    setContentRichText(html);
  }, [blocks, resourceLinks, compileToHtml, setContentRichText]);

  const hasUnsavedChanges = useMemo(
    () =>
      Boolean(
        title.trim() ||
          description.trim() ||
          sourceReferenceNote.trim() ||
          wordCount > 0 ||
          selectedTopicId
      ),
    [title, description, sourceReferenceNote, wordCount, selectedTopicId]
  );

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Xử lý chèn khối nội dung từ Block Palette bên trái
  const handleInsertBlock = (blockType: LessonBlockType) => {
    blockManager.addBlock(blockType);
  };

  const handleSaveLesson = (nextStatus: ContentStatus) => {
    if (!title.trim() || !selectedTopicId) {
      setMainTab(LessonEditorMainTab.INFO);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    void submitLesson(nextStatus, blockManager.compileToJson());
  };

  // Chủ đề hiện tại đang chọn
  const currentTopic = useMemo(() => {
    return topics.find((t) => t.id === selectedTopicId);
  }, [topics, selectedTopicId]);

  // Thông tin bài học ở đầu trang (Metadata Form Header)
  const [headerMeta, setHeaderMeta] = useState<LessonHeaderMetaData>({
    title: '',
    slug: '',
    description: '',
    shortDescription: '',
    thumbnailUrl: '',
    tags: [],
    topicId: '',
    difficulty: DifficultyLevel.MEDIUM,
  });

  // Đồng bộ hai chiều từ Facade vào HeaderMeta
  useEffect(() => {
    void Promise.resolve().then(() => {
      setHeaderMeta((prev) => ({
        ...prev,
        title: title ?? prev.title,
        slug: slug ?? prev.slug,
        description: description ?? prev.description,
        shortDescription: description ?? prev.shortDescription,
        thumbnailUrl: thumbnailUrl ?? prev.thumbnailUrl,
        difficulty: difficulty ?? prev.difficulty,
        topicId: selectedTopicId ?? prev.topicId,
        tags: selectedTags.length > 0 ? selectedTags.map((t) => t.name) : prev.tags,
      }));
    });
  }, [title, slug, description, thumbnailUrl, difficulty, selectedTopicId, selectedTags]);

  // Lấy khối đang được chọn trên canvas (hỗ trợ cả khối cấp ngoài và khối con trong Bố cục nhiều cột)
  const { activeBlock, activeBlockIndex, parentRowInfo } = useMemo(
    () => resolveActiveBlockMeta(blockManager.blocks, blockManager.activeBlockId),
    [blockManager.blocks, blockManager.activeBlockId],
  );

  // Focus Editor: không tự động ép mở sidebar Thuộc tính khối mỗi khi click gõ chữ vào khối;
  // biên tập viên chủ động bấm nút "Thuộc tính" trên thanh công cụ khi cần tinh chỉnh sâu.

  const handleHeaderMetaChange = <K extends keyof LessonHeaderMetaData>(
    field: K,
    val: LessonHeaderMetaData[K]
  ) => {
    setHeaderMeta((prev) => ({ ...prev, [field]: val }));
    const setters: Partial<Record<LessonFieldKey, (v: unknown) => void>> = {
      [LessonFieldKey.TITLE]: (v) => setTitle(v as string),
      [LessonFieldKey.SLUG]: (v) => setSlug(v as string),
      [LessonFieldKey.DESCRIPTION]: (v) => setDescription(v as string),
      [LessonFieldKey.SHORT_DESCRIPTION]: (v) => setDescription(v as string),
      [LessonFieldKey.SUMMARY]: (v) => setDescription(v as string),
      [LessonFieldKey.TOPIC_ID]: (v) => setSelectedTopicId(v as string),
      [LessonFieldKey.DIFFICULTY]: (v) => setDifficulty(v as DifficultyLevel),
      [LessonFieldKey.THUMBNAIL_URL]: (v) => setThumbnailUrl((v as string) || ''),
    };
    setters[field as unknown as LessonFieldKey]?.(val);
  };

  const [isTocCollapsed, setIsTocCollapsed] = useState(false);

  // Mục lục (TOC) + HTML xem trước được biên dịch TRỰC TIẾP từ danh sách Khối (Block
  // Builder), không còn dò thẻ <h1-h3> trên `contentRichText` đã ghép sẵn — cách cũ chỉ bắt
  // được tiêu đề nằm trong khối Văn bản, bỏ sót mọi khối khác (Timeline/Nhân vật/Sự kiện/
  // Bản đồ/Bảng so sánh), khiến Mục lục quá sơ sài so với nội dung thật của bài học.
  const { tocItems, html: enrichedPreviewHtml } = useMemo(
    () => buildLessonTocAndHtml(blockManager.blocks),
    [blockManager.blocks]
  );
  const quizBlocks = useMemo(() => collectQuizBlocks(blockManager.blocks), [blockManager.blocks]);
  const interactiveBlocks = useMemo(
    () => collectInteractiveBlocks(blockManager.blocks),
    [blockManager.blocks],
  );

  // Tách media thành ảnh/video và tài liệu đính kèm
  const visualMediaItems = useMemo(() => {
    return mediaList.filter((m) => m.type !== MediaType.DOCUMENT);
  }, [mediaList]);

  const documentMediaItems = useMemo(() => {
    return mediaList.filter((m) => m.type === MediaType.DOCUMENT);
  }, [mediaList]);

  if (loadingLesson) {
    return <div style={{ padding: 30, textAlign: 'center', color: '#64748b' }}>Đang nạp dữ liệu bài học...</div>;
  }

  const renderPreview = (compact: boolean = false) => (
    <LessonPreviewContent
      compact={compact}
      tocItems={tocItems}
      isTocCollapsed={isTocCollapsed}
      onToggleTocCollapsed={() => setIsTocCollapsed(!isTocCollapsed)}
      thumbnailUrl={thumbnailUrl}
      title={title}
      topicName={currentTopic?.name}
      difficulty={difficulty}
      wordCount={wordCount}
      estimatedReadMinutes={estimatedReadMinutes}
      selectedTags={selectedTags}
      enrichedPreviewHtml={enrichedPreviewHtml}
      quizBlocks={quizBlocks}
      interactiveBlocks={interactiveBlocks}
      visualMediaItems={visualMediaItems}
      documentMediaItems={documentMediaItems}
      sourceReferenceNote={sourceReferenceNote}
    />
  );

  const { canSubmit, submitHint } = computeSubmitStatus(
    title,
    Boolean(selectedTopicId),
    blockManager.blocks.length
  );
  const { name: assigneeName, roleLabel: assigneeRoleLabel } = resolveAssigneeDisplay(user);

  const isInspectorVisible =
    mainTab === LessonEditorMainTab.CMS &&
    showSidebar &&
    activeTab !== EditorViewMode.PREVIEW;

  const canEditLesson = lessonId
    ? access.can(CmsAction.EDIT, CmsResource.LESSON, { createdBy: authorId })
    : access.can(CmsAction.CREATE, CmsResource.LESSON);
  const handleUseSnapshot = resolveLessonSnapshotHandler(
    canEditLesson,
    canPublish,
    applySnapshotToForm,
  );
  const canArchiveLesson = lessonId
    ? access.can(CmsAction.ARCHIVE, CmsResource.LESSON, {
        createdBy: authorId,
        createdByRole: authorRole,
      })
    : access.can(CmsAction.ARCHIVE, CmsResource.LESSON);

  if (
    shouldBlockModeratorLessonEditor({
      lessonId,
      formError,
      canEditLesson,
      role: user?.role,
    })
  ) {
    return (
      <EditorAccessDeniedView
        entityLabel="Bài học"
        backLabel="Quay lại chương trình học"
        publicHref={
          slug && status === ContentStatus.PUBLISHED
            ? PUBLIC_ROUTES.LESSON(slug)
            : null
        }
        onBack={goBack}
      />
    );
  }

  const showReadOnlyCmsPreview = !canEditLesson;
  const showInteractivePreview = canEditLesson && activeTab === EditorViewMode.PREVIEW;
  const showCmsWorkspace = canEditLesson && activeTab !== EditorViewMode.PREVIEW;

  return (
    <ActiveEditorProvider isInspectorVisible={isInspectorVisible}>
    <div className="editor-wrap space-y-3">
      <LessonEditorHeader
        lessonId={lessonId}
        lessonTitle={title}
        status={status}
        isReviewer={canArchiveLesson}
        canPublish={canPublish}
        canEdit={canEditLesson}
        saving={saving}
        autoSaveState={autoSaveState}
        lastSavedAt={lastSavedAt}
        hasLocalDraft={hasLocalDraft}
        lastSavedTime={lastSavedTime}
        mainTab={mainTab}
        onChangeMainTab={setMainTab}
        blockCount={blockManager.blocks.length}
        hasTopic={Boolean(selectedTopicId)}
        submitHint={submitHint}
        canSubmit={canSubmit}
        assigneeName={assigneeName}
        assigneeRoleLabel={assigneeRoleLabel}
        onSaveLesson={handleSaveLesson}
        onChangeArchiveStatus={(next, reason) => void changeArchiveStatus(next, reason)}
        onOpenSidePanel={() => setIsSidePanelOpen(true)}
        onOpenCurriculumPreview={() => setIsCurriculumPreviewOpen(true)}
        onRestoreDraft={restoreDraft}
        onDismissDraft={dismissDraft}
        isMoreMenuOpen={isMoreMenuOpen}
        onToggleMoreMenu={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
        onCloseMoreMenu={() => setIsMoreMenuOpen(false)}
        moreMenuRef={moreMenuRef}
        hasUnsavedChanges={canEditLesson && hasUnsavedChanges}
      />

      {!canEditLesson && !formError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-medium text-amber-900">
          {access.readOnlyMessage(CmsResource.LESSON)}
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-medium text-rose-800"
        >
          <span>{formError}</span>
          <button
            type="button"
            onClick={clearFormError}
            className="shrink-0 rounded-md px-2 py-0.5 text-rose-600 hover:bg-rose-100 hover:text-rose-900 cursor-pointer"
            aria-label="Đóng thông báo lỗi"
          >
            ✕
          </button>
        </div>
      )}

      <LessonRevisionBannerSlot
        lessonId={lessonId}
        status={status}
        pendingRevision={pendingRevision}
        revisionNotice={revisionNotice}
        onRevisionChanged={onRevisionChanged}
        onUseSnapshot={handleUseSnapshot}
      />

      {status === ContentStatus.REJECTED && rejectionReason && (
        <div
          role="alert"
          className="mx-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900 sm:mx-6"
        >
          <strong className="block font-bold">Lý do từ chối từ Người duyệt:</strong>
          <p className="mt-1 whitespace-pre-line">{rejectionReason}</p>
        </div>
      )}
      {status === ContentStatus.ARCHIVED && rejectionReason && (
        <div
          role="status"
          className="mx-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 sm:mx-6"
        >
          <strong className="block font-bold">Lý do lưu trữ:</strong>
          <p className="mt-1 whitespace-pre-line">{rejectionReason}</p>
        </div>
      )}

      {/* TAB 1: THÔNG TIN BÀI HỌC */}
      {mainTab === LessonEditorMainTab.INFO && (
        <LessonInfoProfileTab
          lessonId={lessonId}
          status={status}
          saving={saving}
          assigneeName={assigneeName}
          assigneeRoleLabel={assigneeRoleLabel}
          reviewerName={reviewerName}
          lastSavedTime={lastSavedTime}
          headerMeta={headerMeta}
          topics={topics.map((t) => ({ id: t.id, name: t.name }))}
          onHeaderMetaChange={handleHeaderMetaChange}
          currentTopicName={currentTopic?.name}
          hasTopic={Boolean(selectedTopicId)}
          onOpenTopicPicker={() => setIsTopicPickerOpen(true)}
          thumbnailUrl={thumbnailUrl}
          onThumbnailChange={(url) => handleHeaderMetaChange('thumbnailUrl', url)}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          selectedTags={selectedTags}
          setSelectedTags={setSelectedTags}
          displayOrder={displayOrder}
          setDisplayOrder={setDisplayOrder}
          mediaList={mediaList}
          onAddMedia={addMediaItem}
          onRemoveMedia={removeMediaItem}
          sourceReferenceNote={sourceReferenceNote}
          setSourceReferenceNote={setSourceReferenceNote}
          resourceLinks={blockManager.resourceLinks}
          onAddResourceLink={() => blockManager.addResourceLink()}
          onUpdateResourceLink={blockManager.updateResourceLink}
          onRemoveResourceLink={blockManager.removeResourceLink}
          wordCount={wordCount}
          estimatedReadMinutes={estimatedReadMinutes}
          blockCount={blockManager.blocks.length}
          onSwitchToCms={() => setMainTab(LessonEditorMainTab.CMS)}
          onOpenHistory={() => setIsHistoryOpen(true)}
        />
      )}

      {/* TAB 2: CMS SOẠN THẢO NỘI DUNG */}
      {mainTab === LessonEditorMainTab.CMS && showReadOnlyCmsPreview && (
        <div className="h-[calc(100vh-170px)] min-h-[550px]">{renderPreview()}</div>
      )}

      {mainTab === LessonEditorMainTab.CMS && showInteractivePreview && (
        <div className="space-y-3">
          <LessonEditorSubHeader
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            showLeftToc={showLeftToc}
            onToggleLeftToc={() => setShowLeftToc(!showLeftToc)}
          />
          <div className="h-[calc(100vh-170px)] min-h-[550px]">{renderPreview()}</div>
        </div>
      )}

      {mainTab === LessonEditorMainTab.CMS && showCmsWorkspace && (
            <div
              className="flex flex-col lg:flex-row gap-4 items-stretch transition-all"
              style={{ minHeight: 'calc(100vh - 135px)' }}
            >
              {showLeftToc && (
                <LessonLeftToolSidebar
                  isCollapsed={isLeftSidebarCollapsed}
                  onCollapse={() => setIsLeftSidebarCollapsed(true)}
                  onExpand={() => setIsLeftSidebarCollapsed(false)}
                  mode={leftSidebarMode}
                  onChangeMode={setLeftSidebarMode}
                  tocItems={tocItems}
                  onInsertBlock={handleInsertBlock}
                />
              )}

              {/* Cột 1: Không gian CMS thuần túy (gom thanh chế độ xem vào ngay đầu vùng soạn thảo) */}
              <section className="flex-1 min-w-0 flex flex-col bg-white rounded-xl border border-slate-200 p-5 md:p-8 shadow-xs overflow-y-auto h-full">
                <div
                  className={`w-full mx-auto flex flex-col gap-4 flex-1 min-h-0 transition-all duration-200 ${
                    !showSidebar ? 'max-w-4xl' : 'max-w-[780px]'
                  }`}
                >
                  <LessonEditorSubHeader
                    inline
                    activeTab={activeTab}
                    onChangeTab={setActiveTab}
                    showLeftToc={showLeftToc}
                    onToggleLeftToc={() => setShowLeftToc(!showLeftToc)}
                    showSidebar={showSidebar}
                    onToggleSidebar={() => setShowSidebar((prev) => !prev)}
                  />

                  {/* Trình soạn thảo Khối độc lập dạng Page Builder */}
                  <div className="flex-1 min-h-[480px]">
                    <BlockBuilderCanvas
                      blocks={blockManager.blocks}
                      activeBlockId={blockManager.activeBlockId}
                      onSelectBlock={blockManager.setActiveBlockId}
                      onAddBlock={(type, atIndex) => blockManager.addBlock(type, atIndex)}
                      onUpdateBlock={blockManager.updateBlock}
                      onRemoveBlock={blockManager.removeBlock}
                      onMoveBlock={blockManager.moveBlock}
                      onMoveByDirection={blockManager.moveBlockByDirection}
                      onUpdateRowRatio={blockManager.setRowRatio}
                      onChangeRowColumnCount={blockManager.setRowColumnCount}
                      onAddBlockToColumn={blockManager.addBlockToColumn}
                      onUpdateBlockInColumn={blockManager.updateBlockInColumn}
                      onRemoveBlockFromColumn={blockManager.removeBlockFromColumn}
                      quizTopicId={selectedTopicId || undefined}
                    />
                  </div>

                  {/* Footer trạng thái trình soạn thảo (StatusBar kiểu Medium / Word) */}
                  <div className="shrink-0 flex items-center justify-between pt-3 mt-4 border-t border-slate-200 text-xs text-slate-500 select-none">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-slate-700">
                        <strong>{wordCount}</strong> từ
                      </span>
                      <span className="text-slate-300">•</span>
                      <span>~{estimatedReadMinutes} phút đọc</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-400">
                        {blockManager.blocks.length} khối nội dung
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-[11px] text-slate-600 font-medium">
                        {lastSavedTime ? `Đã lưu lúc ${lastSavedTime}` : 'Tự động lưu đang bật'}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Cột 3: Sidebar Thuộc tính khối bên phải */}
              {showSidebar && (
                <LessonPropertiesPanel
                  onClose={() => setShowSidebar(false)}
                  onOpenInfoTab={() => setMainTab(LessonEditorMainTab.INFO)}
                  activeBlock={activeBlock}
                  activeBlockIndex={activeBlockIndex}
                  parentRowInfo={parentRowInfo}
                  onSelectParentRow={blockManager.setActiveBlockId}
                  onUpdateBlock={blockManager.updateBlock}
                  onRemoveBlock={blockManager.removeBlock}
                  onChangeRowColumnCount={blockManager.setRowColumnCount}
                  onUpdateRowRatio={blockManager.setRowRatio}
                />
              )}
            </div>
      )}

      {/* Modal chọn Chủ đề chính cho bài học */}
      <TopicParentModalPicker
        isOpen={isTopicPickerOpen}
        onClose={() => setIsTopicPickerOpen(false)}
        onSelect={(topicId) => {
          if (topicId) setSelectedTopicId(topicId);
        }}
        topics={topics}
        selectedParentId={selectedTopicId || null}
        title="Chọn Chủ đề chính cho Bài học"
        subtitle="Chọn chủ đề hoặc chuyên đề để phân loại bài học trong chương trình"
        allowRootSelect={false}
        maxDepth={null}
      />

      {/* Modal Xem trước Cây tri thức toàn diện */}
      <CurriculumTreePreviewModal
        isOpen={isCurriculumPreviewOpen}
        onClose={() => setIsCurriculumPreviewOpen(false)}
        highlightTopicId={selectedTopicId || undefined}
        highlightLessonId={lessonId || undefined}
        title="Sơ đồ Cây tri thức toàn chương trình"
        subtitle="Vị trí của bài học này trong cấu trúc lộ trình môn Lịch sử"
      />

      {/* Trợ lý Sơ đồ Cây tri thức Cố định Mép phải (Ask Gemini / Copilot Style) */}
      <CurriculumSidePanel
        isOpen={isSidePanelOpen}
        onClose={() => setIsSidePanelOpen(false)}
        currentTopicTitle={title}
        currentDisplayOrder={displayOrder}
        highlightTopicId={selectedTopicId || undefined}
        highlightLessonId={lessonId || undefined}
      />

      {isHistoryOpen && lessonId && (
        <RevisionHistoryModal
          type="LESSON"
          contentId={lessonId}
          onClose={() => setIsHistoryOpen(false)}
          onChanged={(msg) => {
            setIsHistoryOpen(false);
            onRevisionChanged(msg);
          }}
          onUseSnapshot={handleUseSnapshot}
        />
      )}
    </div>
    </ActiveEditorProvider>
  );
}
