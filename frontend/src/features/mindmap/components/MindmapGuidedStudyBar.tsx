'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { LEARNING_ROUTES } from '@/constants/routes';
import {
  MindmapRecallRating,
  MindmapStudyPhase,
} from '../constants/mindmap.constants';
import type { GuidedStudyContext } from '../hooks/use-mindmap-recall-session';
import type { MindmapNode } from '../services/mindmap.service';
import { nodeArticlesOf } from './MindmapNodeCard';

const RATING_ACTIONS: ReadonlyArray<{
  readonly rating: MindmapRecallRating;
  readonly shortcut: string;
  readonly label: string;
  readonly cls: string;
}> = [
  {
    rating: MindmapRecallRating.FORGOT,
    shortcut: '1',
    label: 'Quên',
    cls: 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100',
  },
  {
    rating: MindmapRecallRating.FUZZY,
    shortcut: '2',
    label: 'Mơ hồ',
    cls: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
  },
  {
    rating: MindmapRecallRating.REMEMBERED,
    shortcut: '3',
    label: 'Nhớ',
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  },
];

function StudySidebarHeader({
  context,
  onExit,
}: {
  context: GuidedStudyContext;
  onExit: () => void;
}) {
  const { phase, currentIndex, totalQueue, stats } = context;
  const doneCount = stats.rememberedCount + stats.fuzzyCount + stats.forgotCount;
  const percent = totalQueue > 0 ? Math.round((doneCount / totalQueue) * 100) : 100;
  const isSummary = phase === MindmapStudyPhase.SUMMARY;

  return (
    <div className="border-b border-slate-100 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles size={14} className="shrink-0 text-[#7A1F24]" />
          <span className="text-xs font-extrabold text-slate-900">
            {isSummary ? 'Tổng kết ôn tập' : 'Ôn tập chủ động'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isSummary && (
            <span className="rounded-full bg-[#FAF5E6] px-2 py-0.5 text-[11px] font-bold text-[#7A1F24]">
              Nút {Math.min(currentIndex + 1, totalQueue)}/{totalQueue}
            </span>
          )}
          <button
            type="button"
            onClick={onExit}
            title="Thoát ôn tập (Esc)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X size={12} />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {!isSummary && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            style={{ width: `${percent}%` }}
            className="h-full rounded-full bg-[#7A1F24] transition-all duration-300"
          />
        </div>
      )}
    </div>
  );
}

