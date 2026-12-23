'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, History, Loader2, X } from 'lucide-react';
import {
  fetchPublicRevisionDiff,
  fetchPublicRevisionHistory,
  PUBLIC_ROUTES,
  PublicRevisionAction,
  PublicRevisionContentKind,
  type PublicRevisionDiffResponse,
  type PublicRevisionHistoryEntry,
  type PublicRevisionHistoryResponse,
} from '@/services/public/public-content.service';
import { formatPublishedDate, getInitials } from '@/utils/common';
import { RevisionDocumentViewer } from './RevisionDocumentViewer';

const ESCAPE_KEY = 'Escape';

enum HistoryModalView {
  LIST = 'LIST',
  DOCUMENT = 'DOCUMENT',
}

export interface ContentRevisionHistoryTriggerProps {
  contentKind: PublicRevisionContentKind;
  slug: string;
  title: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  buttonClassName?: string;
}

function formatHistoryDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildFallbackHistory(
  contentKind: PublicRevisionContentKind,
  slug: string,
  title: string,
  publishedAt?: string | null,
  updatedAt?: string | null,
): PublicRevisionHistoryResponse {
  const fallbackIso = publishedAt || updatedAt || new Date().toISOString();
  return {
    contentType: contentKind,
    slug,
    title,
    liveVersion: 1,
    publishedAt: fallbackIso,
    updatedAt: updatedAt || fallbackIso,
    entries: [
      {
        version: 1,
        action: PublicRevisionAction.INITIAL_PUBLISH,
        date: fallbackIso,
        changedFields: [],
        editor: null,
        isCurrent: true,
      },
    ],
  };
}

