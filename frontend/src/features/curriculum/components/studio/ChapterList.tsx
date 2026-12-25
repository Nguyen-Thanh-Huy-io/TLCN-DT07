'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons/Icon';
import { IconName } from '@/constants/enums';
import { ChapterItem } from '@/services/entities/learner.service';

const PAGE_SIZE = 5;

export enum ChapterViewMode {
  ACCORDION = 'ACCORDION',
  LIST = 'LIST',
}

const BTN_VIEW_MODE_BASE = 'w-7 h-7 flex items-center justify-center rounded-md transition';
const BTN_VIEW_MODE_ACTIVE = 'bg-white text-emerald-700 shadow-2xs';
const BTN_VIEW_MODE_INACTIVE = 'text-slate-500 hover:text-slate-800';
const TABLE_CELL_TOP = 'px-3 py-2.5 align-top';
const BADGE_HAS_LESSONS = 'bg-emerald-50 text-emerald-800 border border-emerald-200';
const BADGE_NO_LESSONS = 'bg-slate-100 text-slate-500';

interface ChapterListProps {
  loading: boolean;
  chapters: ChapterItem[] | undefined;
  expandedChapters: Record<string, boolean>;
  onToggleExpand: (chapterId: string) => void;
  onOpenCreateChapter: () => void;
  onOpenAddLessons: (chapter: ChapterItem) => void;
  onOpenManageQuizzes?: (chapter: ChapterItem) => void;
  /** Mở trình soạn bài mới, lưu xong bài tự gắn vào chương này. */
  onCreateLessonInChapter: (chapter: ChapterItem) => void;
  onOpenLesson: (lessonId: string) => void;
  onDeleteChapter: (e: React.MouseEvent, chapterId: string, chapterTitle: string) => void;
  onRemoveLesson: (e: React.MouseEvent, chapterId: string, lessonId: string) => void;
  onMoveLessonOrder: (
    e: React.MouseEvent,
    chapter: ChapterItem,
    currentIndex: number,
    direction: 'UP' | 'DOWN',
  ) => void;
  draggingLessonId: string | null;
  dragOverLessonId: string | null;
  onDragStart: (lessonId: string) => void;
  onDragOver: (e: React.DragEvent, lessonId: string) => void;
  onDrop: (chapter: ChapterItem, targetLessonId: string) => void;
  /** Chỉ xem: ẩn mọi nút thay đổi cấu trúc (vd. biên tập viên mở lộ trình đã xuất bản). */
  readOnly?: boolean;
  /** Người duyệt (`ADMIN`/`SUPERADMIN`) mới được thêm/xóa/thay đổi cấu trúc chương. */
  isReviewer?: boolean;
  /** Sửa tên / mô tả chương — vẫn mở khi chỉ xem cấu trúc (thành bản sửa chờ duyệt). */
  onEditChapter?: (chapter: ChapterItem) => void;
}

/** Danh sách Chương dạng accordion + danh sách Lesson trong từng chương (kéo thả / ▲▼
 * để đổi thứ tự). Phần "Cấu trúc chương" của card Lộ trình học. */
