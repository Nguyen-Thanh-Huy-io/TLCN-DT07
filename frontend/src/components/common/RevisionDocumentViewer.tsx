'use client';

import React, { useMemo } from 'react';
import type { PublicRevisionDocumentSnapshot } from '@/services/public/public-content.service';
import type {
  RevisionChange,
  RevisionLabels,
} from '@/services/entities/content-revision.service';
import { RevisionDiff } from '@/features/revisions/RevisionDiff';

enum WordDiffOp {
  SAME = 'SAME',
  ADD = 'ADD',
  DEL = 'DEL',
}

enum SectionDiffState {
  SAME = 'SAME',
  ADDED = 'ADDED',
  REMOVED = 'REMOVED',
  MODIFIED = 'MODIFIED',
}

interface WordDiffPart {
  op: WordDiffOp;
  text: string;
}

interface ReadableSection {
  key: string;
  heading: string | null;
  paragraphs: string[];
}

interface AlignedSection {
  key: string;
  state: SectionDiffState;
  before: ReadableSection | null;
  after: ReadableSection | null;
}

const MAX_LCS_MATRIX_CELLS = 400_000;
const EXTRA_METADATA_KEYS = new Set([
  'categoryId',
  'topicId',
  'tagIds',
  'coverImageUrl',
  'coverCaption',
  'thumbnailUrl',
  'difficulty',
  'startYear',
  'endYear',
  'dateText',
  'displayOrder',
]);

function stripHtmlToParagraphs(raw: string): string[] {
  const normalized = raw
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6]|blockquote|tr)\s*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return normalized
    .split(/\n{2,}/)
    .map((part) => part.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);
}

const TEXT_FIELD_KEYS = [
  'content',
  'text',
  'body',
  'description',
  'summary',
  'quote',
  'caption',
  'question',
  'answer',
] as const;

const DIRECT_BLOCK_TEXT_KEYS = [
  'content',
  'text',
  'body',
  'description',
  'summary',
  'quote',
  'caption',
] as const;

const CONTAINER_KEYS = [
  'items',
  'rows',
  'columns',
  'blocks',
  'children',
  'data',
] as const;

function collectObjectText(
  rec: Record<string, unknown>,
  output: string[],
): void {
  for (const key of TEXT_FIELD_KEYS) {
    const val = rec[key];
    if (typeof val === 'string' && val) {
      output.push(...stripHtmlToParagraphs(val));
    }
  }
  for (const key of CONTAINER_KEYS) {
    if (rec[key] !== undefined) {
      collectNestedText(rec[key], output);
    }
  }
}

function collectNestedText(value: unknown, output: string[]): void {
  if (!value) return;
  if (typeof value === 'string') {
    output.push(...stripHtmlToParagraphs(value));
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectNestedText(item, output));
    return;
  }
  if (typeof value === 'object') {
    collectObjectText(value as Record<string, unknown>, output);
  }
}

function extractBlockHeading(
  block: Record<string, unknown>,
  data: Record<string, unknown>,
): string | null {
  const candidates = [
    block.heading,
    block.title,
    block.name,
    data.heading,
    data.title,
  ];
  const rawHeading = candidates.find(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  );
  if (!rawHeading) return null;
  return stripHtmlToParagraphs(rawHeading).join(' ') || null;
}

function extractBlockParagraphs(
  block: Record<string, unknown>,
  heading: string | null,
): string[] {
  const paragraphs: string[] = [];
  for (const key of DIRECT_BLOCK_TEXT_KEYS) {
    const val = block[key];
    if (typeof val === 'string' && val) {
      paragraphs.push(...stripHtmlToParagraphs(val));
    }
  }
  for (const key of CONTAINER_KEYS) {
    if (block[key] !== undefined) {
      collectNestedText(block[key], paragraphs);
    }
  }
  const filtered = heading
    ? paragraphs.filter((p) => p !== heading)
    : paragraphs;
  return filtered.filter((p, idx, arr) => idx === 0 || p !== arr[idx - 1]);
}

function blockToReadableSection(
  raw: unknown,
  index: number,
): ReadableSection | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const paragraphs = stripHtmlToParagraphs(raw);
    return paragraphs.length > 0
      ? { key: `str-${index}`, heading: null, paragraphs }
      : null;
  }
  if (typeof raw !== 'object') return null;

  const block = raw as Record<string, unknown>;
  const data =
    block.data && typeof block.data === 'object' && !Array.isArray(block.data)
      ? (block.data as Record<string, unknown>)
      : {};
  const heading = extractBlockHeading(block, data);
  const paragraphs = extractBlockParagraphs(block, heading);

  if (!heading && paragraphs.length === 0) return null;
  const stableKey =
    typeof block.id === 'string' && block.id.trim()
      ? block.id.trim()
      : `idx-${index}`;
  return { key: stableKey, heading, paragraphs };
}

