'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Handle, Position } from '@xyflow/react';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  ExternalLink,
  GitBranchPlus,
  Globe,
  Milestone,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { getSafeExternalHref } from '@/utils/common';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  ConceptCanvasEngine,
  SPATIAL_LAYOUT,
  type SpatialCanvasNode,
  type SpatialMatchedArticle,
  type SpatialNodeVersion,
} from '../services/concept-canvas.service';
import { resolveSemTone, type SemToneStyle } from '../utils/concept-sem.strategy';

export const SPATIAL_DRAG_HANDLE_CLASS = 'spatial-drag-handle';
const COMPACT_TEXT_CHAR_THRESHOLD = 460;
const AUTO_COLLAPSE_HISGO_COUNT = 2;

enum TokenKind {
  TEXT = 'TEXT',
  BOLD = 'BOLD',
  CONCEPT = 'CONCEPT',
}

interface RichToken {
  kind: TokenKind;
  label: string;
  query?: string;
  trailingPunct?: string;
}

const ENGINE_LABELS: Record<ConceptCanvasEngine, string> = {
  [ConceptCanvasEngine.VERTEX_RAG]: 'HISGO RAG',
  [ConceptCanvasEngine.GOOGLE_GROUNDED]: 'GOOGLE SEARCH',
  [ConceptCanvasEngine.GEMINI_AI]: 'AI SỬ HỌC',
  [ConceptCanvasEngine.HISGO_DB_FALLBACK]: 'TƯ LIỆU HISGO',
  [ConceptCanvasEngine.OUT_OF_CORPUS]: 'NGOÀI KHO HISGO',
};

