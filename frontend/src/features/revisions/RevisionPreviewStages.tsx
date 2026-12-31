'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Clock, Eye, FolderKanban, MapPin } from 'lucide-react';
import { ContentDocumentPreviewSlot } from '@/components/common/CmsFeatureSlots';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { KeyboardKey } from '@/constants/enums';
import { CmsContentPreviewModal, CmsPreviewKind } from './CmsContentPreviewModal';
import {
  ReviewPreviewSurface,
  type ReviewEntityPreviewCardModel,
  type ReviewPreviewModel,
  type ReviewTimelineLinkedArticle,
  type ReviewTimelineNodePreview,
  type ReviewTimelinePreviewModel,
} from './review-preview.registry';

const VIDEO_URL_REGEX = /\.(mp4|webm|mov|ogg)(\?.*|#.*)?$/i;
const isVideoMediaUrl = (url: string): boolean => VIDEO_URL_REGEX.test(url);

function resolveCoverUrl(rawUrl: string): string {
  return rawUrl ? resolveBackendAssetUrl(rawUrl) || rawUrl : '';
}

function EntityCardPreviewStage({ model }: { model: ReviewEntityPreviewCardModel }) {
  const coverUrl = resolveCoverUrl(model.coverImageUrl);
  return (
    <div className="mx-auto max-w-3xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      {coverUrl && (
        <div className="max-h-64 overflow-hidden rounded-xl border border-slate-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl} alt={model.title} className="h-full max-h-64 w-full object-cover" />
        </div>
      )}
      <div>
        <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">
          {model.eyebrow}
        </span>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{model.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {model.summary}
        </p>
      </div>
      {model.metaChips.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {model.metaChips.map((chip) => (
            <span
              key={chip.label}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
            >
              <strong className="text-slate-900">{chip.label}:</strong> {chip.value}
            </span>
          ))}
        </div>
      )}
      {model.childGroups && model.childGroups.length > 0 ? (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {model.childGroupHeading ?? 'Cấu trúc chương & bài học'} ({model.childGroups.length} {model.childGroupUnit ?? 'chương'})
          </div>
          {model.childGroups.map((group, groupIdx) => (
            <div key={`${groupIdx}-${group.title}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-sm font-bold text-slate-900">
                {model.hideChildGroupPrefix ? group.title : `Chương ${groupIdx + 1}: ${group.title}`}
              </div>
              {group.items.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs text-slate-700 sm:text-sm">
                  {group.items.map((item, idx) => (
                    <li key={`${idx}-${item}`} className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5">
                      <span className="font-mono text-xs font-bold text-slate-400">{idx + 1}.</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-xs italic text-slate-400">
                  {model.emptyChildItemLabel ?? 'Chưa có bài học nào trong chương này.'}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : model.childItems.length > 0 ? (
        <div className="border-t border-slate-100 pt-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            Danh sách thành phần ({model.childItems.length})
          </div>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {model.childItems.map((item, idx) => (
              <li
                key={`${idx}-${item}`}
                className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-1.5"
              >
                <span className="font-mono text-xs font-bold text-slate-400">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function LinkedArticleChip({
  article,
  onPreviewArticle,
}: {
  article: ReviewTimelineLinkedArticle;
  onPreviewArticle: (articleId: string) => void;
}) {
  const articleId = article.id;
  if (articleId) {
    return (
      <button
        type="button"
        onClick={() => onPreviewArticle(articleId)}
        title={`Xem trước bài viết: ${article.title}`}
        aria-label={`Xem trước bài viết ${article.title}`}
        className="group inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#7A1F24]/40 hover:bg-rose-50/70 hover:text-[#7A1F24]"
      >
        <BookOpen size={11} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
        <span>{article.title}</span>
        <Eye
          size={11}
          className="shrink-0 text-slate-400 transition group-hover:text-[#7A1F24]"
          aria-hidden="true"
        />
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
      <BookOpen size={11} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
      <span>{article.title}</span>
    </span>
  );
}

function TimelineMilestoneItem({
  node,
  index,
  onPreviewArticle,
}: {
  node: ReviewTimelineNodePreview;
  index: number;
  onPreviewArticle: (articleId: string) => void;
}) {
  const thumbUrl = resolveCoverUrl(node.imageUrl);
  return (
    <li className="relative pb-6 pl-8 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute -left-[13px] top-1 inline-flex size-6 items-center justify-center rounded-full border-2 border-white bg-[#7A1F24] text-[10px] font-bold text-white shadow-xs ring-2 ring-amber-200"
      >
        {index + 1}
      </span>
      <article className="rounded-xl border border-amber-200/80 bg-[#FFFCF5] p-4 shadow-2xs transition hover:border-amber-300">
        <div className="flex flex-wrap items-center gap-2">
          {node.dateLabel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-amber-900">
              <Clock size={11} aria-hidden="true" />
              {node.dateLabel}
            </span>
          )}
          <h3 className="text-sm font-bold text-slate-900 sm:text-[15px]">{node.title}</h3>
        </div>

        {(node.description || thumbUrl) && (
          isVideoMediaUrl(thumbUrl) ? (
            <div className="mt-2.5 space-y-2.5">
              {node.description && (
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-[13px]">{node.description}</p>
              )}
              <video controls playsInline preload="metadata" src={thumbUrl} aria-label={node.title} className="max-h-56 w-full rounded-lg border border-amber-200/70 bg-black" />
            </div>
          ) : (
            <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start">
              {node.description && (
                <p className="min-w-0 flex-1 whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-[13px]">{node.description}</p>
              )}
              {thumbUrl && (
                <div className="shrink-0 overflow-hidden rounded-lg border border-amber-200/70 bg-white sm:w-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbUrl} alt={node.title} className="h-20 w-full object-cover sm:w-28" />
                </div>
              )}
            </div>
          )
        )}

        {node.linkedArticles.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-amber-100 pt-2.5">
            {node.linkedArticles.map((article, articleIdx) => (
              <LinkedArticleChip
                key={article.id ?? `${articleIdx}-${article.title}`}
                article={article}
                onPreviewArticle={onPreviewArticle}
              />
            ))}
          </div>
        )}
      </article>
    </li>
  );
}

function TimelinePreviewStage({ model }: { model: ReviewTimelinePreviewModel }) {
  const [previewArticleId, setPreviewArticleId] = useState<string | null>(null);
  const coverUrl = resolveCoverUrl(model.coverImageUrl);

  useEffect(() => {
    if (!previewArticleId) return undefined;
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setPreviewArticleId(null);
      }
    };
    window.addEventListener('keydown', onCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', onCaptureKeyDown, true);
  }, [previewArticleId]);

  return (
    <>
      <div
        data-testid="timeline-preview-stage"
        className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6"
      >
        {coverUrl && (
          <div className="max-h-60 overflow-hidden rounded-xl border border-amber-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={model.title} className="h-full max-h-60 w-full object-cover" />
          </div>
        )}

        <header className="space-y-2 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
              {model.eyebrow}
            </span>
            {model.topicName && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#7A1F24]">
                <FolderKanban size={11} aria-hidden="true" />
                <span>{model.topicName}</span>
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {model.nodes.length} mốc sự kiện
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{model.title}</h2>
          {model.summary && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {model.summary}
            </p>
          )}
        </header>

        {model.nodes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Chưa có mốc sự kiện nào trong dòng thời gian này.
          </p>
        ) : (
          <ol
            aria-label="Trục dòng thời gian lịch sử"
            className="relative ml-3 border-l-2 border-amber-300/90 py-1"
          >
            {model.nodes.map((node, idx) => (
              <TimelineMilestoneItem
                key={`${idx}-${node.dateLabel}-${node.title}`}
                node={node}
                index={idx}
                onPreviewArticle={setPreviewArticleId}
              />
            ))}
          </ol>
        )}

        <TimelineMapAndTerritorySection mapPins={model.mapPins} territories={model.territories} />
      </div>

      {previewArticleId && typeof document !== 'undefined'
        ? createPortal(
            <CmsContentPreviewModal
              isOpen
              kind={CmsPreviewKind.ARTICLE}
              contentId={previewArticleId}
              onClose={() => setPreviewArticleId(null)}
            />,
            document.body,
          )
        : null}
    </>
  );
}

function TimelineMapAndTerritorySection({
  mapPins = [],
  territories = [],
}: Pick<ReviewTimelinePreviewModel, 'mapPins' | 'territories'>) {
  if (mapPins.length === 0 && territories.length === 0) return null;
  return (
    <section className="space-y-3 border-t border-slate-100 pt-4">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
        <MapPin size={13} className="text-[#7A1F24]" aria-hidden="true" />
        <span>Bản đồ &amp; Lãnh thổ đi kèm</span>
      </div>
      {mapPins.length > 0 && (
        <ul className="space-y-1.5">
          {mapPins.map((pin, idx) => (
            <li key={`pin-${idx}-${pin.title}`} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-slate-900">{pin.title}</strong>
                {pin.kindLabel && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">{pin.kindLabel}</span>}
                {pin.nodeTitle && <span className="text-slate-500">Mốc: {pin.nodeTitle}</span>}
              </div>
              {pin.sourceText && <p className="mt-0.5 text-[11px] text-slate-500">Nguồn: {pin.sourceText}</p>}
            </li>
          ))}
        </ul>
      )}
      {territories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {territories.map((territory, idx) => (
            <span key={`territory-${idx}-${territory.name}`} className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs text-amber-950">
              <strong>{territory.name}</strong>
              {territory.subtitle ? ` — ${territory.subtitle}` : ''}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function ReviewPreviewStage({
  model,
  compact,
}: {
  model: ReviewPreviewModel;
  compact: boolean;
}) {
  if (model.surface === ReviewPreviewSurface.DOCUMENT) {
    return (
      <ContentDocumentPreviewSlot
        kind={model.documentKind}
        record={model.record}
        labels={model.labels}
        compact={compact}
      />
    );
  }
  if (model.surface === ReviewPreviewSurface.TIMELINE) {
    return <TimelinePreviewStage model={model} />;
  }
  return <EntityCardPreviewStage model={model} />;
}