function toReadableSections(blocks: unknown[]): ReadableSection[] {
  const sections: ReadableSection[] = [];
  blocks.forEach((raw, index) => {
    const section = blockToReadableSection(raw, index);
    if (section) sections.push(section);
  });
  return sections;
}

function sectionText(section: ReadableSection): string {
  return [section.heading ?? '', ...section.paragraphs].join('\n').trim();
}

function alignSections(
  beforeList: ReadableSection[],
  afterList: ReadableSection[],
): AlignedSection[] {
  const beforeMap = new Map(beforeList.map((sec) => [sec.key, sec]));
  const afterKeys = new Set(afterList.map((sec) => sec.key));
  const aligned: AlignedSection[] = [];

  for (const afterSec of afterList) {
    const beforeSec = beforeMap.get(afterSec.key) ?? null;
    if (!beforeSec) {
      aligned.push({
        key: afterSec.key,
        state: SectionDiffState.ADDED,
        before: null,
        after: afterSec,
      });
    } else if (sectionText(beforeSec) === sectionText(afterSec)) {
      aligned.push({
        key: afterSec.key,
        state: SectionDiffState.SAME,
        before: beforeSec,
        after: afterSec,
      });
    } else {
      aligned.push({
        key: afterSec.key,
        state: SectionDiffState.MODIFIED,
        before: beforeSec,
        after: afterSec,
      });
    }
  }

  // Chèn các khối đã bị xóa ngay sau khối liền trước gần nhất (hoặc cuối bài)
  beforeList.forEach((beforeSec, idx) => {
    if (afterKeys.has(beforeSec.key)) return;
    const prevKey = idx > 0 ? beforeList[idx - 1].key : null;
    const insertIdx = prevKey
      ? aligned.findIndex((item) => item.key === prevKey)
      : -1;
    const removedItem: AlignedSection = {
      key: `removed-${beforeSec.key}`,
      state: SectionDiffState.REMOVED,
      before: beforeSec,
      after: null,
    };
    if (insertIdx >= 0) {
      aligned.splice(insertIdx + 1, 0, removedItem);
    } else {
      aligned.push(removedItem);
    }
  });

  return aligned;
}

function backtrackWordDiff(
  a: string[],
  b: string[],
  dp: Int32Array[],
): WordDiffPart[] {
  const parts: WordDiffPart[] = [];
  const push = (op: WordDiffOp, text: string) => {
    if (!text) return;
    const last = parts[parts.length - 1];
    if (last && last.op === op) last.text += text;
    else parts.push({ op, text });
  };

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(WordDiffOp.SAME, a[i]);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push(WordDiffOp.DEL, a[i]);
      i += 1;
    } else {
      push(WordDiffOp.ADD, b[j]);
      j += 1;
    }
  }
  while (i < a.length) push(WordDiffOp.DEL, a[i++]);
  while (j < b.length) push(WordDiffOp.ADD, b[j++]);
  return parts;
}

function computeWordDiff(before: string, after: string): WordDiffPart[] | null {
  if (before === after) {
    return [{ op: WordDiffOp.SAME, text: after }];
  }
  const a = before.split(/(\s+)/);
  const b = after.split(/(\s+)/);
  if (a.length * b.length > MAX_LCS_MATRIX_CELLS) {
    return null;
  }

  const dp: Int32Array[] = Array.from(
    { length: a.length + 1 },
    () => new Int32Array(b.length + 1),
  );
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] =
        a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  return backtrackWordDiff(a, b, dp);
}

