'use client';

import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { LessonLeftToolSidebar } from '@/features/lessons/components/LessonLeftToolSidebar';
import { BlockBuilderCanvas } from '@/features/lessons/components/builder/BlockBuilderCanvas';
import { ActiveEditorProvider } from '@/features/lessons/hooks/useLessonAnnotations';
import { LeftSidebarMode } from '@/features/lessons/types/editor.types';
import { BLOG_BASIC_BLOCK_TYPES } from '../utils/blog-block.strategy';
import { useBlogCreateFacade } from '../facades/useBlogCreateFacade';
import { BlogPreviewModal } from './BlogCreateParts';
import {
  BlogCreateRightPanel,
  BlogCreateTopBar,
  BlogRightPanelTab,
} from './BlogCreateSidebarParts';

const BLOG_CREATE_FORM_ID = 'hisgo-blog-create-form';

const HEADER_FIELD_LABEL_CLASS =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F6454]';

export function BlogCreatePage() {
  const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);
  const [leftSidebarMode, setLeftSidebarMode] = useState<LeftSidebarMode>(
    LeftSidebarMode.BLOCKS,
  );
  const [rightTab, setRightTab] = useState<BlogRightPanelTab>(
    BlogRightPanelTab.BLOCK_PROPERTIES,
  );

  const {
    title,
    setTitle,
    excerpt,
    setExcerpt,
    tagInput,
    setTagInput,
    tags,
    period,
    setPeriod,
    events,
    setEvents,
    characters,
    setCharacters,
    locations,
    setLocations,
    entities,
    setEntities,
    historicalContext,
    setHistoricalContext,
    blocks,
    activeBlockId,
    setActiveBlockId,
    activeBlock,
    activeBlockIndex,
    tocItems,
    previewHtml,
    references,
    isSubmitting,
    isUploadingCover,
    submitError,
    showPreview,
    setShowPreview,
    draftSavedAt,
    hasDraftContent,
    readingMetrics,
    filledMetaCount,
    coverImageUrl,
    uploadCoverImageFile,
    handleCoverImageChange,
    removeCoverImage,
    addTag,
    removeTag,
    addReference,
    updateReference,
    removeReference,
    addBlock,
    updateBlock,
    removeBlock,
    moveBlock,
    moveBlockByDirection,
    resetDraft,
    handleSubmit,
  } = useBlogCreateFacade();

  const isInspectorVisible =
    rightTab === BlogRightPanelTab.BLOCK_PROPERTIES && !showPreview;

  return (
    <main className="min-h-screen bg-[#F6F1E7] text-[#1F2A2B]">
      <Header activeTab="blog" />

      <AuthRequiredGate
        title="Đăng nhập để viết bài Blog"
        description="Vui lòng đăng nhập tài khoản HISGO để soạn thảo và gửi duyệt bài viết chuyên khảo lên Blog Cộng đồng."
      >
      <BlogCreateTopBar
        formId={BLOG_CREATE_FORM_ID}
        draftSavedAt={draftSavedAt}
        hasDraftContent={hasDraftContent}
        readingMetrics={readingMetrics}
        isSubmitting={isSubmitting}
        onResetDraft={() => resetDraft(true)}
        onOpenPreview={() => setShowPreview(true)}
      />

      <ActiveEditorProvider isInspectorVisible={isInspectorVisible}>
        <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-6 lg:px-8">
          <div className="flex flex-col items-start gap-5 lg:flex-row">
            <LessonLeftToolSidebar
              tourAnchor="blog-left-blocks"
              allowedBlockTypes={[...BLOG_BASIC_BLOCK_TYPES]}
              isCollapsed={isLeftSidebarCollapsed}
              onCollapse={() => setIsLeftSidebarCollapsed(true)}
              onExpand={() => setIsLeftSidebarCollapsed(false)}
              mode={leftSidebarMode}
              onChangeMode={setLeftSidebarMode}
              tocItems={tocItems}
              onInsertBlock={(type) => {
                const newId = addBlock(type);
                setActiveBlockId(newId);
              }}
            />

            <form
              id={BLOG_CREATE_FORM_ID}
              data-tour="blog-editor-sheet"
              onSubmit={handleSubmit}
              className="flex-1 min-w-0 w-full rounded-[22px] border border-[#DFD2BC] bg-[#FFFDF9] p-5 shadow-[0_12px_36px_rgba(31,42,43,0.05)] md:p-8"
            >
              {submitError ? (
                <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-600" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className="mb-6 space-y-4 border-b border-[#ECE3D3] pb-6">
                <div>
                  <label htmlFor="post-title" className={HEADER_FIELD_LABEL_CLASS}>
                    Tiêu đề bài viết <span className="text-[#7A1F24]">*</span>
                  </label>
                  <div className="rounded-xl border border-[#DFD2BC] bg-[#FAF7F1]/80 px-4 py-3 font-[family-name:var(--font-heading)] text-2xl font-bold leading-[1.25] tracking-[-0.02em] text-[#1F2A2B] transition-all focus-within:border-[#C5A059] focus-within:bg-[#FFFDF9] focus-within:ring-2 focus-within:ring-[#C5A059]/20 md:text-[2rem]">
                    <textarea
                      id="post-title"
                      aria-label="Tiêu đề bài viết"
                      rows={2}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Nhập tiêu đề bài viết..."
                      className="block w-full resize-none bg-transparent text-inherit outline-none placeholder:font-normal placeholder:text-[#AEA18E]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="excerpt" className={HEADER_FIELD_LABEL_CLASS}>
                    Tóm tắt ngắn <span className="text-[#7A1F24]">*</span>
                  </label>
                  <div className="rounded-xl border border-[#DFD2BC] bg-[#FAF7F1]/80 px-4 py-3 text-[1rem] italic leading-[1.7] text-[#3B4644] transition-all focus-within:border-[#C5A059] focus-within:bg-[#FFFDF9] focus-within:ring-2 focus-within:ring-[#C5A059]/20">
                    <textarea
                      id="excerpt"
                      aria-label="Tóm tắt ngắn"
                      rows={2}
                      value={excerpt}
                      onChange={(event) => setExcerpt(event.target.value)}
                      placeholder="Viết đoạn mở đầu ngắn gọn giới thiệu chủ đề, không gian và góc nhìn bài viết..."
                      className="block w-full resize-none bg-transparent text-inherit outline-none placeholder:text-[#AEA18E]"
                    />
                  </div>
                </div>
              </div>

              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6F6454]">
                  Nội dung bài viết
                </span>
                <span className="text-xs text-[#8A7F70]">{blocks.length} khối</span>
              </div>

              <BlockBuilderCanvas
                allowedBlockTypes={[...BLOG_BASIC_BLOCK_TYPES]}
                blocks={blocks}
                activeBlockId={activeBlockId}
                onSelectBlock={(id) => {
                  setActiveBlockId(id);
                }}
                onAddBlock={(type, atIndex) => {
                  const newId = addBlock(type, atIndex);
                  setActiveBlockId(newId);
                }}
                onUpdateBlock={updateBlock}
                onRemoveBlock={removeBlock}
                onMoveBlock={moveBlock}
                onMoveByDirection={moveBlockByDirection}
              />

              <p className="mt-5 text-center text-xs text-[#8A7F70]">
                Bài viết sau khi gửi sẽ được chuyển qua kiểm duyệt trước khi xuất bản công khai.
              </p>
            </form>

            <BlogCreateRightPanel
              activeTab={rightTab}
              onChangeTab={setRightTab}
              activeBlock={activeBlock}
              activeBlockIndex={activeBlockIndex}
              onUpdateBlock={updateBlock}
              onRemoveBlock={removeBlock}
              coverImageUrl={coverImageUrl}
              isUploadingCover={isUploadingCover}
              onCoverFileChange={handleCoverImageChange}
              onUploadCoverFile={uploadCoverImageFile}
              onRemoveCover={removeCoverImage}
              tagInput={tagInput}
              setTagInput={setTagInput}
              tags={tags}
              onAddTag={() => addTag()}
              onRemoveTag={removeTag}
              filledMetaCount={filledMetaCount}
              period={period}
              setPeriod={setPeriod}
              events={events}
              setEvents={setEvents}
              characters={characters}
              setCharacters={setCharacters}
              locations={locations}
              setLocations={setLocations}
              entities={entities}
              setEntities={setEntities}
              historicalContext={historicalContext}
              setHistoricalContext={setHistoricalContext}
              references={references}
              onAddReference={addReference}
              onUpdateReference={updateReference}
              onRemoveReference={removeReference}
            />
          </div>
        </div>
      </ActiveEditorProvider>

      <BlogPreviewModal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        coverImageUrl={coverImageUrl}
        title={title}
        excerpt={excerpt}
        tags={tags}
        previewHtml={previewHtml}
        references={references}
        historicalMeta={{
          period,
          events,
          characters,
          locations,
          entities,
          historicalContext,
        }}
      />
      </AuthRequiredGate>

      <Footer />
    </main>
  );
}
