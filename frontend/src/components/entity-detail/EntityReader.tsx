'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ExternalLink, HelpCircle } from 'lucide-react';
import { EntityReaderModel } from './entity-reader-adapter';
import { EntityRelatedByTag, EntitySourcesSection } from './EntityReaderParts';
import { useNoteFacade } from '@/features/notes/facades/useNoteFacade';
import { NoteReaderLayer } from '@/features/notes/components/NoteReaderLayer';
import {
  ReadingAidsPanel,
  type ReadingDockAction,
} from '@/features/reading-aids/components/ReadingAidsPanel';
import { useReadingControls } from '@/features/reading-aids/components/ReadingAidsParts';
import { useLessonAnnotations } from '@/features/lessons/hooks/useLessonAnnotations';
import {
  useInteractiveBlockIslands,
  useLessonMedia,
} from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import {
  LESSON_QUICK_QUIZ_ACTION_KEY,
  dispatchLessonQuickQuizOpen,
  extractQuizBlocks,
  formatQuickQuizTooltip,
  useLessonQuickQuizStatus,
} from '@/features/public-curriculum/components/hub/LessonQuickQuizParts';
import type { InteractiveBlockItem } from '@/features/lessons/utils/interactive-media.strategy';
import { NOTE_TARGET_TYPE } from '@/features/notes/services/note.service';
import { ArticleReadCompleteButton } from '@/features/gamification/components/ArticleReadCompleteButton';
import {
  StudyNextStepsCard,
  StudyNextStepsVariant,
} from '@/components/common/StudyNextStepsCard';
import { READER_RIGHT_SIDEBAR_ATTR } from '@/features/notes/utils/note-cluster.util';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { getSafeExternalHref, sanitizeRichHtml } from '@/utils/common';

const EMPTY_INTERACTIVE_BLOCKS: readonly InteractiveBlockItem[] = [];

interface EntityReaderProps {
  model: EntityReaderModel;
}