export function ChapterList(props: ChapterListProps) {
  const {
    loading,
    chapters,
    expandedChapters,
    onToggleExpand,
    onOpenCreateChapter,
    onOpenAddLessons,
    onOpenManageQuizzes,
    onCreateLessonInChapter,
    onOpenLesson,
    onDeleteChapter,
    onRemoveLesson,
    readOnly = false,
    isReviewer,
    onEditChapter,
  } = props;
  const isReadOnly = readOnly || isReviewer === false;

  // Phân trang danh sách Chương — lộ trình nhiều chương trước đây dồn hết 1 lần, cuộn
  // rất dài, khó quét. Về trang 1 mỗi khi đổi sang Lộ trình khác (mảng `chapters` đổi
  // tham chiếu) để không đứng ở trang rỗng của lộ trình mới.
  const [page, setPage] = useState(1);
  useEffect(() => {
    queueMicrotask(() => {
      setPage(1);
    });
  }, [chapters]);

  // Chuyển đổi Accordion (mặc định, xổ Lesson trong từng Chương) / Danh sách (bảng gọn,
  // quét nhanh nhiều chương — như kiểu Lưới/Danh sách ở tab Thư viện).
  const [viewMode, setViewMode] = useState<ChapterViewMode>(ChapterViewMode.ACCORDION);

  const totalPages = Math.max(1, Math.ceil((chapters?.length || 0) / PAGE_SIZE));
  const pagedChapters = useMemo(() => {
    if (!chapters) return [];
    const start = (page - 1) * PAGE_SIZE;
    return chapters.slice(start, start + PAGE_SIZE);
  }, [chapters, page]);

  return (
    <div className="pt-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900 tracking-tight">Cấu trúc chương</h2>
          <span className="text-xs text-slate-600 font-medium">Danh sách chương và bài học trong lộ trình</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Chuyển đổi Accordion / Danh sách */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode(ChapterViewMode.ACCORDION)}
              title="Xem dạng xổ chi tiết (Accordion)"
              className={`${BTN_VIEW_MODE_BASE} ${
                viewMode === ChapterViewMode.ACCORDION ? BTN_VIEW_MODE_ACTIVE : BTN_VIEW_MODE_INACTIVE
              }`}
            >
              <Icon name={IconName.FOLDER} size={13} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode(ChapterViewMode.LIST)}
              title="Xem dạng danh sách (bảng gọn)"
              className={`${BTN_VIEW_MODE_BASE} ${
                viewMode === ChapterViewMode.LIST ? BTN_VIEW_MODE_ACTIVE : BTN_VIEW_MODE_INACTIVE
              }`}
            >
              <Icon name={IconName.MENU} size={13} />
            </button>
          </div>

          {!isReadOnly && (
          <button
            type="button"
            id="btn-add-chapter"
            onClick={onOpenCreateChapter}
            className="primary-button !h-8 !text-xs !px-3.5 font-bold"
          >
            <Icon name={IconName.PLUS} size={12} />
            <span>Thêm Chương</span>
          </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-600 font-medium">Đang tải cấu trúc chương...</div>
      ) : !chapters || chapters.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-xl">
          <p className="text-sm font-semibold text-slate-800">Chưa có chương nào trong lộ trình này</p>
          {!isReadOnly && (
            <>
              <p className="text-xs text-slate-600 mt-1">Nhấn &quot;Thêm Chương&quot; để bắt đầu xây dựng cấu trúc bài giảng.</p>
              <button
                type="button"
                onClick={onOpenCreateChapter}
                className="primary-button !h-8 !text-xs !px-4 mt-4 font-bold"
              >
                + Thêm chương đầu tiên
              </button>
            </>
          )}
        </div>
      ) : viewMode === ChapterViewMode.LIST ? (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-700 font-bold">
                <th className="px-3 py-2 w-10">#</th>
                <th className="px-3 py-2">Chương</th>
                <th className="px-3 py-2">Số bài học</th>
                <th className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pagedChapters.map((chapter, pagedIdx) => {
                const chIdx = (page - 1) * PAGE_SIZE + pagedIdx;
                const lessonCount = chapter.chapterLessons?.length || 0;
                const quizCount = chapter.chapterQuizzes?.length || 0;
                return (
                  <tr key={chapter.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60">
                    <td className={`${TABLE_CELL_TOP} font-mono text-slate-600 font-medium`}>{chIdx + 1}</td>
                    <td className={TABLE_CELL_TOP}>
                      <div className="font-bold text-slate-900">{chapter.title}</div>
                      {chapter.description && (
                        <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">{chapter.description}</div>
                      )}
                    </td>
                    <td className={TABLE_CELL_TOP}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                            lessonCount > 0 ? BADGE_HAS_LESSONS : BADGE_NO_LESSONS
                          }`}
                        >
                          {lessonCount > 0 ? `${lessonCount} bài học` : 'Chưa thêm bài'}
                        </span>
                        {quizCount > 0 && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap bg-amber-50 text-amber-800 border border-amber-200">
                            {quizCount} đề kiểm tra
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`${TABLE_CELL_TOP} text-right whitespace-nowrap`}>
                      {onEditChapter && (
                        <button
                          type="button"
                          onClick={() => onEditChapter(chapter)}
                          title="Sửa tên / mô tả chương"
                          className="px-2 py-0.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 rounded border border-slate-200 mr-1"
                        >
                          Sửa
                        </button>
                      )}
                      {!isReadOnly && (<>
                      {onOpenManageQuizzes && (
                        <button
                          type="button"
                          onClick={() => onOpenManageQuizzes(chapter)}
                          title="Quản lý Đề kiểm tra chương"
                          className="px-2 py-0.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded border border-amber-200 mr-1"
                        >
                          Đề ({quizCount})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCreateLessonInChapter(chapter)}
                        title="Soạn bài mới trong chương này"
                        className="text-slate-600 hover:text-emerald-700 p-1"
                      >
                        <Icon name={IconName.EDIT} size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAddLessons(chapter)}
                        title="Thêm Lesson từ thư viện"
                        className="text-slate-600 hover:text-emerald-700 p-1"
                      >
                        <Icon name={IconName.PLUS} size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => onDeleteChapter(e, chapter.id, chapter.title)}
                        title="Xóa chương"
                        className="text-slate-500 hover:text-rose-600 p-1"
                      >
                        <Icon name={IconName.TRASH} size={13} />
                      </button>
                      </>)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {pagedChapters.map((chapter, pagedIdx) => {
            const chIdx = (page - 1) * PAGE_SIZE + pagedIdx;
            const isExpanded = expandedChapters[chapter.id] ?? true;
            const lessonCount = chapter.chapterLessons?.length || 0;
            const quizCount = chapter.chapterQuizzes?.length || 0;

            return (
              <div
                key={chapter.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white transition-all hover:border-slate-300 shadow-2xs"
              >
                {/* Header của Chương */}
                <div
                  onClick={() => onToggleExpand(chapter.id)}
                  className="flex items-center justify-between p-3.5 px-4 bg-white cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-slate-500 hover:text-slate-700 transition-transform">
                      <Icon
                        name={IconName.CHEVRON}
                        size={14}
                        className={`transform transition-transform ${isExpanded ? 'rotate-90' : 'rotate-0'}`}
                      />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          Chương {chIdx + 1}. {chapter.title}
                        </span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                            lessonCount > 0 ? BADGE_HAS_LESSONS : BADGE_NO_LESSONS
                          }`}
                        >
                          {lessonCount > 0 ? `${lessonCount} bài học` : 'Chưa thêm bài'}
                        </span>
                        {quizCount > 0 && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            {quizCount} đề kiểm tra
                          </span>
                        )}
                      </div>
                      {chapter.description && (
                        <p className="text-xs text-slate-600 mt-0.5">{chapter.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Quick Chapter Actions */}
                  {isReadOnly && onEditChapter && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditChapter(chapter);
                      }}
                      className="secondary-button !h-8 !text-xs !px-3 font-semibold"
                    >
                      Sửa tên / mô tả
                    </button>
                  )}
                  {!isReadOnly && (
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onCreateLessonInChapter(chapter)}
                      className="primary-button !h-8 !text-xs !px-3 font-bold"
                      title="Soạn một bài học mới, lưu xong tự gắn vào chương này"
                    >
                      <Icon name={IconName.EDIT} size={12} />
                      <span>Soạn bài mới</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAddLessons(chapter)}
                      className="secondary-button !h-8 !text-xs !px-3 font-semibold text-emerald-800 bg-emerald-50/70 border-emerald-300 hover:bg-emerald-100"
                      title="Chọn các bài học độc lập từ Thư viện gom vào chương này"
                    >
                      <Icon name={IconName.PLUS} size={12} />
                      <span>Thêm Lesson từ thư viện</span>
                    </button>

                    {onOpenManageQuizzes && (
                      <button
                        type="button"
                        onClick={() => onOpenManageQuizzes(chapter)}
                        className="secondary-button !h-8 !text-xs !px-3 font-semibold text-amber-800 bg-amber-50/80 border-amber-300 hover:bg-amber-100"
                        title="Gắn và cấu hình 1 hoặc nhiều đề kiểm tra cho chương này"
                      >
                        <span>Đề kiểm tra ({quizCount})</span>
                      </button>
                    )}

                    {onEditChapter && (
                      <button
                        type="button"
                        onClick={() => onEditChapter(chapter)}
                        className="secondary-button !h-8 !text-xs !px-3 font-semibold"
                        title="Sửa tên / mô tả chương"
                      >
                        Sửa
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => onDeleteChapter(e, chapter.id, chapter.title)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      title="Xóa chương"
                    >
                      <Icon name={IconName.TRASH} size={13} />
                    </button>
                  </div>
                  )}
                </div>

                {/* Danh sách Lesson trong Chương (Dạng List phẳng chuẩn mực, loại bỏ nested cards) */}
                {isExpanded && (
                  <div className="bg-white border-t border-slate-200 divide-y divide-slate-100">
                    {lessonCount === 0 ? (
                      <div className="py-5 px-4 text-center text-xs text-slate-600 bg-slate-50/50">
                        <p className="font-semibold text-slate-700">Chưa thêm bài vào chương này.</p>
                        <p className="text-xs text-slate-500 mt-1">
                          Nhấn <strong>[Soạn bài mới]</strong> để viết bài ngay trong chương, hoặc <strong>[Thêm bài học từ thư viện]</strong> để gom bài có sẵn.
                        </p>
                      </div>
                    ) : (
                      chapter.chapterLessons.map((cl, lIdx) => {
                        return (
                          <div
                            key={cl.id}
                            className="flex items-center justify-between py-2.5 px-4 hover:bg-slate-50/80 transition-all"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="text-xs font-mono font-bold text-slate-600 w-5 text-center shrink-0">
                                {lIdx + 1}
                              </span>

                              <div className="w-6 h-6 rounded bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
                                <Icon name={IconName.FILE} size={12} />
                              </div>

                              <button
                                type="button"
                                onClick={() => onOpenLesson(cl.lessonId)}
                                className="text-left cursor-pointer group min-w-0"
                                title="Mở soạn thảo bài học này"
                              >
                                <span className="text-xs font-semibold text-slate-900 line-clamp-1 group-hover:text-emerald-700 group-hover:underline">
                                  {cl.lesson?.title || 'Bài học không có tiêu đề'}
                                </span>
                              </button>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1.5 shrink-0 ml-3">
                              <button
                                type="button"
                                onClick={() => onOpenLesson(cl.lessonId)}
                                className="p-1.5 rounded text-slate-600 hover:text-emerald-700 hover:bg-emerald-50"
                                title="Mở soạn thảo"
                              >
                                <Icon name={IconName.EDIT} size={13} />
                              </button>

                              {!isReadOnly && (
                              <button
                                type="button"
                                onClick={(e) => onRemoveLesson(e, chapter.id, cl.lessonId)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded ml-1 text-xs leading-none cursor-pointer"
                                title="Bỏ bài học khỏi chương này"
                              >
                                ✕
                              </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Danh sách Đề kiểm tra đang gắn vào chương */}
                    {quizCount > 0 && (
                      <div className="bg-amber-50/40 px-4 py-2.5 space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                          Đề kiểm tra cuối chương ({quizCount})
                        </div>
                        {(chapter.chapterQuizzes ?? []).map((cq, qIdx) => {
                          const passScore =
                            cq.passScore ?? cq.quiz?.passingScorePercent ?? 70;
                          return (
                            <div
                              key={cq.id || cq.quizId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white px-3 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-bold text-amber-700">
                                  Đề {qIdx + 1}
                                </span>
                                <span className="font-semibold text-slate-900 truncate">
                                  {cq.quiz?.title || `Đề #${cq.quizId.slice(0, 8)}`}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 text-[11px]">
                                <span
                                  className={`rounded-full px-2 py-0.5 font-semibold ${
                                    cq.isRequired
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {cq.isRequired ? 'Bắt buộc' : 'Tự luyện'}
                                </span>
                                <span className="font-semibold text-slate-600">
                                  Đạt &ge; {passScore}%
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Phân trang — chỉ hiện khi nhiều hơn 1 trang */}
      {!loading && chapters && chapters.length > PAGE_SIZE && (
        <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Chương {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, chapters.length)} trong {chapters.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setPage(pg)}
                className={`w-7 h-7 flex items-center justify-center rounded-md text-xs font-semibold transition ${
                  pg === page
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pg}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
            >
              ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
