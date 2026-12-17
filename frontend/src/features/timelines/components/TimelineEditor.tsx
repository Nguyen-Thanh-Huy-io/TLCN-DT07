'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Plus, Save, Search, Send, Trash2, Upload, X } from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import { ArticleApiService, type ArticleItem, type ContentStatusValue } from '@/services/entities/article.service';
import { TimelineApiService, type TimelineNodeItem } from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { StatusPill, YearInput } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';
import { useSmartBack } from '@/hooks/useSmartBack';
import { RETURN_TO_QUERY_PARAM, buildUrlWithReturnTo, readCurrentSearchParams } from '@/utils/navigation-state.util';
import { TopicApiService } from '@/services/entities/topic.service';
import { TopicPicker, type PickedTopic } from '@/features/topics/components/TopicEditor';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';

function NodeArticleSearchBox({
  onPick,
  placeholder = 'Tìm và thêm bài viết vào mốc...',
}: {
  onPick: (article: ArticleItem) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        setResults((await ArticleApiService.list({ search: query.trim() || undefined, limit: 10, sort: 'title' })).items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <Search size={14} className="text-slate-400" />
        <input
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full text-sm outline-none"
        />
      </div>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {loading && <li className="px-3 py-2 text-sm text-slate-500">Đang tìm…</li>}
          {!loading && results.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Không có bài viết phù hợp.</li>}
          {results.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(a);
                  setOpen(false);
                  setQuery('');
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-800">{a.title}</span>
                <span className="text-xs text-slate-500">
                  {[a.category?.name, a.dateText || a.startYear, a.status !== ContentStatus.PUBLISHED ? 'chưa xuất bản' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Mốc trong form — `key` cục bộ để React giữ đúng ô khi đổi thứ tự. */
type LinkedArticleDraft = { id: string; title: string };
type NodeDraft = TimelineNodeItem & { key: string; linkedArticles: LinkedArticleDraft[] };

let keySeq = 0;
const newKey = () => `n${++keySeq}`;

const emptyNode = (): NodeDraft => ({
  key: newKey(),
  articleId: null,
  linkedArticles: [],
  title: '',
  description: null,
  imageUrl: null,
  dateText: null,
  year: null,
  month: null,
  day: null,
  endYear: null,
});

const blankToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

enum TimelineSaveAction {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  SAVE = 'SAVE',
  ARCHIVE = 'ARCHIVE',
}

const TIMELINE_SAVE_ERROR_TITLE = 'Lưu dòng thời gian thất bại';
const TIMELINE_SAVE_FAILED_MSG = 'Lưu dòng thời gian thất bại.';

export function TimelineEditor({ timelineId }: { timelineId?: string }) {
  const router = useRouter();
  const user = useAuthSession();
  const isReviewer = Boolean(user && isReviewerRole(user.role));

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<PickedTopic | null>(null);
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [status, setStatus] = useState<ContentStatusValue>('DRAFT');
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [nodes, setNodes] = useState<NodeDraft[]>([]);
  const [loading, setLoading] = useState(Boolean(timelineId));
  const [savingAction, setSavingAction] = useState<TimelineSaveAction | null>(null);
  const saving = savingAction !== null;
  const goBack = useSmartBack(APP_ROUTES.TIMELINES.LIST);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const t = await TimelineApiService.get(id);
      setTitle(t.title);
      setTopic(t.topic ? { id: t.topic.id, name: t.topic.name, slug: t.topic.slug } : null);
      setSlug(t.slug);
      setSavedSlug(t.slug);
      setDescription(t.description ?? '');
      setCoverImageUrl(t.coverImageUrl ?? '');
      setDisplayOrder(t.displayOrder);
      setStatus(t.status);
      setNodes(
        (t.nodes ?? []).map((n) => {
          const fromJoin = (n.articles ?? []).map((l) => ({ id: l.article.id, title: l.article.title }));
          const linkedArticles = fromJoin.length
            ? fromJoin
            : n.article
              ? [{ id: n.article.id, title: n.article.title }]
              : [];
          return { ...n, key: newKey(), linkedArticles };
        }),
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được dòng thời gian.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (timelineId) {
      queueMicrotask(() => {
        void load(timelineId);
      });
      return;
    }
    const preselectTopicId = readCurrentSearchParams().get('topicId');
    if (preselectTopicId) {
      void TopicApiService.getTopicById(preselectTopicId)
        .then((t) => setTopic({ id: t.id, name: t.name }))
        .catch(() => {});
    }
  }, [timelineId, load]);

  const updateNode = (key: string, patch: Partial<NodeDraft>) =>
    setNodes((list) => list.map((n) => (n.key === key ? { ...n, ...patch } : n)));

  const move = (index: number, delta: number) =>
    setNodes((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  /** Sắp mốc theo năm (mốc chưa có năm giữ cuối) — tiện khi nhập lộn xộn. */
  const sortByYear = () =>
    setNodes((list) =>
      [...list].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0)),
    );

  const save = async (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => {
    if (!title.trim()) return setError('Dòng thời gian cần có tiêu đề.');
    const invalid = nodes.findIndex((n) => !n.title.trim());
    if (invalid >= 0) return setError(`Mốc thứ ${invalid + 1} chưa có tiêu đề.`);

    const resolvedAction =
      actionKey ??
      (nextStatus === ContentStatus.PUBLISHED
        ? TimelineSaveAction.PUBLISHED
        : nextStatus === ContentStatus.PENDING_REVIEW
          ? TimelineSaveAction.PENDING_REVIEW
          : nextStatus === ContentStatus.DRAFT
            ? TimelineSaveAction.DRAFT
            : TimelineSaveAction.SAVE);
    setSavingAction(resolvedAction);
    setError(null);
    setNotice(null);
    const payload = {
      title: title.trim(),
      topicId: topic?.id ?? null,
      slug: blankToNull(slug) ?? undefined,
      description: blankToNull(description),
      coverImageUrl: blankToNull(coverImageUrl),
      displayOrder: Number(displayOrder) || 0,
      ...(nextStatus ? { status: nextStatus } : {}),
      nodes: nodes.map((n) => ({
        articleId: n.linkedArticles[0]?.id ?? null,
        articleIds: n.linkedArticles.map((a) => a.id),
        title: n.title.trim(),
        description: blankToNull(n.description),
        imageUrl: blankToNull(n.imageUrl),
        dateText: blankToNull(n.dateText),
        year: n.year,
        month: n.month,
        day: n.day,
        endYear: n.endYear,
      })),
    };
    try {
      if (!timelineId) {
        const created = await appToast.promise(
          TimelineApiService.create({ ...payload, status: nextStatus ?? ContentStatus.DRAFT }),
          {
            loading: { title: 'Đang tạo dòng thời gian...' },
            success: { title: 'Đã tạo dòng thời gian', message: payload.title },
            error: (err) => ({
              title: TIMELINE_SAVE_ERROR_TITLE,
              message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
            }),
          },
        );
        const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
        router.replace(buildUrlWithReturnTo(APP_ROUTES.TIMELINES.DETAIL(created.id), returnTo));
        return;
      }
      const saved = await appToast.promise(TimelineApiService.update(timelineId, payload), {
        loading: {
          title:
            resolvedAction === TimelineSaveAction.ARCHIVE
              ? 'Đang cập nhật trạng thái lưu trữ...'
              : 'Đang lưu dòng thời gian...',
        },
        success: {
          title:
            resolvedAction === TimelineSaveAction.PUBLISHED
              ? 'Đã xuất bản dòng thời gian'
              : 'Đã lưu dòng thời gian',
          message: savedSlug ?? payload.title,
        },
        error: (err) => ({
          title: TIMELINE_SAVE_ERROR_TITLE,
          message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
        }),
      });
      setStatus(saved.status);
      setSavedSlug(saved.slug);
      setNotice('Đã lưu dòng thời gian.');
    } catch (err) {
      setError(extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG));
    } finally {
      setSavingAction(null);
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-500">Đang tải…</div>;

  const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
  const label = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';
  const lockedForEditor = status === ContentStatus.PUBLISHED && !isReviewer;
  const isArchived = status === ContentStatus.ARCHIVED;

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      <div className="sticky top-2 z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-sm">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft size={14} /> Dòng thời gian
          </button>
          <h1 className="min-w-0 truncate text-base font-bold text-slate-900 sm:text-lg">
            {title || 'Dòng thời gian mới'}
          </h1>
          {timelineId && <StatusPill status={status} />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedSlug && status === ContentStatus.PUBLISHED && (
            <a
              href={PUBLIC_ROUTES.TIMELINE(savedSlug)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ExternalLink size={14} /> Xem công khai
            </a>
          )}
          {!lockedForEditor && !isArchived && (
            <>
              <LoadingButton
                variant={
                  status === ContentStatus.PUBLISHED
                    ? LoadingButtonVariant.PRIMARY
                    : LoadingButtonVariant.SECONDARY
                }
                loading={savingAction === TimelineSaveAction.SAVE || savingAction === TimelineSaveAction.DRAFT}
                loadingText="Đang lưu..."
                disabled={saving}
                icon={<Save size={15} />}
                onClick={() => {
                  const isPublished = status === ContentStatus.PUBLISHED;
                  void save(
                    isPublished ? undefined : ContentStatus.DRAFT,
                    isPublished ? TimelineSaveAction.SAVE : TimelineSaveAction.DRAFT,
                  );
                }}
                className="!h-9 !text-xs sm:!text-sm"
              >
                {status === ContentStatus.PUBLISHED ? 'Lưu thay đổi' : 'Lưu nháp'}
              </LoadingButton>
              {!isReviewer && status !== ContentStatus.PENDING_REVIEW && (
                <LoadingButton
                  variant={LoadingButtonVariant.PRIMARY}
                  loading={savingAction === TimelineSaveAction.PENDING_REVIEW}
                  loadingText="Đang gửi..."
                  disabled={saving}
                  icon={<Send size={15} />}
                  onClick={() => void save(ContentStatus.PENDING_REVIEW, TimelineSaveAction.PENDING_REVIEW)}
                  className="!h-9 !text-xs sm:!text-sm"
                >
                  Gửi duyệt
                </LoadingButton>
              )}
              {isReviewer && status !== ContentStatus.PUBLISHED && (
                <LoadingButton
                  variant={LoadingButtonVariant.PRIMARY}
                  loading={savingAction === TimelineSaveAction.PUBLISHED}
                  loadingText="Đang xuất bản..."
                  disabled={saving}
                  icon={<Upload size={15} />}
                  onClick={() => void save(ContentStatus.PUBLISHED, TimelineSaveAction.PUBLISHED)}
                  className="!h-9 !text-xs sm:!text-sm"
                >
                  Xuất bản
                </LoadingButton>
              )}
              {isReviewer && status === ContentStatus.PUBLISHED && (
                <LoadingButton
                  variant={LoadingButtonVariant.SECONDARY}
                  loading={savingAction === TimelineSaveAction.DRAFT}
                  loadingText="Đang chuyển..."
                  disabled={saving}
                  onClick={() => void save(ContentStatus.DRAFT, TimelineSaveAction.DRAFT)}
                  className="!h-9 !text-xs sm:!text-sm"
                >
                  Chuyển về nháp
                </LoadingButton>
              )}
            </>
          )}
          {timelineId && (
            <ArchiveStatusButton
              status={status}
              isReviewer={isReviewer}
              disabled={saving}
              loading={savingAction === TimelineSaveAction.ARCHIVE}
              onChangeStatus={(next) => void save(next, TimelineSaveAction.ARCHIVE)}
            />
          )}
        </div>
      </div>

      {lockedForEditor && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Dòng thời gian đã xuất bản — cần người duyệt chuyển về nháp trước khi biên tập viên sửa.
        </div>
      )}
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <fieldset disabled={lockedForEditor} className="space-y-6">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={label}>Tiêu đề *</label>
            <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nhà Trần và ba lần kháng chiến chống Nguyên Mông" />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Chủ đề / Thời kỳ lịch sử (Topic)</label>
            <TopicPicker value={topic} onChange={setTopic} placeholder="Gắn dòng thời gian vào Chủ đề / Thời kỳ (vd. Thời Nhà Trần)..." />
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Mô tả</label>
            <textarea className={`${input} min-h-[70px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <TopicCoverImagePicker
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              disabled={lockedForEditor || saving}
              title="Ảnh bìa dòng thời gian"
              compact
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-base font-bold text-slate-900">Các mốc ({nodes.length})</h2>
            {nodes.length > 1 && (
              <button type="button" onClick={sortByYear} className="secondary-button !h-8 !text-xs">
                Sắp theo năm
              </button>
            )}
            <button type="button" onClick={() => setNodes((l) => [...l, emptyNode()])} className="primary-button !h-8 !text-xs">
              <Plus size={14} /> Thêm mốc
            </button>
          </div>

          {nodes.length === 0 && <p className="text-sm text-slate-500">Chưa có mốc nào.</p>}
          <ol className="space-y-4">
            {nodes.map((n, i) => (
              <li key={n.key} className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{i + 1}</span>
                  <input
                    className={`${input} flex-1 font-semibold`}
                    value={n.title}
                    onChange={(e) => updateNode(n.key, { title: e.target.value })}
                    placeholder="Tiêu đề mốc *"
                  />
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded border border-slate-200 p-1.5 disabled:opacity-30" title="Lên">
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === nodes.length - 1} className="rounded border border-slate-200 p-1.5 disabled:opacity-30" title="Xuống">
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setNodes((l) => l.filter((x) => x.key !== n.key))}
                    className="rounded border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                    title="Xoá mốc"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <YearInput label="Năm" value={n.year} onChange={(v) => updateNode(n.key, { year: v })} />
                  <div>
                    <label className={label}>Tháng / ngày</label>
                    <div className="flex gap-2">
                      <input
                        className={input}
                        type="number"
                        min={1}
                        max={12}
                        placeholder="Th"
                        value={n.month ?? ''}
                        onChange={(e) => updateNode(n.key, { month: e.target.value ? Number(e.target.value) : null })}
                      />
                      <input
                        className={input}
                        type="number"
                        min={1}
                        max={31}
                        placeholder="Ng"
                        value={n.day ?? ''}
                        onChange={(e) => updateNode(n.key, { day: e.target.value ? Number(e.target.value) : null })}
                      />
                    </div>
                  </div>
                  <YearInput label="Đến năm" value={n.endYear} onChange={(v) => updateNode(n.key, { endYear: v })} />
                  <div>
                    <label className={label}>Nhãn niên đại</label>
                    <input
                      className={input}
                      value={n.dateText ?? ''}
                      onChange={(e) => updateNode(n.key, { dateText: e.target.value })}
                      placeholder="trống = ghép từ số"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className={label}>Mô tả ngắn</label>
                    <textarea
                      className={`${input} min-h-[60px]`}
                      value={n.description ?? ''}
                      onChange={(e) => updateNode(n.key, { description: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label}>Bài viết gắn với mốc ({n.linkedArticles.length})</label>
                    {n.linkedArticles.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {n.linkedArticles.map((art) => (
                          <span
                            key={art.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                          >
                            <Link href={APP_ROUTES.ARTICLES.DETAIL(art.id)} className="hover:underline">
                              {art.title}
                            </Link>
                            <button
                              type="button"
                              aria-label={`Bỏ bài ${art.title}`}
                              onClick={() => {
                                const next = n.linkedArticles.filter((x) => x.id !== art.id);
                                updateNode(n.key, {
                                  linkedArticles: next,
                                  articleId: next[0]?.id ?? null,
                                });
                              }}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <NodeArticleSearchBox
                      onPick={(a) => {
                        if (n.linkedArticles.some((x) => x.id === a.id)) return;
                        const next = [...n.linkedArticles, { id: a.id, title: a.title }];
                        updateNode(n.key, {
                          linkedArticles: next,
                          articleId: next[0]?.id ?? null,
                          // Mốc mới chưa có tiêu đề → lấy tiêu đề bài viết đầu tiên.
                          ...(!n.title.trim() ? { title: a.title } : {}),
                        });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label}>Ảnh minh họa mốc</label>
                    <div className="flex items-center gap-2">
                      <input
                        className={`${input} flex-1`}
                        value={n.imageUrl ?? ''}
                        onChange={(e) => updateNode(n.key, { imageUrl: e.target.value })}
                        placeholder="Dán URL hoặc tải ảnh lên..."
                      />
                      <label className="secondary-button !h-9 !px-3 !text-xs shrink-0 cursor-pointer">
                        <Upload size={13} />
                        <span>Tải ảnh</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const uploaded = await appToast.promise(
                                UploadApiService.uploadImage(file),
                                {
                                  loading: { title: 'Đang tải ảnh mốc lên...', message: file.name },
                                  success: { title: 'Đã tải ảnh mốc thành công' },
                                  error: (err) => ({
                                    title: 'Tải ảnh thất bại',
                                    message: extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.'),
                                  }),
                                },
                              );
                              if (uploaded?.url) updateNode(n.key, { imageUrl: uploaded.url });
                            } catch (err) {
                              setError(extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.'));
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </fieldset>
    </div>
  );
}