export const EntityReader: React.FC<EntityReaderProps> = ({ model }) => {
  const noteFacade = useNoteFacade(NOTE_TARGET_TYPE.ARTICLE, model.id || model.slug);
  const contentRef = useRef<HTMLDivElement>(null);
  const [rightRailOpen, setRightRailOpen] = useState(true);
  useLessonMedia(contentRef, model.html);
  const interactiveBlocks = model.interactiveBlocks ?? EMPTY_INTERACTIVE_BLOCKS;
  const quizScopeKey = `article:${model.id || model.slug}`;
  const quizBlocksList = useMemo(
    () => extractQuizBlocks(interactiveBlocks),
    [interactiveBlocks],
  );
  const { totalQuestions: quizCount, allDone: allQuizzesDone } = useLessonQuickQuizStatus(
    quizScopeKey,
    quizBlocksList,
  );
  const toolbarExtraActions = useMemo<readonly ReadingDockAction[] | undefined>(() => {
    if (quizCount <= 0) return undefined;
    return [
      {
        key: LESSON_QUICK_QUIZ_ACTION_KEY,
        icon: HelpCircle,
        label: formatQuickQuizTooltip(quizCount, allQuizzesDone),
        badge: quizCount,
        onClick: dispatchLessonQuickQuizOpen,
      },
    ];
  }, [quizCount, allQuizzesDone]);
  const interactiveIslands = useInteractiveBlockIslands(
    contentRef,
    model.html,
    interactiveBlocks,
    quizScopeKey,
  );
  const sanitizedHtmlMarkup = useMemo(
    () => ({ __html: sanitizeRichHtml(model.html) }),
    [model.html],
  );
  const annotationTooltip = useLessonAnnotations(contentRef, model.html);
  const { prefs, focusMode, setFocusMode, readingControls } = useReadingControls();

  React.useEffect(() => {
    document.body.dataset.readingTheme = prefs.theme;
    return () => {
      delete document.body.dataset.readingTheme;
    };
  }, [prefs.theme]);

  return (
    <div className={`ue-reader-theme-wrap ue-theme-${prefs.theme} ${focusMode ? 'ue-focus-mode-active' : ''}`}>
      <div className="ue-container ue-container-focus pb-24">
        <div
          className={`ue-layout ${
            focusMode
              ? 'ue-layout-focus-mode'
              : rightRailOpen
                ? 'ue-layout-with-study-rail'
                : 'ue-layout-study-rail-collapsed'
          }`}
        >
          <article
            className={`ue-article-col ue-text-size-${prefs.textSize} ue-line-spacing-${prefs.lineSpacing} ue-content-width-${prefs.contentWidth}`}
          >
            {!focusMode && (
              <div className="mb-4">
                <SmartBackButton
                  fallbackHref={PUBLIC_ROUTES.ARTICLES}
                  label="Quay lại Thư viện bài viết"
                />
              </div>
            )}
            {focusMode && (
              <header
                data-focus-reader-header="true"
                className="mb-8 border-b border-stone-200/80 pb-5 pt-8"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#8C6239]">
                    {model.strategy.badgeLabel} {model.hasKnownDate ? `· ${model.dateLabel}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className="cursor-pointer rounded-full border border-stone-300 px-3 py-1 text-xs font-semibold text-stone-600 transition hover:border-[#8B261E] hover:text-[#8B261E]"
                  >
                    Thoát chế độ tập trung
                  </button>
                </div>
                <h1 className="mt-2 font-serif text-3xl font-bold text-[#2D1A10] sm:text-4xl">{model.name}</h1>
              </header>
            )}
            {model.html ? (
              <div
                ref={contentRef}
                className="ue-bio-blocks ue-article-content"
                dangerouslySetInnerHTML={sanitizedHtmlMarkup}
              />
            ) : (
              <div className="ue-bio-blocks ue-article-content">
                <p>{model.description || 'Đang cập nhật hồ sơ chi tiết...'}</p>
              </div>
            )}

            {!focusMode && model.resourceLinks.length > 0 && (
              <div className="ue-resource-links">
                <h2>Sử liệu & liên kết tham khảo</h2>
                <div className="ue-resource-links-grid">
                  {model.resourceLinks.map((link) => {
                    const safeHref = getSafeExternalHref(link.url);
                    if (!safeHref) {
                      return (
                        <div key={link.id} className="ue-resource-link-card">
                          <span className="ue-resource-link-title">{link.title}</span>
                          {link.note && <p>{link.note}</p>}
                        </div>
                      );
                    }
                    return (
                      <a
                        key={link.id}
                        href={safeHref}
                        target="_blank"
                        rel="noreferrer"
                        className="ue-resource-link-card"
                      >
                        <span className="ue-resource-link-title">
                          {link.title} <ExternalLink size={14} />
                        </span>
                        {link.note && <p>{link.note}</p>}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {!focusMode && model.sources.length > 0 && (
              <EntitySourcesSection sources={model.sources} />
            )}

            {!focusMode && model.id && (
              <ArticleReadCompleteButton articleId={model.id} />
            )}

            {!focusMode && (
              <EntityRelatedByTag articles={model.relatedByTag} />
            )}

            {!focusMode && (model.previous || model.next) && (
              <div className="ue-bottom-nav">
                {model.previous ? (
                  <Link href={model.previous.href} className="ue-bottom-btn prev">
                    <ChevronLeft size={20} />
                    <div>
                      <span className="ue-bottom-sub">{model.previousLabel}</span>
                      <strong className="ue-bottom-title">{model.previous.name}</strong>
                      {model.previous.dateLabel && (
                        <span className="ue-bottom-date">{model.previous.dateLabel}</span>
                      )}
                    </div>
                  </Link>
                ) : (
                  <div />
                )}

                {model.next ? (
                  <Link href={model.next.href} className="ue-bottom-btn next">
                    <div className="text-right">
                      <span className="ue-bottom-sub">{model.nextLabel}</span>
                      <strong className="ue-bottom-title">{model.next.name}</strong>
                      {model.next.dateLabel && (
                        <span className="ue-bottom-date">{model.next.dateLabel}</span>
                      )}
                    </div>
                    <ChevronRight size={20} />
                  </Link>
                ) : (
                  <div />
                )}
              </div>
            )}

            {!focusMode && model.periodName && (
              <div className="my-10 flex items-center justify-center gap-3 text-center font-serif text-stone-400">
                <span>✦</span>
                {model.periodHref ? (
                  <Link
                    href={model.periodHref}
                    className="font-sans text-xs font-bold uppercase tracking-widest text-stone-500 transition hover:text-[#8B261E] hover:underline"
                  >
                    {model.periodName}
                  </Link>
                ) : (
                  <small className="font-sans text-xs font-bold uppercase tracking-widest text-stone-500">
                    {model.periodName}
                  </small>
                )}
                <span>✦</span>
              </div>
            )}
          </article>

          {!focusMode && (
            <aside
              {...{ [READER_RIGHT_SIDEBAR_ATTR]: '' }}
              className="min-w-0 xl:sticky xl:top-24"
            >
              <StudyNextStepsCard
                title={model.name}
                currentPath={`/bai-viet/${model.slug}`}
                topicId={model.topicId}
                periodHref={model.periodHref}
                periodName={model.periodName}
                primaryTag={model.tags[0]?.name ?? null}
                sourceKind="article"
                variant={StudyNextStepsVariant.SIDEBAR}
                collapsed={!rightRailOpen}
                onToggleCollapse={() => setRightRailOpen((v) => !v)}
              />
            </aside>
          )}
        </div>

        {interactiveIslands}
        {annotationTooltip}
        <ReadingAidsPanel
          contentRef={contentRef}
          htmlTrigger={model.html}
          toc={model.toc}
          entities={model.readingEntities}
          onSummarizeSection={(headingId, headingText) => noteFacade.setSummaryTarget({ headingId, headingText })}
          noteFacade={noteFacade}
          articleId={model.id || model.slug}
          readingControls={readingControls}
          extraActions={toolbarExtraActions}
        />
        <NoteReaderLayer
          contentRef={contentRef}
          htmlTrigger={model.html}
          facade={noteFacade}
          targetTitle={model.name}
          targetType={NOTE_TARGET_TYPE.ARTICLE}
          showMarginSticky={prefs.marginSticky}
        />
      </div>
    </div>
  );
};
