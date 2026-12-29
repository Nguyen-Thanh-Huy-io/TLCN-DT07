'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import {
  DrawerResizeEdge,
  DrawerResizeHandle,
  useResizableDrawer,
} from '@/components/common/ResizableDrawerHandle';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import '@/components/entity-detail/entity-reader.css';
import {
  isMaterialSaved,
  toggleSavedMaterial,
} from '@/features/saved-materials/services/saved-material.service';
import {
  ReaderSourceKind,
  toSavedMaterialKind,
} from '../constants/mindmap.constants';
import type { MindmapArticleRef } from '../services/mindmap.service';
import { makeExcerptTitle } from '../services/saved-materials.service';
import {
  useMindmapReferenceDrawer,
  type ReadableStudyMaterial,
  type RequestedReaderSearch,
  type RequestedReaderSource,
} from '../hooks/useMindmapReferenceDrawer';
import { MindmapReferenceBrowser } from './MindmapReferenceBrowser';
import {
  LockedLessonNotice,
  MaterialBookmarkToggleButton,
  MaterialReaderBody,
} from './MindmapReferenceDrawerParts';
import { MindmapSavedFavoritesPanel } from './MindmapSavedFavoritesPanel';

export type { ReadableStudyMaterial, RequestedReaderSearch, RequestedReaderSource };