function ThinkingStepView({
  breadcrumb,
  edgeHint,
  onReveal,
}: {
  breadcrumb: string;
  edgeHint?: string;
  onReveal: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Vị trí nhánh hiện tại
        </p>
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold leading-relaxed text-slate-700">
          {breadcrumb || 'Nhánh chính'}
        </p>
        {edgeHint && (
          <div className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E6] px-2.5 py-1 text-[11px] font-bold text-[#7A1F24] ring-1 ring-[#E6D5B8]">
            Gợi ý đường nối: {edgeHint}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-dashed border-[#E6D5B8] bg-[#FDFBF7] p-3.5 text-xs leading-relaxed text-slate-700">
        Tự hình dung trong đầu <strong>tiêu đề, mốc niên đại và ý chính</strong> của nhánh đang sáng trên sơ đồ, sau đó bấm nút bên dưới để đối chiếu.
      </div>

      <button
        type="button"
        data-testid="btn-study-reveal"
        onClick={onReveal}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1F24] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#5E161A] cursor-pointer"
      >
        <Eye size={14} />
        <span>Hiện đáp án</span>
        <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd>
      </button>
    </div>
  );
}

function NodeAnswerCard({ node }: { node: MindmapNode }) {
  const articles = nodeArticlesOf(node);
  const timeChip = node.dateLabel?.trim() || node.badge?.trim();

  return (
    <div className="space-y-2 rounded-2xl border border-[#E6D5B8] bg-[#FDFBF7] p-3.5">
      <p className="text-sm font-extrabold leading-snug text-slate-900">{node.title}</p>

      {timeChip && (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900">
          <CalendarDays size={11} />
          {timeChip}
        </span>
      )}

      {node.note?.trim() && (
        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">{node.note}</p>
      )}

      {articles.length > 0 && (
        <div className="space-y-1 border-t border-[#E6D5B8]/60 pt-2">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
            Tư liệu HISGO
          </p>
          {articles.map((art) => (
            <div
              key={art.id}
              className="flex items-center gap-1.5 text-[11.5px] font-semibold text-indigo-700"
            >
              <BookOpen size={11} className="shrink-0" />
              <span className="truncate">{art.title}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RevealedStepView({
  breadcrumb,
  node,
  onRate,
}: {
  breadcrumb: string;
  node: MindmapNode | null;
  onRate: (rating: MindmapRecallRating) => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-[11px] font-semibold text-slate-500">{breadcrumb || 'Nhánh chính'}</p>

      {node && <NodeAnswerCard node={node} />}

      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-700">Mức độ nhớ nhánh này:</p>
        <div className="grid grid-cols-3 gap-2">
          {RATING_ACTIONS.map((item) => (
            <button
              key={item.rating}
              type="button"
              data-testid={`btn-rate-${item.rating.toLowerCase()}`}
              onClick={() => onRate(item.rating)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition cursor-pointer ${item.cls}`}
            >
              <span>{item.label}</span>
              <kbd className="rounded bg-white/80 px-1.5 font-mono text-[10px] opacity-80">
                {item.shortcut}
              </kbd>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SummaryStepView({
  context,
  onRestartFull,
  onStartWeak,
  onExportWeakFlashcards,
  onFocusNode,
}: {
  context: GuidedStudyContext;
  onRestartFull: () => void;
  onStartWeak: () => void;
  onExportWeakFlashcards: () => void;
  onFocusNode: (nodeId: string) => void;
}) {
  const { stats, weakNodes, creatingDeck, createdDeck, deckError } = context;
  const total = Math.max(1, stats.total);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        <p className="text-xs font-extrabold text-slate-900">Bản đồ nhiệt kết quả</p>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
            {stats.rememberedCount}/{stats.total} Nhớ
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
            {stats.fuzzyCount} Mơ hồ
          </span>
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
            {stats.forgotCount} Quên
          </span>
        </div>

        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div style={{ width: `${(stats.rememberedCount / total) * 100}%` }} className="bg-emerald-500" />
          <div style={{ width: `${(stats.fuzzyCount / total) * 100}%` }} className="bg-amber-400" />
          <div style={{ width: `${(stats.forgotCount / total) * 100}%` }} className="bg-rose-500" />
        </div>
      </div>

      {weakNodes.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Nút cần củng cố ({weakNodes.length})
          </p>
          <ul className="max-h-40 space-y-1 overflow-y-auto pr-1">
            {weakNodes.map(({ node, rating }) => {
              const isForgot = rating === MindmapRecallRating.FORGOT;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    onClick={() => onFocusNode(node.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="truncate font-semibold text-slate-800">{node.title}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isForgot ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isForgot ? 'Quên' : 'Mơ hồ'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        {stats.weakCount > 0 && (
          <button
            type="button"
            onClick={onStartWeak}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1F24] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#5E161A] cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Ôn lại các nút yếu ({stats.weakCount})</span>
          </button>
        )}

        {stats.weakCount > 0 && !createdDeck && (
          <button
            type="button"
            disabled={creatingDeck}
            onClick={onExportWeakFlashcards}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
          >
            {creatingDeck ? <Loader2 size={13} className="animate-spin" /> : <Layers size={13} />}
            <span>Thêm nút yếu vào Flashcard ({stats.weakCount})</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRestartFull}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw size={13} />
          <span>Ôn lại cả sơ đồ</span>
        </button>
      </div>

      {createdDeck && (
        <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
            <span className="truncate">Đã lưu bộ thẻ &ldquo;{createdDeck.title}&rdquo;</span>
          </div>
          <Link
            href={LEARNING_ROUTES.FLASHCARDS}
            className="inline-flex items-center gap-1 font-bold underline"
          >
            Mở Flashcard để ôn dài hạn <ExternalLink size={11} />
          </Link>
        </div>
      )}

      {deckError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {deckError}
        </p>
      )}
    </div>
  );
}

/**
 * Panel Ôn tập 7 bước đặt ở cột bên phải (thay thế Sidebar biên tập lúc đang ôn).
 * Không bao giờ đè lên sơ đồ hoặc các nút nổi trên Canvas.
 */
export function MindmapGuidedStudySidebar({
  context,
  onReveal,
  onRate,
  onRestartFull,
  onStartWeak,
  onExportWeakFlashcards,
  onFocusNode,
  onExit,
}: {
  context: GuidedStudyContext;
  onReveal: () => void;
  onRate: (rating: MindmapRecallRating) => void;
  onRestartFull: () => void;
  onStartWeak: () => void;
  onExportWeakFlashcards: () => void;
  onFocusNode: (nodeId: string) => void;
  onExit: () => void;
}) {
  const { phase, currentNode, currentBreadcrumb, currentEdgeHint } = context;
  if (phase === MindmapStudyPhase.IDLE) return null;

  return (
    <aside
      data-testid="mindmap-guided-study-sidebar"
      className="absolute inset-x-0 bottom-0 z-40 flex max-h-[52dvh] w-full shrink-0 flex-col rounded-t-2xl border-t border-[#E6D5B8] bg-white shadow-[0_-10px_30px_rgba(15,23,42,0.12)] lg:static lg:z-20 lg:h-full lg:max-h-none lg:w-[320px] lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-[-6px_0_24px_rgba(15,23,42,0.05)]"
    >
      <div className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-slate-200 lg:hidden" aria-hidden="true" />
      <StudySidebarHeader context={context} onExit={onExit} />

      <div className="flex-1 overflow-y-auto px-3.5 py-3 lg:px-4 lg:py-4">
        {phase === MindmapStudyPhase.THINKING && (
          <ThinkingStepView
            breadcrumb={currentBreadcrumb}
            edgeHint={currentEdgeHint}
            onReveal={onReveal}
          />
        )}

        {phase === MindmapStudyPhase.REVEALED && (
          <RevealedStepView
            breadcrumb={currentBreadcrumb}
            node={currentNode}
            onRate={onRate}
          />
        )}

        {phase === MindmapStudyPhase.SUMMARY && (
          <SummaryStepView
            context={context}
            onRestartFull={onRestartFull}
            onStartWeak={onStartWeak}
            onExportWeakFlashcards={onExportWeakFlashcards}
            onFocusNode={onFocusNode}
          />
        )}
      </div>

      <div className="hidden border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[10.5px] font-medium text-slate-500 lg:block">
        Phím tắt: <kbd className="font-mono font-bold">Space</kbd> lộ đáp án ·{' '}
        <kbd className="font-mono font-bold">1/2/3</kbd> chấm ·{' '}
        <kbd className="font-mono font-bold">Esc</kbd> thoát
      </div>
    </aside>
  );
}