function InlineWordDiff({
  before,
  after,
  showChanges,
}: {
  before: string;
  after: string;
  showChanges: boolean;
}) {
  const parts = useMemo(
    () => (showChanges ? computeWordDiff(before, after) : null),
    [after, before, showChanges],
  );

  if (!showChanges || before === after) {
    return <>{after}</>;
  }

  if (!parts) {
    return (
      <span className="block space-y-2">
        {before && (
          <del className="block rounded-lg border border-rose-500/60 bg-rose-50/75 px-3 py-2 text-rose-900 line-through">
            {before}
          </del>
        )}
        {after && (
          <ins className="block rounded-lg border border-emerald-600/55 bg-emerald-50/75 px-3 py-2 text-[#163427] no-underline">
            {after}
          </ins>
        )}
      </span>
    );
  }

  return (
    <>
      {parts.map((part, idx) => {
        if (part.op === WordDiffOp.SAME) {
          return <React.Fragment key={idx}>{part.text}</React.Fragment>;
        }
        if (part.op === WordDiffOp.DEL) {
          return (
            <del
              key={idx}
              className="mx-0.5 rounded-[3px] border border-rose-500/75 bg-rose-50 px-1 py-0.5 text-rose-800 line-through decoration-rose-600"
            >
              {part.text}
            </del>
          );
        }
        return (
          <ins
            key={idx}
            className="mx-0.5 rounded-[3px] border border-emerald-600/50 bg-emerald-50/90 px-1 py-0.5 text-[#163427] no-underline"
          >
            {part.text}
          </ins>
        );
      })}
    </>
  );
}

export interface RevisionDocumentViewerProps {
  document: PublicRevisionDocumentSnapshot;
  previousDocument: PublicRevisionDocumentSnapshot | null;
  showChanges: boolean;
  changes?: RevisionChange[];
  labels?: RevisionLabels;
}

/**
 * Hiển thị toàn văn một phiên bản theo phong cách Article History của Britannica:
 * đoạn giữ nguyên đọc sạch như bài viết thường, đoạn thêm đóng khung xanh lá,
 * từ/đoạn bị bỏ đóng khung đỏ gạch ngang.
 */
