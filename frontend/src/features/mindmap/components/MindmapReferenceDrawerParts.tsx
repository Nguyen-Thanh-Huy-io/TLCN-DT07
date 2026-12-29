'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, ExternalLink, Lock, Plus, StickyNote } from 'lucide-react';
import { useLessonAnnotations } from '@/features/lessons/hooks/useLessonAnnotations';
import type { InteractiveBlockItem } from '@/features/lessons/utils/interactive-media.strategy';
import { NoteReaderLayer } from '@/features/notes/components/NoteReaderLayer';
import { useNoteFacade } from '@/features/notes/facades/useNoteFacade';
import { NOTE_TARGET_TYPE } from '@/features/notes/services/note.service';
import {
  useInteractiveBlockIslands,
  useLessonMedia,
} from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { sanitizeRichHtml } from '@/utils/common';
import { ReaderSourceKind } from '../constants/mindmap.constants';
import type { MindmapArticleRef } from '../services/mindmap.service';
import { makeExcerptTitle } from '../services/saved-materials.service';
import type { ReadableStudyMaterial } from '../hooks/useMindmapReferenceDrawer';

const EMPTY_INTERACTIVE_BLOCKS: readonly InteractiveBlockItem[] = [];

export function MaterialBookmarkToggleButton({
  saved,
  onToggle,
}: {
  saved: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={saved ? 'Bỏ khỏi mục yêu thích' : 'Lưu vào mục yêu thích'}
      aria-label={saved ? 'Bỏ khỏi mục yêu thích' : 'Lưu vào mục yêu thích'}
      className={`grid size-7 shrink-0 place-items-center rounded-lg transition cursor-pointer ${
        saved
          ? 'bg-amber-50 text-amber-600 hover:bg-amber-100'
          : 'text-slate-400 hover:bg-slate-100 hover:text-amber-600'
      }`}
    >
      <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

export function MaterialReaderBody({
  material,
  selectedNodeTitle,
  isDrawerOpen = true,
  onSelectExcerpt,
  onCreateBranch,
}: {
  material: ReadableStudyMaterial;
  selectedNodeTitle?: string;
  isDrawerOpen?: boolean;
  onSelectExcerpt: (text: string) => void;
  onCreateBranch: (payload: { title: string; note?: string; articleRef?: MindmapArticleRef }) => void;
}) {
  const [tocOpen, setTocOpen] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);
  const interactiveBlocks = material.interactiveBlocks ?? EMPTY_INTERACTIVE_BLOCKS;
  const quizScopeKey = `ref-drawer:${material.kind}:${material.id || material.slug}`;
  useLessonMedia(contentRef, material.compiledHtml);
  const interactiveIslands = useInteractiveBlockIslands(
    contentRef,
    material.compiledHtml,
    interactiveBlocks,
    quizScopeKey,
  );
  const annotationTooltip = useLessonAnnotations(contentRef, material.compiledHtml);
  const noteTargetType =
    material.kind === ReaderSourceKind.LESSON
      ? NOTE_TARGET_TYPE.LESSON
      : NOTE_TARGET_TYPE.ARTICLE;
  const noteFacade = useNoteFacade(noteTargetType, material.id || material.slug);
  const sanitizedHtmlMarkup = useMemo(
    () => ({ __html: sanitizeRichHtml(material.compiledHtml) }),
    [material.compiledHtml],
  );

  const captureSelection = () => {
    const selected = window.getSelection()?.toString().trim() ?? '';
    if (selected.length >= 2) {
      onSelectExcerpt(selected.slice(0, 500));
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 text-sm text-slate-800" onMouseUp={captureSelection}>
      {material.subtitle && (
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-700">
          {material.subtitle}
        </div>
      )}
      <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold leading-snug text-slate-900">
        {material.title}
      </h2>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onCreateBranch({
              title: makeExcerptTitle(material.title),
              note: material.summary ?? undefined,
              articleRef: material.articleRef,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
          title={`Thêm làm nhánh con của "${selectedNodeTitle || 'Gốc'}"`}
        >
          <Plus size={12} /> Tạo nhánh từ bài này
        </button>
        <button
          type="button"
          onClick={noteFacade.openDrawer}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
          title="Xem và tạo ghi chú cá nhân cho tài liệu này"
        >
          <StickyNote size={12} /> Ghi chú{noteFacade.allNotesCount > 0 ? ` (${noteFacade.allNotesCount})` : ''}
        </button>
        <span className="text-[11px] text-slate-400">
          Mẹo: Bôi đen đoạn chữ bất kỳ bên dưới để đưa vào Mindmap
        </span>
      </div>

      {material.tocItems.length > 0 && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
          <button
            type="button"
            onClick={() => setTocOpen((v) => !v)}
            className="flex w-full items-center justify-between font-bold text-slate-700 cursor-pointer"
          >
            <span>Đề mục chính ({material.tocItems.length})</span>
            <span className="text-[10.5px] font-semibold text-indigo-600">{tocOpen ? 'Thu gọn' : 'Mở'}</span>
          </button>
          {tocOpen && (
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
              {material.tocItems.map((item) => (
                <li key={item.id} className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-white">
                  <button
                    type="button"
                    onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="min-w-0 flex-1 truncate text-left text-[11.5px] font-medium text-slate-700 hover:text-indigo-700 cursor-pointer"
                    style={{ paddingLeft: `${Math.max(0, item.level - 1) * 10}px` }}
                  >
                    {item.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateBranch({ title: makeExcerptTitle(item.text), articleRef: material.articleRef })}
                    className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 opacity-0 group-hover:opacity-100 hover:bg-indigo-600 hover:text-white cursor-pointer"
                  >
                    + Nhánh
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {material.summary && (
        <p className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 text-xs italic leading-relaxed text-slate-700">
          {material.summary}
        </p>
      )}

      {material.compiledHtml ? (
        <div
          ref={contentRef}
          className="ue-article-content mt-4 space-y-3 text-[13.5px] leading-relaxed text-slate-800"
          dangerouslySetInnerHTML={sanitizedHtmlMarkup}
        />
      ) : (
        <p className="mt-6 text-center text-xs text-slate-400">
          Bài viết này chưa có nội dung khối chi tiết.
        </p>
      )}
      {interactiveIslands}
      {annotationTooltip}
      {isDrawerOpen && (
        <NoteReaderLayer
          contentRef={contentRef}
          htmlTrigger={material.compiledHtml}
          facade={noteFacade}
          targetTitle={material.title}
          targetType={noteTargetType}
          showMarginSticky={false}
        />
      )}
    </div>
  );
}

export function LockedLessonNotice({ slug }: { slug: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs">
      <div className="grid size-11 place-items-center rounded-full bg-amber-50 text-amber-600">
        <Lock size={20} />
      </div>
      <h3 className="mt-3 text-sm font-bold text-slate-900">Bài học thuộc lộ trình chưa ghi danh</h3>
      <p className="mt-1 max-w-xs text-slate-500">
        Hãy mở trang bài học để đăng ký lộ trình miễn phí, sau đó quay lại đây đọc và vẽ sơ đồ.
      </p>
      <Link
        href={PUBLIC_ROUTES.LESSON(slug)}
        target="_blank"
        className="mt-3 inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700"
      >
        Mở trang Bài học <ExternalLink size={12} />
      </Link>
    </div>
  );
}
