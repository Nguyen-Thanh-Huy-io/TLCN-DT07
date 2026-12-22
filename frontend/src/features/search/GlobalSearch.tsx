'use client';
import { KeyboardKey, CommonFilterOption, SearchEntryKind } from '@/constants/enums';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BookOpen, FileText, GitCommitVertical, Loader2, Search, Tag } from 'lucide-react';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  loadSearchIndex,
  normalizeSearch,
  searchPublicArticlesServer,
  searchPublicTagsServer,
  type PublicSearchTagHit,
  type SearchEntry,
  type SearchEntryType,
} from './search-index';

/** Phát sự kiện này (vd. từ ô tìm kiếm ở hero trang chủ) để mở ô tìm kiếm toàn cục. */
export const OPEN_GLOBAL_SEARCH_EVENT = 'hisgo:open-search';

export function openGlobalSearch() {
  window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT));
}

const TYPE_LABELS: Record<SearchEntryType, string> = {
  ARTICLE: 'Bài viết',
  TIMELINE: 'Dòng thời gian',
  LESSON: 'Bài học',
};

const TYPE_ICONS: Record<SearchEntryType, typeof FileText> = {
  ARTICLE: FileText,
  TIMELINE: GitCommitVertical,
  LESSON: BookOpen,
};

const ARTICLE_TYPE: SearchEntryType = 'ARTICLE';
const GROUP_ORDER: SearchEntryType[] = [ARTICLE_TYPE, 'TIMELINE', 'LESSON'];
const TYPE_FILTERS: Array<SearchEntryType | 'ALL'> = ['ALL', ...GROUP_ORDER];
const MAX_RESULTS = 40;
/** Số mục mỗi nhóm ở tab "Tất cả": khi đang gõ / khi chưa gõ (gợi ý). */
const PER_GROUP = 4;
const PER_GROUP_IDLE = 3;

/**
 * Strategy: Ánh xạ loại dữ liệu và từ khóa sang URL trang chuyên biệt
 */
export function resolveDedicatedSearchUrl(type: SearchEntryType, query: string): string {
  const trimmed = query.trim();
  switch (type) {
    case SearchEntryKind.ARTICLE:
      return trimmed ? `/bai-viet?q=${encodeURIComponent(trimmed)}` : '/bai-viet';
    case SearchEntryKind.TIMELINE:
      return '/dong-thoi-gian';
    case SearchEntryKind.LESSON:
      return '/chuong-trinh-hoc';
    default:
      return '/bai-viet';
  }
}

interface ServerSearchState {
  query: string;
  articles: SearchEntry[];
  tags: PublicSearchTagHit[];
  loading: boolean;
}

const EMPTY_SERVER_STATE: ServerSearchState = {
  query: '',
  articles: [],
  tags: [],
  loading: false,
};