function findClosingParen(text: string, openParenIdx: number): number {
  let depth = 0;
  for (let i = openParenIdx; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function tryReadConceptToken(
  text: string,
  pos: number,
): { token: RichToken; nextPos: number } | null {
  const hasBoldWrap = text.startsWith('**[', pos);
  if (!hasBoldWrap && text[pos] !== '[') return null;

  const labelStart = hasBoldWrap ? pos + 3 : pos + 1;
  const closeBracket = text.indexOf(']', labelStart);
  if (closeBracket <= labelStart || text[closeBracket + 1] !== '(') return null;

  const closeParen = findClosingParen(text, closeBracket + 1);
  if (closeParen < 0) return null;

  const label = text.slice(labelStart, closeBracket).trim();
  const query = text.slice(closeBracket + 2, closeParen).trim() || label;
  const hasTrailingBold = hasBoldWrap && text.startsWith('**', closeParen + 1);
  const nextPos = hasTrailingBold ? closeParen + 3 : closeParen + 1;

  return { token: { kind: TokenKind.CONCEPT, label, query }, nextPos };
}

function tryReadBoldToken(
  text: string,
  pos: number,
): { token: RichToken; nextPos: number } | null {
  if (!text.startsWith('**', pos)) return null;
  const closeBold = text.indexOf('**', pos + 2);
  if (closeBold <= pos + 2) return null;
  return {
    token: { kind: TokenKind.BOLD, label: text.slice(pos + 2, closeBold) },
    nextPos: closeBold + 2,
  };
}

const TRAILING_PUNCT_RE = /^([,.;:!?）”"')\]}]+)([\s\S]*)$/;

function cleanStreamingTail(raw: string, isStreaming: boolean): string {
  if (!isStreaming) return raw;
  return raw
    .replace(/(?:\*\*)?\[([^\]]+)\]\([^)]*$/, '**$1**')
    .replace(/(?:\*\*)?\[([^\]]*)$/, '$1')
    .replace(/\*\*([^*]+)$/, '$1')
    .replace(/\*+$/, '');
}

function attachPunctuationToConcepts(tokens: RichToken[]): RichToken[] {
  const merged: RichToken[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const cur = tokens[i];
    const next = tokens[i + 1];
    if (cur.kind === TokenKind.CONCEPT && next?.kind === TokenKind.TEXT) {
      const m = TRAILING_PUNCT_RE.exec(next.label);
      if (m) {
        merged.push({ ...cur, trailingPunct: m[1] });
        if (m[2]) {
          tokens[i + 1] = { kind: TokenKind.TEXT, label: m[2] };
        } else {
          i += 1;
        }
        continue;
      }
    }
    merged.push(cur);
  }
  return merged;
}

function tokenizeParagraph(paragraph: string): RichToken[] {
  const tokens: RichToken[] = [];
  let plainStart = 0;
  let cursor = 0;

  while (cursor < paragraph.length) {
    const match =
      tryReadConceptToken(paragraph, cursor) ??
      tryReadBoldToken(paragraph, cursor);

    if (match) {
      if (cursor > plainStart) {
        tokens.push({
          kind: TokenKind.TEXT,
          label: paragraph.slice(plainStart, cursor),
        });
      }
      tokens.push(match.token);
      cursor = match.nextPos;
      plainStart = cursor;
    } else {
      cursor += 1;
    }
  }

  if (plainStart < paragraph.length) {
    tokens.push({ kind: TokenKind.TEXT, label: paragraph.slice(plainStart) });
  }
  return attachPunctuationToConcepts(tokens);
}

function useTypewriterChars(fullText: string, animate: boolean): string {
  const [charCount, setCharCount] = useState<number>(() =>
    animate ? 0 : fullText.length,
  );

  useEffect(() => {
    if (!animate) return undefined;
    const step = Math.max(5, Math.ceil(fullText.length / 40));
    const timer = window.setInterval(() => {
      setCharCount((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(timer);
          return fullText.length;
        }
        return Math.min(fullText.length, prev + step);
      });
    }, 20);
    return () => window.clearInterval(timer);
  }, [animate, fullText]);

  return animate ? fullText.slice(0, charCount) : fullText;
}

interface ActiveConceptAction {
  readonly key: string;
  readonly label: string;
  readonly query: string;
}

function ConceptParagraphs({
  text,
  animate,
  onBranchConcept,
  onReadConceptInDrawer,
}: {
  text: string;
  animate: boolean;
  onBranchConcept: (concept: string) => void;
  onReadConceptInDrawer: (concept: string) => void;
}) {
  const rawVisibleText = useTypewriterChars(text, animate);
  const isStreaming = animate && rawVisibleText.length < text.length;
  const visibleText = useMemo(
    () => cleanStreamingTail(rawVisibleText, isStreaming),
    [isStreaming, rawVisibleText],
  );
  const [activeConcept, setActiveConcept] = useState<ActiveConceptAction | null>(null);
  const [textExpanded, setTextExpanded] = useState<boolean>(false);

  const paragraphs = useMemo(
    () =>
      visibleText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [visibleText],
  );

  const isLongText = text.length > COMPACT_TEXT_CHAR_THRESHOLD;
  const useScrollBox = isLongText && !textExpanded;

  return (
    <div onClick={() => setActiveConcept(null)} className="space-y-2">
      <div
        className={`space-y-3 text-[14.5px] leading-[1.72] text-[#1E1610] ${
          useScrollBox ? 'nowheel nodrag max-h-[240px] overflow-y-auto pr-1.5' : ''
        }`}
      >
        {paragraphs.map((para, pIdx) => (
          <p key={`p-${pIdx}`}>
            {tokenizeParagraph(para).map((tok, tIdx) => {
              const tokenKey = `${pIdx}-${tIdx}`;
              if (tok.kind === TokenKind.CONCEPT) {
                const conceptQuery = tok.query ?? tok.label;
                const isSelected = activeConcept?.key === tokenKey;
                return (
                  <span key={tokenKey} className="inline">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveConcept(
                          isSelected
                            ? null
                            : { key: tokenKey, label: tok.label, query: conceptQuery },
                        );
                      }}
                      className={`inline cursor-pointer rounded-xs px-0.5 font-bold text-[#1A120B] underline decoration-[#1A120B] decoration-2 underline-offset-4 transition-colors hover:bg-[#FDE68A] ${
                        isSelected ? 'bg-[#FDE68A]' : ''
                      }`}
                    >
                      {tok.label}
                    </button>
                    {tok.trailingPunct ?? null}
                  </span>
                );
              }
              if (tok.kind === TokenKind.BOLD) {
                return (
                  <strong key={tokenKey} className="font-bold text-[#1A120B]">
                    {tok.label}
                  </strong>
                );
              }
              return <React.Fragment key={tokenKey}>{tok.label}</React.Fragment>;
            })}
          </p>
        ))}
      </div>

      {activeConcept && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-wrap items-center justify-between gap-1.5 rounded-md border-2 border-[#1A120B] bg-[#FFFDF8] px-2 py-1.5 shadow-[3px_3px_0px_#1A120B]"
        >
          <span className="max-w-[140px] truncate font-mono text-[10.5px] font-bold text-[#5C4430]">
            {activeConcept.label}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const q = activeConcept.query;
                setActiveConcept(null);
                onBranchConcept(q);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-[#1A120B] transition hover:bg-[#FDE68A]"
            >
              <GitBranchPlus size={12} /> Mở Node mới
            </button>
            <span className="h-3.5 w-px bg-[#D6C5A9]" />
            <button
              type="button"
              onClick={() => {
                const q = activeConcept.query;
                setActiveConcept(null);
                onReadConceptInDrawer(q);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-[#7A1F24] transition hover:bg-[#F5E6D3]"
            >
              <BookOpen size={12} /> Đọc góc bên
            </button>
          </div>
        </div>
      )}

      {isLongText && !isStreaming && (
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            data-testid="spatial-text-expand-toggle"
            onClick={(e) => {
              e.stopPropagation();
              setTextExpanded((v) => !v);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D5C4A6] bg-[#FAF3E0]/80 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#5C4430] transition hover:border-[#1A120B] hover:bg-[#FEF3C7] hover:text-[#1A120B]"
          >
            {textExpanded ? (
              <>
                <ChevronUp size={12} /> Thu gọn khung đọc
              </>
            ) : (
              <>
                <ChevronDown size={12} /> Mở rộng toàn văn
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

function SemEntityBadge({
  entityLabel,
  semTone,
}: {
  entityLabel: string;
  semTone: SemToneStyle;
}) {
  return (
    <span
      data-testid="spatial-sem-entity-badge"
      style={{
        backgroundColor: semTone.badgeBg,
        borderColor: semTone.badgeBorder,
        color: semTone.badgeText,
      }}
      className="inline-flex max-w-[160px] shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide uppercase"
    >
      <Tag size={10} className="shrink-0" />
      <span className="truncate">{entityLabel}</span>
    </span>
  );
}

function NodeMediaHeader({
  prompt,
  version,
  collapsed,
}: {
  prompt: string;
  version: SpatialNodeVersion | undefined;
  collapsed: boolean;
}) {
  const resolvedImg = collapsed ? null : resolveBackendAssetUrl(version?.imageUrl);
  const engineBadge = version ? ENGINE_LABELS[version.engine] : 'ĐANG TRA CỨU';

  if (resolvedImg) {
    return (
      <div
        className={`${SPATIAL_DRAG_HANDLE_CLASS} relative h-44 w-full cursor-grab touch-none overflow-hidden border-b-2 border-[#1A120B] bg-[#24160E] select-none active:cursor-grabbing`}
      >
        <RemoteImage
          src={resolvedImg}
          alt={prompt}
          className="pointer-events-none h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2 font-mono text-[11px] text-white">
          <span className="truncate font-semibold text-[#FDE68A]">
            {version?.periodLabel}
          </span>
          <span className="shrink-0 rounded border border-white/50 bg-black/75 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase">
            {engineBadge}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${SPATIAL_DRAG_HANDLE_CLASS} flex cursor-grab touch-none items-center justify-between gap-2 border-b-2 border-[#1A120B] bg-[#1A120B] px-3.5 py-2 font-mono text-[11px] text-[#FAF5E6] select-none active:cursor-grabbing`}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-[#FDE68A]">
        <Compass size={13} className="shrink-0" />
        <span className="truncate">{version?.periodLabel || 'Lịch sử'}</span>
      </span>
      <span className="shrink-0 rounded border border-[#FDE68A]/50 bg-[#7A1F24] px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase">
        {engineBadge}
      </span>
    </div>
  );
}

function MatchedSourcesFooter({
  version,
  onOpenArticleInDrawer,
  onSearchTimelineInDrawer,
}: {
  version: SpatialNodeVersion;
  onOpenArticleInDrawer: (art: SpatialMatchedArticle) => void;
  onSearchTimelineInDrawer: (title: string) => void;
}) {
  const hisgoCount =
    version.matchedArticles.length +
    version.matchedTimelineNodes.length +
    (version.ragCitations?.length ?? 0);
  const webCount = version.webSources.length;
  const queryCount = version.webSearchQueries?.length ?? 0;
  const hasHisgo = hisgoCount > 0;
  const hasWeb = webCount > 0 || queryCount > 0;

  const shouldStartExpanded = !hasWeb && hisgoCount <= AUTO_COLLAPSE_HISGO_COUNT;
  const [expanded, setExpanded] = useState<boolean>(shouldStartExpanded);

  if (!hasHisgo && !hasWeb) return null;

  return (
    <div className="mt-3.5 space-y-2.5 border-t-2 border-dashed border-[#D5C4A6] pt-3">
      <button
        type="button"
        data-testid="spatial-sources-toggle"
        aria-expanded={expanded}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((v) => !v);
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#D5C4A6] bg-[#FAF3E0]/75 px-2.5 py-1.5 text-left transition hover:border-[#1A120B] hover:bg-[#FEF3C7]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {hasHisgo && (
            <span className="inline-flex items-center gap-1 rounded bg-[#FFFDF8] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#7A1F24] ring-1 ring-[#D5C4A6]">
              <BookOpen size={11} className="shrink-0" />
              {hisgoCount} tư liệu HISGO
            </span>
          )}
          {hasWeb && (
            <span className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-sky-900 ring-1 ring-sky-200">
              <Globe size={11} className="shrink-0 text-blue-700" />
              {webCount > 0 ? `${webCount} nguồn Google` : `${queryCount} truy vấn Google`}
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-bold text-[#5C4430]">
          {expanded ? (
            <>
              Ẩn nguồn <ChevronUp size={13} />
            </>
          ) : (
            <>
              Xem nguồn <ChevronDown size={13} />
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="nowheel nodrag max-h-[220px] space-y-3 overflow-y-auto pr-1">
          {hasHisgo && (
            <div className="space-y-1.5">
              <span className="block font-mono text-[10.5px] font-bold tracking-wider text-[#6E5337] uppercase">
                Bài viết &amp; Tư liệu kho HISGO
              </span>
              <div className="flex flex-wrap gap-1.5">
                {version.matchedArticles.map((art) => (
                  <div
                    key={art.id}
                    className="inline-flex max-w-full items-center overflow-hidden rounded border border-[#1A120B] bg-[#FAF3E0] shadow-[2px_2px_0px_#1A120B]"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenArticleInDrawer(art);
                      }}
                      title="Đọc nhanh trong ngăn bên cạnh"
                      className="inline-flex max-w-[290px] cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-[#1A120B] transition hover:bg-[#FDE68A]"
                    >
                      <BookOpen size={12} className="shrink-0 text-[#7A1F24]" />
                      <span className="truncate">{art.title}</span>
                    </button>
                    <Link
                      href={PUBLIC_ROUTES.ARTICLE(art.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={`Mở bài viết: ${art.title}`}
                      aria-label={`Mở trang bài viết ${art.title}`}
                      className="inline-flex items-center border-l border-[#1A120B]/30 px-2 py-1 text-[#7A1F24] transition hover:bg-[#FDE68A]"
                    >
                      <ExternalLink size={11} />
                    </Link>
                  </div>
                ))}

                {version.matchedTimelineNodes.map((tl) => (
                  <button
                    key={tl.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSearchTimelineInDrawer(tl.title);
                    }}
                    className="inline-flex max-w-full cursor-pointer items-center gap-1 rounded border border-[#8a6828] bg-[#FFFDF8] px-2 py-1 text-xs font-semibold text-[#4A3520] transition hover:bg-[#FAF3E0]"
                  >
                    <Milestone size={12} className="shrink-0 text-[#8a6828]" />
                    <span className="truncate">{tl.title}</span>
                  </button>
                ))}

                {(version.ragCitations ?? []).map((cit, idx) => {
                  const safeHref = getSafeExternalHref(cit.href);
                  return safeHref ? (
                    <a
                      key={`rag-cit-${idx}`}
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex max-w-full items-center gap-1 rounded border border-sky-700/40 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-900 transition hover:bg-sky-100"
                    >
                      <Globe size={11} className="shrink-0 text-sky-700" />
                      <span className="truncate">{cit.title}</span>
                      <ExternalLink size={10} className="shrink-0 opacity-75" />
                    </a>
                  ) : (
                    <span
                      key={`rag-cit-${idx}`}
                      title={cit.subtitle || cit.title}
                      className="inline-flex max-w-full items-center gap-1 rounded border border-amber-700/35 bg-amber-50 px-2 py-1 text-xs font-semibold text-stone-800"
                    >
                      <BookMarked size={11} className="shrink-0 text-amber-800" />
                      <span className="truncate">{cit.title}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {hasWeb && (
            <div className="space-y-1.5">
              <span className="block font-mono text-[10.5px] font-bold tracking-wider text-sky-900 uppercase">
                Tài liệu &amp; Bài viết từ Google Search
              </span>

              {(version.webSearchQueries?.length ?? 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {(version.webSearchQueries ?? []).slice(0, 3).map((q, qIdx) => (
                    <span
                      key={`wq-${qIdx}`}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[10.5px] font-medium text-stone-600"
                    >
                      <Search size={10} className="shrink-0 text-stone-500" />
                      <span className="max-w-[260px] truncate">{q}</span>
                    </span>
                  ))}
                </div>
              )}

              {version.webSources.length > 0 && (
                <div className="space-y-1.5">
                  {version.webSources.map((src, idx) => {
                    const safeUri = getSafeExternalHref(src.uri);
                    if (!safeUri) return null;
                    return (
                      <a
                        key={`${src.uri}-${idx}`}
                        href={safeUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex flex-col gap-0.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left transition hover:border-blue-600 hover:bg-sky-50/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Globe size={12} className="shrink-0 text-blue-700" />
                            <span className="truncate text-xs font-bold text-slate-900">
                              {src.title}
                            </span>
                            {src.domain && src.domain !== src.title && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {src.domain}
                              </span>
                            )}
                          </div>
                          <ExternalLink size={11} className="shrink-0 text-blue-700" />
                        </div>
                        {src.snippet && (
                          <p className="line-clamp-2 pl-4 text-[11px] leading-snug text-slate-600">
                            {src.snippet}
                          </p>
                        )}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface SpatialNodeCardProps {
  index: number;
  node: SpatialCanvasNode;
  canDelete: boolean;
  showSemLayer: boolean;
  onToggleCollapse: (nodeId: string) => void;
  onBranchPrompt: (parentId: string, prompt: string, slotIndex: number) => void;
  onRegenerate: (nodeId: string) => void;
  onSwitchVersion: (nodeId: string, nextIndex: number) => void;
  onDeleteSubtree: (nodeId: string) => void;
  onOpenArticleInDrawer: (nodeId: string, art: SpatialMatchedArticle) => void;
  onSearchConceptInDrawer: (nodeId: string, conceptQuery: string) => void;
}

export function SpatialNodeCard({
  index,
  node,
  canDelete,
  showSemLayer,
  onToggleCollapse,
  onBranchPrompt,
  onRegenerate,
  onSwitchVersion,
  onDeleteSubtree,
  onOpenArticleInDrawer,
  onSearchConceptInDrawer,
}: SpatialNodeCardProps) {
  const activeVersion = node.versions[node.versionIndex];
  const totalVersions = node.versions.length;
  const charCount = activeVersion?.text.length ?? 0;
  const collapsed = Boolean(node.collapsed);
  const entityLabel = showSemLayer ? activeVersion?.entityLabel?.trim() || null : null;
  const semTone = showSemLayer ? resolveSemTone(entityLabel) : null;
  const matchedCount = activeVersion?.matchedArticles.length ?? 0;

  return (
    <div
      data-spatial-node="true"
      data-testid={`spatial-node-${node.id}`}
      style={{
        width: `${SPATIAL_LAYOUT.CARD_WIDTH}px`,
      }}
      className="relative flex flex-col gap-2 select-text"
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-2 !border-[#1A120B] !bg-[#D4AE67]"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-2 !border-[#1A120B] !bg-[#7A1F24]"
      />

      <div
        className={`${SPATIAL_DRAG_HANDLE_CLASS} flex w-fit cursor-grab touch-none items-center gap-2.5 rounded-full border-2 border-[#1A120B] bg-[#FFFDF8] px-3 py-1 font-mono text-[11px] text-[#1A120B] shadow-[2px_2px_0px_#1A120B] select-none active:cursor-grabbing`}
      >
        <span className="font-bold">
          NODE {index + 1}.{node.versionIndex}
        </span>
        <span className="h-3 w-px bg-[#CBB692]" />
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Phiên bản trước"
            disabled={node.versionIndex <= 0 || node.loading}
            onClick={() => onSwitchVersion(node.id, node.versionIndex - 1)}
            className="cursor-pointer rounded p-0.5 hover:bg-[#F2E6CC] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft size={13} />
          </button>
          <span className="min-w-[28px] text-center font-bold">
            {totalVersions > 0 ? `${node.versionIndex + 1}/${totalVersions}` : '1/1'}
          </span>
          <button
            type="button"
            aria-label="Phiên bản tiếp"
            disabled={node.versionIndex >= totalVersions - 1 || node.loading}
            onClick={() => onSwitchVersion(node.id, node.versionIndex + 1)}
            className="cursor-pointer rounded p-0.5 hover:bg-[#F2E6CC] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronRight size={13} />
          </button>
        </div>
        <span className="h-3 w-px bg-[#CBB692]" />
        <span className="text-[10px] text-[#5C4430]">
          {node.loading ? '---' : `${charCount} KT`}
        </span>
        <span className="h-3 w-px bg-[#CBB692]" />
        <button
          type="button"
          data-testid={`spatial-collapse-${node.id}`}
          title={collapsed ? 'Mở rộng nội dung thẻ' : 'Thu gọn thẻ'}
          aria-label={collapsed ? 'Mở rộng nội dung thẻ' : 'Thu gọn thẻ'}
          aria-expanded={!collapsed}
          onClick={() => onToggleCollapse(node.id)}
          className="cursor-pointer p-0.5 hover:text-[#7A1F24]"
        >
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
        <button
          type="button"
          title="Phân tích lại góc nhìn khác"
          aria-label="Tạo lại nội dung khái niệm"
          disabled={node.loading}
          onClick={() => onRegenerate(node.id)}
          className="cursor-pointer p-0.5 hover:text-[#7A1F24] disabled:opacity-40"
        >
          <RefreshCw size={13} className={node.loading ? 'animate-spin' : ''} />
        </button>
        {canDelete && (
          <button
            type="button"
            title="Xóa nhánh này"
            aria-label="Xóa nhánh khái niệm"
            disabled={node.loading}
            onClick={() => onDeleteSubtree(node.id)}
            className="cursor-pointer p-0.5 hover:text-red-700 disabled:opacity-40"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="relative">
        {totalVersions > 1 && (
          <>
            <div className="pointer-events-none absolute top-1.5 -right-1.5 -z-10 h-full w-full rounded-lg border-2 border-[#1A120B] bg-[#FAF3E0] shadow-[2px_2px_0px_#1A120B]" />
            <div className="pointer-events-none absolute top-3 -right-3 -z-20 h-full w-full rounded-lg border-2 border-[#1A120B] bg-[#F2E6CC] shadow-[2px_2px_0px_#1A120B]" />
          </>
        )}

        <article
          style={
            semTone
              ? { borderLeftWidth: 5, borderLeftColor: semTone.accent }
              : undefined
          }
          className="overflow-visible rounded-lg border-2 border-[#1A120B] bg-[#FFFDF8] shadow-[5px_5px_0px_#1A120B]"
        >
          <NodeMediaHeader
            prompt={node.prompt}
            version={activeVersion}
            collapsed={collapsed}
          />

          <div className={collapsed ? 'px-4 py-3' : 'p-4'}>
            {entityLabel && semTone && (
              <div className="mb-2">
                <SemEntityBadge entityLabel={entityLabel} semTone={semTone} />
              </div>
            )}

            <h3
              className={`${SPATIAL_DRAG_HANDLE_CLASS} ${collapsed ? 'mb-1.5' : 'mb-3'} cursor-grab touch-none font-serif text-lg leading-snug font-bold text-[#1A120B] select-none active:cursor-grabbing`}
            >
              {node.prompt}
            </h3>

            {collapsed && !node.loading && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C4632]">
                <span className="truncate font-mono text-[11px]">
                  {matchedCount > 0
                    ? `${matchedCount} tư liệu HISGO khớp`
                    : `${charCount} ký tự phân tích`}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleCollapse(node.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#1A120B] bg-[#FAF3E0] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1A120B] transition hover:bg-[#FEF3C7]"
                >
                  <ChevronDown size={12} /> Mở rộng
                </button>
              </div>
            )}

            {!collapsed && node.loading && (
              <div className="space-y-3 py-5" role="status" aria-live="polite">
                <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-[#7A1F24] uppercase">
                  <Sparkles size={14} className="animate-spin" />
                  <span>Đang kết nối mạch sử liệu...</span>
                </div>
                <div className="h-3 w-11/12 animate-pulse rounded bg-[#E6D8BE]" />
                <div className="h-3 w-full animate-pulse rounded bg-[#E6D8BE]" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-[#E6D8BE]" />
              </div>
            )}

            {!collapsed && !node.loading && node.error && (
              <div className="rounded border-2 border-[#7A1F24] bg-[#FDF1F2] p-3 text-xs text-[#7A1F24]">
                <p className="font-semibold">{node.error}</p>
                <button
                  type="button"
                  onClick={() => onRegenerate(node.id)}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded border border-[#1A120B] bg-[#7A1F24] px-2.5 py-1 font-bold text-[#FAF5E6] shadow-[2px_2px_0px_#1A120B]"
                >
                  <RefreshCw size={12} /> Thử lại
                </button>
              </div>
            )}

            {!collapsed && !node.loading && activeVersion && (
              <>
                <ConceptParagraphs
                  key={`${node.id}-v-${node.versionIndex}`}
                  text={activeVersion.text}
                  animate={activeVersion.animateText}
                  onBranchConcept={(concept) => onBranchPrompt(node.id, concept, 1)}
                  onReadConceptInDrawer={(concept) =>
                    onSearchConceptInDrawer(node.id, concept)
                  }
                />
                <MatchedSourcesFooter
                  key={`${node.id}-src-${node.versionIndex}`}
                  version={activeVersion}
                  onOpenArticleInDrawer={(art) => onOpenArticleInDrawer(node.id, art)}
                  onSearchTimelineInDrawer={(title) =>
                    onSearchConceptInDrawer(node.id, title)
                  }
                />

                {activeVersion.prompts.length > 0 && (
                  <div className="mt-4 space-y-2 border-t-2 border-dashed border-[#D5C4A6] pt-3">
                    <span className="block font-mono text-[10.5px] font-bold tracking-wider text-[#6E5337] uppercase">
                      Hướng đào sâu tiếp
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {activeVersion.prompts.map((followUp, idx) => (
                        <button
                          key={`${node.id}-p-${idx}`}
                          type="button"
                          data-testid={`spatial-followup-${node.id}-${idx}`}
                          onClick={() => onBranchPrompt(node.id, followUp, idx)}
                          className="group flex w-full cursor-pointer items-start gap-2 rounded-lg border border-[#1A120B] bg-[#FAF3E0] px-2.5 py-2 text-left text-xs font-bold text-[#1A120B] shadow-[2px_2px_0px_#1A120B] transition hover:-translate-y-0.5 hover:bg-[#FEF3C7]"
                        >
                          <Sparkles
                            size={12}
                            className="mt-0.5 shrink-0 text-[#7A1F24] transition group-hover:scale-110"
                          />
                          <span className="leading-snug">{followUp}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