export function RevisionDocumentViewer({
  document: doc,
  previousDocument: prev,
  showChanges,
  changes = [],
  labels = {},
}: RevisionDocumentViewerProps) {
  const diffEnabled = showChanges && Boolean(prev);

  const alignedSections = useMemo(() => {
    const afterList = toReadableSections(doc.blocks);
    if (!diffEnabled || !prev) {
      return afterList.map<AlignedSection>((sec) => ({
        key: sec.key,
        state: SectionDiffState.SAME,
        before: null,
        after: sec,
      }));
    }
    return alignSections(toReadableSections(prev.blocks), afterList);
  }, [diffEnabled, doc.blocks, prev]);

  const sourceRows = useMemo(() => {
    if (!diffEnabled || !prev) {
      return doc.sources.map((text) => ({
        state: SectionDiffState.SAME,
        text,
      }));
    }
    const prevSet = new Set(prev.sources);
    const nextSet = new Set(doc.sources);
    const rows = doc.sources.map((text) => ({
      state: prevSet.has(text) ? SectionDiffState.SAME : SectionDiffState.ADDED,
      text,
    }));
    for (const oldSource of prev.sources) {
      if (!nextSet.has(oldSource)) {
        rows.push({ state: SectionDiffState.REMOVED, text: oldSource });
      }
    }
    return rows;
  }, [diffEnabled, doc.sources, prev]);

  const extraChanges = useMemo(
    () => changes.filter((c) => EXTRA_METADATA_KEYS.has(c.key)),
    [changes],
  );

  return (
    <article className="mx-auto max-w-[74ch] space-y-6 text-[#231914]">
      {/* Tiêu đề */}
      <header className="border-b border-[#EAE0CC] pb-5">
        {doc.dateText && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6239]">
            {doc.dateText}
          </p>
        )}
        <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold leading-snug text-[#1F150E] sm:text-[1.95rem]">
          {diffEnabled && prev ? (
            <InlineWordDiff
              before={prev.title}
              after={doc.title}
              showChanges={diffEnabled}
            />
          ) : (
            doc.title
          )}
        </h1>

        {(doc.summary || (diffEnabled && prev?.summary)) && (
          <p className="mt-3.5 text-[15px] leading-[1.78] text-[#3F3126]">
            {diffEnabled && prev ? (
              <InlineWordDiff
                before={prev.summary ?? ''}
                after={doc.summary ?? ''}
                showChanges={diffEnabled}
              />
            ) : (
              doc.summary
            )}
          </p>
        )}
      </header>

      {/* Nội dung toàn văn */}
      <div className="space-y-5">
        {alignedSections.length === 0 ? (
          <p className="text-sm italic text-[#7A6652]">
            Phiên bản này chưa có đoạn nội dung văn bản.
          </p>
        ) : (
          alignedSections.map((item) => {
            if (item.state === SectionDiffState.REMOVED && item.before) {
              return (
                <section
                  key={item.key}
                  className="rounded-xl border border-rose-500/65 bg-rose-50/75 px-4 py-3.5 text-rose-900 line-through"
                >
                  {item.before.heading && (
                    <h2 className="mb-1.5 font-[family-name:var(--font-heading)] text-lg font-bold">
                      {item.before.heading}
                    </h2>
                  )}
                  <div className="space-y-2.5 text-[15px] leading-[1.75]">
                    {item.before.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </section>
              );
            }

            if (item.state === SectionDiffState.ADDED && item.after) {
              return (
                <section
                  key={item.key}
                  className="rounded-xl border border-emerald-600/60 bg-emerald-50/75 px-4 py-3.5 text-[#173528]"
                >
                  {item.after.heading && (
                    <h2 className="mb-1.5 font-[family-name:var(--font-heading)] text-lg font-bold">
                      {item.after.heading}
                    </h2>
                  )}
                  <div className="space-y-2.5 text-[15px] leading-[1.75]">
                    {item.after.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </section>
              );
            }

            const afterSec = item.after;
            if (!afterSec) return null;
            const beforeSec =
              item.state === SectionDiffState.MODIFIED ? item.before : null;

            const paragraphCount = Math.max(
              beforeSec?.paragraphs.length ?? 0,
              afterSec.paragraphs.length,
            );

            return (
              <section key={item.key} className="space-y-3">
                {afterSec.heading && (
                  <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold leading-snug text-[#211610]">
                    {beforeSec &&
                    (beforeSec.heading ?? '') !== afterSec.heading ? (
                      <InlineWordDiff
                        before={beforeSec.heading ?? ''}
                        after={afterSec.heading}
                        showChanges={diffEnabled}
                      />
                    ) : (
                      afterSec.heading
                    )}
                  </h2>
                )}
                {Array.from({ length: paragraphCount }).map((_, idx) => {
                  const beforeP = beforeSec?.paragraphs[idx] ?? '';
                  const afterP = afterSec.paragraphs[idx] ?? '';
                  if (!beforeSec) {
                    return afterP ? (
                      <p key={idx} className="text-[15.5px] leading-[1.82]">
                        {afterP}
                      </p>
                    ) : null;
                  }
                  if (!beforeP && afterP) {
                    return (
                      <p
                        key={idx}
                        className="rounded-lg border border-emerald-600/55 bg-emerald-50/70 px-3.5 py-2.5 text-[15.5px] leading-[1.8] text-[#173528]"
                      >
                        {afterP}
                      </p>
                    );
                  }
                  if (beforeP && !afterP) {
                    return diffEnabled ? (
                      <p
                        key={idx}
                        className="rounded-lg border border-rose-500/60 bg-rose-50/70 px-3.5 py-2.5 text-[15.5px] leading-[1.8] text-rose-900 line-through"
                      >
                        {beforeP}
                      </p>
                    ) : null;
                  }
                  return (
                    <p key={idx} className="text-[15.5px] leading-[1.82]">
                      <InlineWordDiff
                        before={beforeP}
                        after={afterP}
                        showChanges={diffEnabled}
                      />
                    </p>
                  );
                })}
              </section>
            );
          })
        )}
      </div>

      {/* Nguồn tài liệu tham khảo */}
      {sourceRows.length > 0 && (
        <section className="border-t border-[#EAE0CC] pt-5">
          <h2 className="mb-3 font-[family-name:var(--font-heading)] text-base font-bold text-[#2A1B14]">
            Nguồn tư liệu tham khảo
          </h2>
          <ul className="space-y-2 text-sm leading-relaxed">
            {sourceRows.map((row, idx) => (
              <li
                key={`${idx}-${row.text}`}
                className={
                  row.state === SectionDiffState.ADDED
                    ? 'rounded-lg border border-emerald-600/55 bg-emerald-50/75 px-3 py-1.5 text-[#173528]'
                    : row.state === SectionDiffState.REMOVED
                      ? 'rounded-lg border border-rose-500/60 bg-rose-50/75 px-3 py-1.5 text-rose-900 line-through'
                      : 'pl-4 text-[#4A3828] before:mr-2 before:inline-block before:content-["•"]'
                }
              >
                {row.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Thay đổi thông tin bổ trợ (chuyên mục, tag, ảnh bìa...) nếu có */}
      {diffEnabled && extraChanges.length > 0 && (
        <section className="border-t border-[#EAE0CC] pt-5">
          <h2 className="mb-3 font-[family-name:var(--font-heading)] text-base font-bold text-[#2A1B14]">
            Thay đổi thông tin bổ trợ
          </h2>
          <RevisionDiff changes={extraChanges} labels={labels} />
        </section>
      )}
    </article>
  );
}