function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [serverState, setServerState] = useState<ServerSearchState>(EMPTY_SERVER_STATE);
  const [query, setQuery] = useState('');
  const [type, setType] = useState<SearchEntryType | 'ALL'>('ALL');
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    let alive = true;
    loadSearchIndex().then((e) => alive && setEntries(e));
    return () => {
      alive = false;
    };
  }, []);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < 2) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setServerState((prev) => ({ ...prev, query: trimmedQuery, loading: true }));
      try {
        const [arts, tags] = await Promise.all([
          searchPublicArticlesServer(trimmedQuery, 30),
          searchPublicTagsServer(trimmedQuery, 8),
        ]);
        if (!cancelled) {
          setServerState({ query: trimmedQuery, articles: arts, tags, loading: false });
        }
      } catch {
        if (!cancelled) {
          setServerState({ query: trimmedQuery, articles: [], tags: [], loading: false });
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmedQuery]);

  const isFreshServer = trimmedQuery.length >= 2 && serverState.query === trimmedQuery;
  const serverArticles = useMemo(
    () => (isFreshServer ? serverState.articles : []),
    [isFreshServer, serverState.articles],
  );
  const matchedTags = isFreshServer ? serverState.tags : [];
  const searchingServer = trimmedQuery.length >= 2 && (!isFreshServer || serverState.loading);

  const mergedEntries = useMemo(() => {
    if (!entries) return null;
    if (serverArticles.length === 0) return entries;
    const seen = new Set(serverArticles.map((a) => `${a.type}:${a.id}`));
    const extraLocal = entries.filter((e) => !seen.has(`${e.type}:${e.id}`));
    return [...serverArticles, ...extraLocal];
  }, [entries, serverArticles]);

  const counts = useMemo(() => {
    const q = normalizeSearch(trimmedQuery);
    const c = new Map<SearchEntryType | 'ALL', number>();
    const serverIds = new Set(serverArticles.map((a) => a.id));
    for (const e of mergedEntries ?? []) {
      const fromServer = e.type === ARTICLE_TYPE && serverIds.has(e.id);
      if (q && !fromServer && !e.haystack.includes(q)) continue;
      c.set(e.type, (c.get(e.type) ?? 0) + 1);
      c.set('ALL', (c.get('ALL') ?? 0) + 1);
    }
    return c;
  }, [mergedEntries, trimmedQuery, serverArticles]);

  // Tab "Tất cả": nhóm theo loại, mỗi nhóm vài mục kèm "Xem tất cả"; tab một loại: danh sách dài.
  const groups = useMemo(() => {
    if (!mergedEntries) return [];
    const q = normalizeSearch(trimmedQuery);
    const serverIds = new Set(serverArticles.map((a) => a.id));
    // Khớp ở đầu tiêu đề được ưu tiên trước khớp ở giữa.
    const matched = (
      q
        ? mergedEntries.filter((e) => (e.type === ARTICLE_TYPE && serverIds.has(e.id)) || e.haystack.includes(q))
        : mergedEntries
    )
      .map((e) => ({ e, head: q ? normalizeSearch(e.title).startsWith(q) : false }))
      .sort((a, b) => Number(b.head) - Number(a.head))
      .map((x) => x.e);
    const types = type === CommonFilterOption.ALL ? GROUP_ORDER : [type];
    const limit = type === CommonFilterOption.ALL ? (q ? PER_GROUP : PER_GROUP_IDLE) : MAX_RESULTS;
    return types
      .map((t) => {
        const all = matched.filter((e) => e.type === t);
        return { type: t, total: all.length, items: all.slice(0, limit) };
      })
      .filter((g) => g.items.length);
  }, [mergedEntries, trimmedQuery, serverArticles, type]);
  const results = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const go = (entry: SearchEntry | undefined) => {
    if (!entry) return;
    onClose();
    router.push(entry.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === KeyboardKey.ARROW_DOWN) {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === KeyboardKey.ARROW_UP) {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === KeyboardKey.ENTER) {
      e.preventDefault();
      if ((e.shiftKey || results.length === 0) && trimmedQuery.length >= 2) {
        onClose();
        router.push(PUBLIC_ROUTES.SEARCH_QUERY(trimmedQuery));
      } else {
        go(results[cursor]);
      }
    }
  };

  return (
    <motion.div
      className="gs-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn cục"
      initial={{ opacity: 0, y: -18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.98 }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="gs-input">
        <Search size={20} />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCursor(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Tìm 6.200+ bài viết, thẻ (tag), dòng thời gian, bài học, năm..."
          aria-label="Từ khóa tìm kiếm"
        />
        {searchingServer && <Loader2 size={16} className="gs-spin text-stone-400" />}
        <kbd>ESC</kbd>
      </div>
      {matchedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-200/80 bg-[#FAF6EC] px-4 py-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
            <Tag size={11} /> Chủ điểm:
          </span>
          {matchedTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => {
                onClose();
                router.push(`/bai-viet?tag=${encodeURIComponent(tag.name)}`);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#DFD0AC] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#FAF1DF] cursor-pointer"
            >
              <span>#{tag.name}</span>
              <span className="text-[10px] text-stone-500">({tag.articleCount})</span>
            </button>
          ))}
        </div>
      )}
      <div className="gs-types" role="tablist" aria-label="Loại kết quả">
        {TYPE_FILTERS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            className={type === t ? 'active' : ''}
            onClick={() => {
              setType(t);
              setCursor(0);
            }}
          >
            {t === CommonFilterOption.ALL ? 'Tất cả' : TYPE_LABELS[t]}
            {entries && <small>{counts.get(t) ?? 0}</small>}
          </button>
        ))}
      </div>
      {trimmedQuery.length >= 2 && (
        <div className="border-b border-[#ecebe5] bg-[#FAF6EC] px-4 py-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push(PUBLIC_ROUTES.SEARCH_QUERY(trimmedQuery));
            }}
            className="inline-flex max-w-full items-center gap-1.5 text-xs font-bold text-[#7A1F24] transition hover:underline cursor-pointer"
          >
            <Search size={13} className="shrink-0" />
            <span className="truncate">
              Xem tất cả kết quả cho “{trimmedQuery}”
            </span>
            <ArrowRight size={13} className="shrink-0" />
          </button>
        </div>
      )}
      <div className="gs-body">
        {!entries ? (
          <div className="gs-empty">
            <Loader2 className="gs-spin" />
            <p>Đang tải dữ liệu tìm kiếm...</p>
          </div>
        ) : results.length ? (
          groups.map((g) => {
            const Icon = TYPE_ICONS[g.type];
            return (
              <section key={g.type} className="gs-group">
                <header>
                  <span>
                    {TYPE_LABELS[g.type]}
                    <small>{g.total}</small>
                  </span>
                  {type === CommonFilterOption.ALL && g.total > g.items.length && (
                    <button
                      type="button"
                      title={`Mở trang kết quả ${TYPE_LABELS[g.type]?.toLowerCase()}`}
                      onClick={() => {
                        onClose();
                        const targetUrl = resolveDedicatedSearchUrl(g.type, trimmedQuery);
                        router.push(targetUrl);
                      }}
                    >
                      Xem toàn bộ {g.total.toLocaleString('vi-VN')} {TYPE_LABELS[g.type]?.toLowerCase()} <ArrowRight size={13} />
                    </button>
                  )}
                </header>
                {g.items.map((item) => {
                  const i = results.indexOf(item);
                  return (
                    <button
                      type="button"
                      className={`gs-result ${i === cursor ? 'active' : ''}`}
                      key={item.id}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => go(item)}
                    >
                      <span className="gs-icon">
                        <Icon />
                      </span>
                      <span>
                        <strong>{item.title}</strong>
                        {item.subtitle && <small>{item.subtitle}</small>}
                      </span>
                      <span className="gs-meta">{item.year}</span>
                    </button>
                  );
                })}
              </section>
            );
          })
        ) : (
          <div className="gs-empty">
            <Search />
            <p>Chưa tìm thấy tư liệu phù hợp</p>
            <small>Thử tên một nhân vật, một thời kỳ hoặc một năm (vd. 938)</small>
          </div>
        )}
      </div>
      <div className="gs-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> di chuyển
        </span>
        <span>
          <kbd>↵</kbd> mở
        </span>
        <span>
          <kbd>Shift</kbd>+<kbd>↵</kbd> trang tìm kiếm
        </span>
        <span>Gõ không dấu cũng được</span>
      </div>
    </motion.div>
  );
}

const SEARCH_TRIGGER_KEY = 'k';

/** Nút tìm kiếm trên Header + hộp thoại tìm toàn cục (Ctrl/⌘ + K ở mọi trang công khai). */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === SEARCH_TRIGGER_KEY) {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === KeyboardKey.ESCAPE) setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen);
    };
  }, []);

  return (
    <>
      <button type="button" className="gs-trigger" onClick={() => setOpen(true)} aria-label="Tìm kiếm (Ctrl+K)">
        <Search size={16} />
        <span>Tìm kiếm...</span>
        <kbd>Ctrl K</kbd>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="gs-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => setOpen(false)}
          >
            {/* Mount mới mỗi lần mở → từ khóa và con trỏ tự reset. */}
            <SearchPanel onClose={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