function RevisionEntryRow({
  entry,
  onSelectVersion,
}: {
  entry: PublicRevisionHistoryEntry;
  onSelectVersion: (entry: PublicRevisionHistoryEntry) => void;
}) {
  const isInitial = entry.action === PublicRevisionAction.INITIAL_PUBLISH;
  const actionLabel = isInitial ? 'Xuất bản lần đầu' : 'Cập nhật nội dung';
  const editorName = entry.editor?.displayName || entry.editor?.username || null;

  return (
    <li className="relative flex gap-3.5 pb-4 last:pb-0">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ${
          entry.isCurrent
            ? 'bg-[#8C2D19] ring-[#8C2D19]/15'
            : 'bg-[#B99E76] ring-[#F5EEDC]'
        }`}
      />
      <div className="min-w-0 flex-1 rounded-xl border border-[#E7DAC1] bg-[#FAF6EC]/85 px-4 py-3.5 transition hover:border-[#CFAF82]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              entry.isCurrent
                ? 'bg-[#8C2D19] text-[#FFF8EE]'
                : 'border border-[#D8C5A5] bg-[#FFFDF8] text-[#5C4938]'
            }`}
          >
            v{entry.version}
            {entry.isCurrent ? ' · Hiện tại' : ''}
          </span>
          <span className="text-xs font-semibold text-[#2A1B14]">
            {actionLabel}
          </span>
          <span className="ml-auto text-[11px] text-[#7A6552] tabular-nums">
            {formatHistoryDateTime(entry.date)}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#6E5A49]">
          <div className="flex items-center gap-2">
            <span>{isInitial ? 'Biên soạn:' : 'Cập nhật bởi:'}</span>
            {entry.editor?.username && editorName ? (
              <Link
                href={PUBLIC_ROUTES.COMMUNITY_MEMBER(entry.editor.username)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#8C2D19] hover:underline"
              >
                {entry.editor.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={entry.editor.avatarUrl}
                    alt={editorName}
                    className="size-4 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-4 place-items-center rounded-full bg-[#8C2D19] text-[8px] font-bold text-[#FFF8EE]">
                    {getInitials(editorName)}
                  </span>
                )}
                <span>{editorName}</span>
              </Link>
            ) : (
              <span className="font-semibold text-[#4A3828]">
                Ban biên tập HISGO
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectVersion(entry)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D8C5A5] bg-[#FFFDF8] px-3 py-1 text-[11px] font-semibold text-[#7A441F] transition hover:border-[#8C2D19] hover:bg-[#8C2D19] hover:text-[#FFF8EE]"
          >
            <Eye size={12} />
            <span>{isInitial ? 'Xem phiên bản' : 'Xem thay đổi'}</span>
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * Nút "Lịch sử" luôn hiển thị cạnh ngày đăng/cập nhật — mở Modal 2 chế độ:
 * danh sách phiên bản & trình đọc toàn văn kiểu Article History của Britannica
 * kèm công tắc bật/tắt "Hiện thay đổi".
 */
export function ContentRevisionHistoryTrigger({
  contentKind,
  slug,
  title,
  publishedAt,
  updatedAt,
  buttonClassName = 'inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D8C5A5] bg-[#FAF5E9] px-2 py-0.5 text-[11px] font-semibold text-[#6A4A2F] transition hover:border-[#8C2D19] hover:text-[#8C2D19]',
}: ContentRevisionHistoryTriggerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<HistoryModalView>(HistoryModalView.LIST);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<PublicRevisionHistoryResponse | null>(
    null,
  );
  const [usedFallback, setUsedFallback] = useState(false);

  const [selectedEntry, setSelectedEntry] =
    useState<PublicRevisionHistoryEntry | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState(false);
  const [docData, setDocData] = useState<PublicRevisionDiffResponse | null>(
    null,
  );
  const [showChanges, setShowChanges] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setUsedFallback(false);
    try {
      const data = await fetchPublicRevisionHistory(contentKind, slug);
      setHistory(data);
    } catch {
      setUsedFallback(true);
      setHistory(
        buildFallbackHistory(contentKind, slug, title, publishedAt, updatedAt),
      );
    } finally {
      setLoading(false);
    }
  }, [contentKind, publishedAt, slug, title, updatedAt]);

  const handleOpen = () => {
    setOpen(true);
    setView(HistoryModalView.LIST);
    if (!history) {
      void loadHistory();
    }
  };

  const handleSelectVersion = useCallback(
    async (entry: PublicRevisionHistoryEntry) => {
      setSelectedEntry(entry);
      setView(HistoryModalView.DOCUMENT);
      setShowChanges(entry.version > 1);
      setDocLoading(true);
      setDocError(false);
      setDocData(null);

      try {
        const data = await fetchPublicRevisionDiff(
          contentKind,
          slug,
          entry.version,
        );
        setDocData(data);
      } catch {
        setDocError(true);
      } finally {
        setDocLoading(false);
      }
    },
    [contentKind, slug],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ESCAPE_KEY) {
        if (view === HistoryModalView.DOCUMENT) {
          setView(HistoryModalView.LIST);
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, view]);

  const modalTitle =
    contentKind === PublicRevisionContentKind.LESSON
      ? 'Lịch sử bài học'
      : 'Lịch sử bài viết';
  const hasPrevious = Boolean(docData?.previousDocument);
  const metaDateIso = docData?.date || selectedEntry?.date || publishedAt;
  const metaDateLabel = formatPublishedDate(metaDateIso);
  const metaEditor = docData?.editor ?? selectedEntry?.editor ?? null;
  const metaEditorName =
    metaEditor?.displayName || metaEditor?.username || 'Ban biên tập HISGO';

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={buttonClassName}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <History size={12} />
        <span>Lịch sử</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#182230]/55 p-3 backdrop-blur-[2px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`revision-history-title-${slug}`}
          onClick={() => setOpen(false)}
        >
          <div
            className={`flex w-full flex-col overflow-hidden rounded-2xl border border-[#DFC9A4] bg-[#FFFDF8] text-[#2A1B14] shadow-[0_24px_70px_rgba(18,24,34,0.34)] transition-[max-width] duration-200 ${
              view === HistoryModalView.DOCUMENT
                ? 'h-[90vh] max-w-4xl'
                : 'max-h-[82vh] max-w-xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header cố định */}
            {view === HistoryModalView.LIST ? (
              <div className="flex items-start justify-between gap-3 border-b border-[#ECE0C9] px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6239]">
                    {modalTitle}
                  </p>
                  <h2
                    id={`revision-history-title-${slug}`}
                    className="mt-1 truncate font-[family-name:var(--font-heading)] text-lg font-bold text-[#241811]"
                  >
                    {title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng lịch sử phiên bản"
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-[#E2D3B8] text-[#6E5A49] transition hover:border-[#8C2D19] hover:text-[#8C2D19]"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-[#DED2BC] bg-[#FBF8F1] px-4 py-3 sm:px-5">
                {/* Trái: quay lại + công tắc Hiện thay đổi */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setView(HistoryModalView.LIST)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#5C4938] transition hover:text-[#8C2D19]"
                  >
                    <ArrowLeft size={14} />
                    <span className="hidden sm:inline">Danh sách</span>
                  </button>

                  {hasPrevious && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showChanges}
                      onClick={() => setShowChanges((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2A1B14]"
                    >
                      <span className="hidden sm:inline">Hiện thay đổi:</span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          showChanges ? 'bg-[#1D4E89]' : 'bg-[#C4BDB2]'
                        }`}
                      >
                        <span
                          className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${
                            showChanges ? 'translate-x-[18px]' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  )}
                </div>

                {/* Giữa: Tiêu đề Modal */}
                <div className="text-center">
                  <h2
                    id={`revision-history-title-${slug}`}
                    className="font-[family-name:var(--font-heading)] text-base font-bold text-[#1F150E] sm:text-lg"
                  >
                    {modalTitle}{' '}
                    {selectedEntry && (
                      <span className="ml-1 rounded-full bg-[#8C2D19] px-2 py-0.5 align-middle font-sans text-[11px] font-bold text-[#FFF8EE]">
                        v{selectedEntry.version}
                      </span>
                    )}
                  </h2>
                </div>

                {/* Phải: Ngày, Người sửa & nút đóng */}
                <div className="flex items-center justify-end gap-3">
                  <div className="hidden text-right text-[11px] leading-tight text-[#5C4938] md:block">
                    {metaDateLabel && (
                      <p>
                        {selectedEntry?.version === 1
                          ? 'Xuất bản:'
                          : 'Cập nhật:'}{' '}
                        <strong className="font-semibold text-[#2A1B14]">
                          {metaDateLabel}
                        </strong>
                      </p>
                    )}
                    <p>
                      Bởi:{' '}
                      {metaEditor?.username ? (
                        <Link
                          href={PUBLIC_ROUTES.COMMUNITY_MEMBER(
                            metaEditor.username,
                          )}
                          className="font-semibold text-[#8C2D19] hover:underline"
                        >
                          {metaEditorName}
                        </Link>
                      ) : (
                        <strong className="font-semibold text-[#2A1B14]">
                          {metaEditorName}
                        </strong>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Đóng lịch sử phiên bản"
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-[#D8C5A5] bg-white text-[#4A3828] transition hover:border-[#8C2D19] hover:text-[#8C2D19]"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* Thanh chú thích diff nhỏ khi bật Hiện thay đổi */}
            {view === HistoryModalView.DOCUMENT &&
              hasPrevious &&
              showChanges && (
                <div className="flex flex-wrap items-center justify-center gap-4 border-b border-[#EFE6D4] bg-[#FAF7F0] px-4 py-1.5 text-[11px] text-[#5C4938]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-[3px] border border-emerald-600/60 bg-emerald-50" />
                    Nội dung thêm mới
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-[3px] border border-rose-500/75 bg-rose-50" />
                    Nội dung đã bỏ
                  </span>
                </div>
              )}

            {/* Nội dung chính */}
            <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
              {view === HistoryModalView.LIST ? (
                <>
                  {loading && (
                    <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#6E5A49]">
                      <Loader2
                        size={16}
                        className="animate-spin text-[#8C2D19]"
                      />
                      <span>Đang tải lịch sử phiên bản...</span>
                    </div>
                  )}

                  {!loading &&
                    history &&
                    (() => {
                      const entries = Array.isArray(history.entries)
                        ? history.entries
                        : [];
                      const liveVersion =
                        history.liveVersion ?? Math.max(1, entries.length);
                      return (
                        <>
                          <p className="mb-4 text-xs text-[#6E5A49]">
                            Phiên bản hiện hành:{' '}
                            <strong className="text-[#8C2D19]">
                              v{liveVersion}
                            </strong>{' '}
                            · Tổng cộng {entries.length} mốc ghi nhận.
                          </p>
                          <ol className="relative before:absolute before:bottom-3 before:left-[4.5px] before:top-3 before:w-px before:bg-[#DFD0B5]">
                            {entries.map((entry) => (
                              <RevisionEntryRow
                                key={`${entry.version}-${entry.date}`}
                                entry={entry}
                                onSelectVersion={(item) =>
                                  void handleSelectVersion(item)
                                }
                              />
                            ))}
                          </ol>
                          {usedFallback && (
                            <p className="mt-4 text-[11px] italic text-[#8A745E]">
                              Đang hiển thị mốc xuất bản cơ bản do chưa thể kết
                              nối danh sách chi tiết.
                            </p>
                          )}
                        </>
                      );
                    })()}
                </>
              ) : (
                <>
                  {docLoading && (
                    <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#6E5A49]">
                      <Loader2
                        size={18}
                        className="animate-spin text-[#8C2D19]"
                      />
                      <span>Đang tải nội dung phiên bản...</span>
                    </div>
                  )}
                  {!docLoading && docError && (
                    <div className="py-16 text-center">
                      <p className="text-sm text-[#8C2D19]">
                        Chưa thể tải nội dung chi tiết cho phiên bản này.
                      </p>
                      <button
                        type="button"
                        onClick={() => setView(HistoryModalView.LIST)}
                        className="mt-3 cursor-pointer rounded-full border border-[#D8C5A5] bg-[#FAF5E9] px-4 py-1.5 text-xs font-bold text-[#4A3828] hover:border-[#8C2D19] hover:text-[#8C2D19]"
                      >
                        Quay lại danh sách
                      </button>
                    </div>
                  )}
                  {!docLoading && !docError && docData?.document && (
                    <RevisionDocumentViewer
                      document={docData.document}
                      previousDocument={docData.previousDocument ?? null}
                      showChanges={showChanges}
                      changes={docData.changes}
                      labels={docData.labels}
                    />
                  )}
                </>
              )}
            </div>

            {view === HistoryModalView.LIST && (
              <div className="flex justify-end border-t border-[#ECE0C9] px-5 py-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="cursor-pointer rounded-full border border-[#D8C5A5] bg-[#FAF5E9] px-4 py-1.5 text-xs font-bold text-[#4A3828] transition hover:border-[#8C2D19] hover:text-[#8C2D19]"
                >
                  Đóng
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