export enum DrawerSide {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

const TAB_ACTIVE_CLS = 'bg-white text-indigo-700 shadow-2xs';
const TAB_IDLE_CLS = 'text-slate-600 hover:text-slate-900';

function resolveDrawerWidthClass(customWidth: number | null, wide: boolean): string {
  if (customWidth !== null) return 'w-full sm:w-[var(--drawer-w)]';
  return wide
    ? 'w-full sm:w-[54%] sm:max-w-[760px]'
    : 'w-full sm:w-[390px] xl:w-[440px]';
}

/** Ngăn đọc Bài viết / Bài học chia đôi màn hình ngay trong Mindmap Studio để vừa xem vừa vẽ. */
export function MindmapReferenceDrawer({
  isOpen = true,
  requestedSource,
  requestedSearch,
  side = DrawerSide.LEFT,
  attachedArticles,
  selectedNodeTitle,
  onCreateBranchFromText,
  onAppendToSelectedNote,
  onClose,
}: {
  isOpen?: boolean;
  requestedSource: RequestedReaderSource | null;
  requestedSearch?: RequestedReaderSearch | null;
  side?: DrawerSide;
  attachedArticles: MindmapArticleRef[];
  selectedNodeTitle?: string;
  onCreateBranchFromText: (payload: { title: string; note?: string; articleRef?: MindmapArticleRef }) => void;
  onAppendToSelectedNote: (text: string, articleRef?: MindmapArticleRef) => void;
  onClose: () => void;
}) {
  const drawer = useMindmapReferenceDrawer({ requestedSource, requestedSearch });
  const asideRef = useRef<HTMLElement>(null);
  const resizeEdge =
    side === DrawerSide.RIGHT ? DrawerResizeEdge.LEFT : DrawerResizeEdge.RIGHT;
  const resize = useResizableDrawer({
    containerRef: asideRef,
    edge: resizeEdge,
    storageKey: `hisgo:ref-drawer-width:${side}`,
    minWidth: 320,
    maxWidth: 960,
  });
  const { material, selectedExcerpt } = drawer;
  const drawerWidthClass = resolveDrawerWidthClass(resize.customWidth, drawer.wide);

  const renderDrawerContent = () => {
    if (drawer.detailLoading) {
      return (
        <div className="flex flex-1 items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 size={16} className="animate-spin text-indigo-600" /> Đang tải nội dung…
        </div>
      );
    }
    if (drawer.lockedSlug) return <LockedLessonNotice slug={drawer.lockedSlug} />;
    if (drawer.detailError) {
      return (
        <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {drawer.detailError}
        </div>
      );
    }
    if (material) {
      return (
        <MaterialReaderBody
          key={`${material.kind}:${material.id || material.slug}`}
          material={material}
          selectedNodeTitle={selectedNodeTitle}
          isDrawerOpen={isOpen}
          onSelectExcerpt={drawer.setSelectedExcerpt}
          onCreateBranch={onCreateBranchFromText}
        />
      );
    }
    if (drawer.kind === ReaderSourceKind.SAVED) {
      return (
        <MindmapSavedFavoritesPanel
          loading={drawer.savedLoading}
          snapshot={drawer.savedSnapshot}
          catalog={drawer.savedCatalog}
          onOpenItem={(k, slug) => void drawer.openMaterial(k, slug)}
          onCreateBranch={onCreateBranchFromText}
        />
      );
    }
    return (
      <MindmapReferenceBrowser
        kind={drawer.kind}
        query={drawer.query}
        loading={drawer.listLoading}
        articles={drawer.articles}
        attachedArticles={attachedArticles}
        categories={drawer.categories}
        topics={drawer.topics}
        selectedCategoryId={drawer.selectedCategoryId}
        selectedTopicId={drawer.selectedTopicId}
        enrolledGroups={drawer.enrolledGroups}
        enrolledNotSignedIn={drawer.enrolledNotSignedIn}
        selectedPathId={drawer.selectedPathId}
        selectedLessonTopicId={drawer.selectedLessonTopicId}
        savedSnapshot={drawer.savedSnapshot}
        onQueryChange={drawer.setQuery}
        onCategoryChange={drawer.setSelectedCategoryId}
        onTopicChange={drawer.setSelectedTopicId}
        onPathChange={drawer.setSelectedPathId}
        onLessonTopicChange={drawer.setSelectedLessonTopicId}
        onOpenItem={(k, slug) => void drawer.openMaterial(k, slug)}
        onToggleSaved={(k, id) => {
          void toggleSavedMaterial(toSavedMaterialKind(k), id);
        }}
      />
    );
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden print:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        ref={asideRef}
        style={resize.widthStyle}
        aria-label="Ngăn đọc Bài viết và Bài học"
        aria-hidden={!isOpen || undefined}
        className={`absolute inset-y-0 ${
          side === DrawerSide.RIGHT
            ? 'right-0 border-l-2 border-[#1A120B]'
            : 'left-0 border-r border-slate-200'
        } z-40 ${isOpen ? 'flex' : 'hidden'} h-full shrink-0 flex-col bg-white shadow-2xl ${
          resize.isResizing ? 'transition-none' : 'transition-[width] duration-150'
        } lg:relative lg:z-auto lg:shadow-xl print:hidden ${drawerWidthClass}`}
      >
        <DrawerResizeHandle
          edge={resizeEdge}
          isResizing={resize.isResizing}
          visibleClassName="hidden sm:flex"
          onPointerDown={resize.startResize}
          onDoubleClick={resize.resetWidth}
          onNudge={resize.nudgeWidth}
        />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
          {drawer.hasDetailState ? (
            <button
              type="button"
              onClick={drawer.clearDetail}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <ArrowLeft size={13} /> Danh sách
            </button>
          ) : (
            <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 text-[11.5px] font-semibold">
              <button
                type="button"
                onClick={() => drawer.setKind(ReaderSourceKind.ARTICLE)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer ${
                  drawer.kind === ReaderSourceKind.ARTICLE ? TAB_ACTIVE_CLS : TAB_IDLE_CLS
                }`}
              >
                <BookOpen size={12} /> Bài viết
              </button>
              <button
                type="button"
                onClick={() => drawer.setKind(ReaderSourceKind.LESSON)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer ${
                  drawer.kind === ReaderSourceKind.LESSON ? TAB_ACTIVE_CLS : TAB_IDLE_CLS
                }`}
              >
                <GraduationCap size={12} /> Bài học
              </button>
              <button
                type="button"
                onClick={() => drawer.setKind(ReaderSourceKind.SAVED)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer ${
                  drawer.kind === ReaderSourceKind.SAVED ? 'bg-white text-amber-700 shadow-2xs' : TAB_IDLE_CLS
                }`}
              >
                <Bookmark size={12} /> Yêu thích
              </button>
            </div>
          )}

          <div className="flex items-center gap-1">
            {material && (
              <>
                <MaterialBookmarkToggleButton
                  saved={isMaterialSaved(drawer.savedSnapshot, toSavedMaterialKind(material.kind), material.id)}
                  onToggle={() => void toggleSavedMaterial(toSavedMaterialKind(material.kind), material.id)}
                />
                <Link
                  href={material.publicHref}
                  target="_blank"
                  title="Mở trang đầy đủ trong tab mới"
                  className="grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <ExternalLink size={14} />
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                resize.resetWidth();
                drawer.setWide((w) => !w);
              }}
              title={drawer.wide ? 'Thu gọn ngăn đọc' : 'Mở rộng ngăn đọc'}
              className="hidden sm:grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              {drawer.wide ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Đóng ngăn tài liệu"
              className="grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {renderDrawerContent()}

        {selectedExcerpt && material && (
          <div className="border-t border-indigo-200 bg-indigo-50/95 p-3 text-xs shadow-inner">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-indigo-900">
                <Sparkles size={12} className="text-indigo-600" /> Đoạn đã chọn:
              </span>
              <button
                type="button"
                onClick={() => drawer.setSelectedExcerpt('')}
                className="rounded p-0.5 text-indigo-400 hover:text-indigo-800 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
            <p className="mb-2.5 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] italic text-slate-700 line-clamp-2">
              &ldquo;{selectedExcerpt}&rdquo;
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onCreateBranchFromText({
                    title: makeExcerptTitle(selectedExcerpt),
                    note: selectedExcerpt,
                    articleRef: material.articleRef,
                  });
                  drawer.setSelectedExcerpt('');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus size={12} /> Tạo nhánh mới
              </button>
              <button
                type="button"
                disabled={!selectedNodeTitle}
                onClick={() => {
                  onAppendToSelectedNote(selectedExcerpt, material.articleRef);
                  drawer.setSelectedExcerpt('');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-indigo-300 bg-white px-2.5 py-1.5 font-bold text-indigo-800 hover:bg-indigo-100 disabled:opacity-45 cursor-pointer"
              >
                + Vào ghi chú
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
