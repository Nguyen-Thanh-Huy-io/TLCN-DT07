'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, GitBranch, Loader2, Network, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { ConfirmDialog } from '@/components/common/CommonUi';
import {
  LEARNING_SIDEBAR_ALL_ID,
  LearningSplitWorkspace,
  type LearningSidebarItem,
} from '@/components/hisgo/LearningSplitWorkspace';
import {
  MindmapTemplateType,
  TEMPLATE_OPTIONS,
} from '../constants/mindmap.constants';
import {
  MindmapApiService,
  type MindmapDetail,
  type MindmapSummary,
} from '../services/mindmap.service';
import {
  LEARNING_ROUTES,
  MINDMAP_OPEN_ID_PARAM,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
} from '@/constants/routes';
import { BridgeQueryParam } from '@/services/navigation/ecosystem-bridge.facade';
import { AiCreateMindmapModal } from './AiCreateMindmapModal';
import { MindmapCanvas } from './MindmapCanvas';

export { MINDMAP_OPEN_ID_PARAM };

const DOT_GRID_STYLE: React.CSSProperties = {
  backgroundImage: 'radial-gradient(rgba(122, 31, 36, 0.14) 1px, transparent 1px)',
  backgroundSize: '14px 14px',
};

/** Hình vẽ SVG thu nhỏ minh hoạ trực quan cấu trúc từng mẫu sơ đồ tư duy. */
function TemplateMiniDiagram({ type }: { type: MindmapTemplateType }) {
  if (type === MindmapTemplateType.TREE) {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-full" aria-hidden="true">
        <path d="M60 16 V28 M26 28 H94 M26 28 V38 M60 28 V38 M94 28 V38" stroke="#B8893F" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <rect x="40" y="6" width="40" height="12" rx="4" fill="#7A1F24" />
        <rect x="12" y="38" width="28" height="11" rx="3.5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="46" y="38" width="28" height="11" rx="3.5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="80" y="38" width="28" height="11" rx="3.5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === MindmapTemplateType.FLOW) {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-full" aria-hidden="true">
        <path d="M28 16 C38 16, 40 28, 48 28 M28 40 C38 40, 40 28, 48 28 M72 28 C80 28, 82 16, 92 16 M72 28 C80 28, 82 40, 92 40" stroke="#B8893F" strokeWidth="1.8" fill="none" />
        <rect x="6" y="10" width="22" height="12" rx="3.5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="6" y="34" width="22" height="12" rx="3.5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="46" y="21" width="28" height="14" rx="5" fill="#7A1F24" />
        <rect x="92" y="10" width="22" height="12" rx="3.5" fill="#E6F4EE" stroke="#15803D" strokeWidth="1.2" />
        <rect x="92" y="34" width="22" height="12" rx="3.5" fill="#E6F4EE" stroke="#15803D" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === MindmapTemplateType.DOUBLE_BUBBLE) {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-full" aria-hidden="true">
        <path d="M36 28 L60 15 L84 28 M36 28 L60 41 L84 28 M36 28 L16 18 M84 28 L104 38" stroke="#B8893F" strokeWidth="1.6" fill="none" />
        <circle cx="36" cy="28" r="10" fill="#7A1F24" />
        <circle cx="84" cy="28" r="10" fill="#B8893F" />
        <circle cx="60" cy="15" r="6" fill="#F3E6CC" stroke="#7A1F24" strokeWidth="1.2" />
        <circle cx="60" cy="41" r="6" fill="#F3E6CC" stroke="#7A1F24" strokeWidth="1.2" />
        <circle cx="16" cy="18" r="5" fill="#FFFFFF" stroke="#B8893F" strokeWidth="1.2" />
        <circle cx="104" cy="38" r="5" fill="#FFFFFF" stroke="#B8893F" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === MindmapTemplateType.SPIDER) {
    return (
      <svg viewBox="0 0 120 56" className="h-12 w-full" aria-hidden="true">
        <path d="M60 28 L24 14 M60 28 L24 42 M60 28 L96 14 M60 28 L96 42" stroke="#B8893F" strokeWidth="1.8" fill="none" />
        <ellipse cx="60" cy="28" rx="16" ry="9" fill="#7A1F24" />
        <rect x="10" y="9" width="24" height="10" rx="5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="10" y="37" width="24" height="10" rx="5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="86" y="9" width="24" height="10" rx="5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
        <rect x="86" y="37" width="24" height="10" rx="5" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 56" className="h-12 w-full" aria-hidden="true">
      <path d="M44 28 C34 28, 30 16, 20 16 M44 28 C34 28, 30 40, 20 40 M76 28 C86 28, 90 16, 100 16 M76 28 C86 28, 90 40, 100 40" stroke="#B8893F" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <rect x="44" y="20" width="32" height="16" rx="6" fill="#7A1F24" />
      <rect x="6" y="11" width="18" height="10" rx="3" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
      <rect x="6" y="35" width="18" height="10" rx="3" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
      <rect x="96" y="11" width="18" height="10" rx="3" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
      <rect x="96" y="35" width="18" height="10" rx="3" fill="#F3E6CC" stroke="#B8893F" strokeWidth="1.2" />
    </svg>
  );
}

/** Khung skeleton tức thì cho Studio khi mở thẳng `?mindmapId=...` hoặc tạo nhanh bằng AI, tránh chớp màn Thư viện. */
function MindmapStudioLoadingSkeleton({ isAiCreating = false }: { isAiCreating?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="overflow-hidden rounded-2xl border border-[var(--border,#E2D5B8)] bg-[#FFFDF8] shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border,#E2D5B8)]/80 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-20 animate-pulse rounded-lg bg-[#EFE3C7]" />
          <div className="h-5 w-48 animate-pulse rounded-md bg-[#E8DCC2]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-24 animate-pulse rounded-lg bg-[#F5EEDC]" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-[#EFE3C7]" />
        </div>
      </div>

      <div
        style={DOT_GRID_STYLE}
        className="relative flex min-h-[540px] flex-col items-center justify-center gap-6 bg-[#FAF6EA] p-6"
      >
        <div className="flex flex-wrap items-center justify-center gap-5 opacity-70" aria-hidden="true">
          <div className="h-14 w-36 animate-pulse rounded-xl border border-[#DFD1B8] bg-white shadow-2xs" />
          <div className="hidden h-0.5 w-10 bg-[#D4AE67]/70 sm:block" />
          <div className="h-16 w-44 animate-pulse rounded-xl border-2 border-[#7A1F24]/25 bg-white shadow-xs" />
          <div className="hidden h-0.5 w-10 bg-[#D4AE67]/70 sm:block" />
          <div className="h-14 w-36 animate-pulse rounded-xl border border-[#DFD1B8] bg-white shadow-2xs" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AE67]/60 bg-white/95 px-4 py-2 text-xs font-bold text-[#7A1F24] shadow-sm">
          <Loader2 size={14} className="animate-spin text-[#B8893F]" />
          <span>{isAiCreating ? 'Đang khởi tạo Sơ đồ tư duy AI...' : 'Đang mở Sơ đồ tư duy...'}</span>
        </div>
      </div>
    </div>
  );
}

/** Tab "Sơ đồ tư duy" trên trang /tai-khoan: danh sách, tạo theo mẫu và mở Studio (có hộp thoại AI nổi song song ngay trên Canvas). */
export function MindmapsSection({ onCountChange }: { onCountChange?: (count: number) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoOpenedIdRef = useRef<string | null>(null);
  const autoCreatedPromptRef = useRef<string | null>(null);
  const [mindmaps, setMindmaps] = useState<MindmapSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeMindmap, setActiveMindmap] = useState<MindmapDetail | null>(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [showAiCreate, setShowAiCreate] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const reloadList = useCallback(async () => {
    try {
      const list = await MindmapApiService.list();
      setMindmaps(list);
      onCountChange?.(list.length);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách sơ đồ tư duy.'));
    }
  }, [onCountChange]);

  useEffect(() => {
    let alive = true;
    MindmapApiService.list()
      .then((list) => {
        if (!alive) return;
        setMindmaps(list);
        onCountChange?.(list.length);
      })
      .catch((err) => {
        if (alive) setError(extractErrorMessage(err, 'Không tải được danh sách sơ đồ tư duy.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [onCountChange]);

  const syncMindmapUrl = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      next.delete(BridgeQueryParam.AI_PROMPT);
      next.set(PRACTICE_WORKSPACE_TAB_PARAM, PracticeWorkspaceTab.MINDMAPS);
      if (id) next.set(MINDMAP_OPEN_ID_PARAM, id);
      else next.delete(MINDMAP_OPEN_ID_PARAM);
      const qs = next.toString();
      router.replace(qs ? `${LEARNING_ROUTES.PRACTICE}?${qs}` : LEARNING_ROUTES.MINDMAPS, {
        scroll: false,
      });
    },
    [router, searchParams],
  );

  const openMindmap = useCallback(
    async (id: string) => {
      setOpeningId(id);
      setError(null);
      try {
        const detail = await MindmapApiService.get(id);
        setActiveMindmap(detail);
        autoOpenedIdRef.current = id;
        syncMindmapUrl(id);
      } catch (err) {
        setError(extractErrorMessage(err, 'Không mở được sơ đồ này.'));
      } finally {
        setOpeningId(null);
      }
    },
    [syncMindmapUrl],
  );

  useEffect(() => {
    const requestedId = searchParams.get(MINDMAP_OPEN_ID_PARAM);
    if (requestedId && autoOpenedIdRef.current !== requestedId) {
      autoOpenedIdRef.current = requestedId;
      void Promise.resolve().then(() => openMindmap(requestedId));
      return;
    }

    const aiPrompt = searchParams.get(BridgeQueryParam.AI_PROMPT)?.trim();
    if (!aiPrompt || autoCreatedPromptRef.current === aiPrompt) return;
    autoCreatedPromptRef.current = aiPrompt;
    void MindmapApiService.create({
      title: aiPrompt.slice(0, 140),
      template: MindmapTemplateType.TREE,
    })
      .then((created) => {
        setPendingAiPrompt(aiPrompt);
        setActiveMindmap(created);
        autoOpenedIdRef.current = created.id;
        syncMindmapUrl(created.id);
        void reloadList();
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Không khởi tạo được sơ đồ tư duy AI.'));
      });
  }, [openMindmap, reloadList, searchParams, syncMindmapUrl]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const created = await MindmapApiService.create({
        title: title.trim() || 'Chủ đề mới',
        template: MindmapTemplateType.BLANK,
      });
      setTitle('');
      setPendingAiPrompt(null);
      setActiveMindmap(created);
      autoOpenedIdRef.current = created.id;
      syncMindmapUrl(created.id);
      appToast.success('Tạo sơ đồ tư duy thành công', `Đã tạo "${created.title}" và mở không gian Studio.`);
      await reloadList();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tạo được sơ đồ mới.'));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (id: string) => {
    setPendingDeleteId(id);
  };

  const confirmDeleteMindmap = async () => {
    const id = pendingDeleteId;
    if (!id) return;
    try {
      await MindmapApiService.remove(id);
      appToast.success('Đã xoá sơ đồ tư duy');
      await reloadList();
    } catch (err) {
      const msg = extractErrorMessage(err, 'Không xoá được sơ đồ.');
      setError(msg);
      appToast.error('Xoá sơ đồ thất bại', msg);
    }
  };

  if (activeMindmap) {
    return (
      <MindmapCanvas
        initialMindmap={activeMindmap}
        initialAiPrompt={pendingAiPrompt}
        onBack={() => {
          setActiveMindmap(null);
          setPendingAiPrompt(null);
          autoOpenedIdRef.current = null;
          router.replace(LEARNING_ROUTES.MINDMAPS, {
            scroll: false,
          });
          void reloadList();
        }}
      />
    );
  }

  const requestedId = searchParams.get(MINDMAP_OPEN_ID_PARAM)?.trim() || null;
  const requestedAiPrompt = searchParams.get(BridgeQueryParam.AI_PROMPT)?.trim() || null;
  const isOpeningStudio =
    !activeMindmap && !error && Boolean(openingId || requestedId || requestedAiPrompt);

  if (isOpeningStudio) {
    return (
      <MindmapStudioLoadingSkeleton isAiCreating={Boolean(requestedAiPrompt && !requestedId)} />
    );
  }

  const totalMindmapNodes = mindmaps.reduce((s, m) => s + m.nodeCount, 0);
  const totalMindmapEdges = mindmaps.reduce((s, m) => s + m.edgeCount, 0);
  const mindmapSidebarItems: LearningSidebarItem[] = [
    {
      id: LEARNING_SIDEBAR_ALL_ID,
      indexLabel: '00',
      title: 'Tất cả sơ đồ của tôi',
      subtitle: `${mindmaps.length} sơ đồ · ${totalMindmapNodes} nút`,
    },
    ...mindmaps.map((mm, idx) => ({
      id: mm.id,
      indexLabel: String(idx + 1).padStart(2, '0'),
      title: mm.title,
      subtitle: `${mm.nodeCount} nút · ${mm.edgeCount} nhánh`,
    })),
  ];

  const handleSelectSidebarMindmap = (id: string) => {
    if (id === LEARNING_SIDEBAR_ALL_ID) return;
    void openMindmap(id);
  };

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase('vi');
  const filteredMindmaps = normalizedSearch
    ? mindmaps.filter((mm) =>
        `${mm.title} ${mm.periodLabel ?? ''}`.toLocaleLowerCase('vi').includes(normalizedSearch),
      )
    : mindmaps;

  return (
    <div id="so-do-tu-duy" className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {error}
        </p>
      )}

      <LearningSplitWorkspace
        sidebarEyebrow="Sơ đồ tư duy Studio"
        sidebarTitle="Chọn sơ đồ"
        sidebarSubtitle={`${mindmaps.length} sơ đồ đã lưu`}
        sidebarItems={mindmapSidebarItems}
        activeSidebarId="all"
        onSelectSidebar={handleSelectSidebarMindmap}
        stageEyebrow="KHÔNG GIAN HỆ THỐNG HÓA TRI THỨC"
        kpiStats={[
          { value: `${mindmaps.length}`, label: 'sơ đồ' },
          { value: `${totalMindmapNodes}`, label: 'nút kiến thức' },
          { value: `${totalMindmapEdges}`, label: 'nhánh nối' },
        ]}
        heroBanner={
          mindmaps.length > 0
            ? {
                title: `Tiếp tục với: ${mindmaps[0].title}`,
                description:
                  'Mở ngay sơ đồ gần nhất trong Studio để vẽ tiếp nhánh, dùng AI gợi ý mở rộng hoặc luyện Active Recall.',
                ctaLabel: 'Mở Studio',
                onCtaClick: () => void openMindmap(mindmaps[0].id),
              }
            : null
        }
      >
      <div className="space-y-6">

      {/* 1. Thanh khởi tạo nhanh Studio gọn gàng nhường chỗ cho Thư viện sơ đồ */}
      <section className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-[#FFFDF8] p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8893F]">
              Khởi tạo nhanh Studio
            </span>
            <span className="hidden text-[#DFD1B8] sm:inline" aria-hidden="true">·</span>
            <h2 className="font-[family-name:var(--font-heading)] text-sm font-extrabold text-[var(--text-body,#2D1A10)]">
              Tạo sơ đồ tư duy mới
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAiCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AE67] bg-[#FFF9EC] px-3.5 py-1.5 text-[11px] font-bold text-[#7A1F24] shadow-2xs transition-[background-color,transform] hover:bg-[#F5EEDC] active:scale-[0.98] cursor-pointer"
          >
            <Sparkles size={12} className="text-[#B8893F]" />
            <span>Tạo sơ đồ bằng AI</span>
          </button>
        </div>

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="flex flex-wrap items-center gap-2.5 text-xs"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Đặt tên sơ đồ trống (VD: Kháng chiến chống Nguyên – Mông)…"
            maxLength={150}
            className="min-w-[220px] flex-1 rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3.5 py-2 font-medium outline-none focus:border-[var(--gold,#B8893F)]"
          />
          {title && (
            <button
              type="button"
              onClick={() => setTitle('')}
              className="rounded-xl px-3 py-2 font-semibold text-stone-600 hover:bg-[#FAF5EA] cursor-pointer"
            >
              Xoá tên
            </button>
          )}
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-4 py-2 font-bold text-white shadow-xs transition-[filter,transform] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            Tạo & Mở Studio
          </button>
        </form>
      </section>

      {/* 2. Danh sách sơ đồ đã lưu với khung Mini Canvas Preview */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[var(--text-body,#2D1A10)]">
            Thư viện sơ đồ của bạn (
            {normalizedSearch ? `${filteredMindmaps.length}/${mindmaps.length}` : mindmaps.length})
          </h2>

          {mindmaps.length > 0 && (
            <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6E5D4C]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh tên sơ đồ hoặc thời kỳ..."
                aria-label="Tìm nhanh sơ đồ tư duy"
                className="min-h-[40px] w-full rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] py-1.5 pr-9 pl-9 text-xs text-[#2D1A10] placeholder:text-[#6E5D4C] focus:border-[#7A1F24] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm sơ đồ"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#6E5D4C] hover:bg-[#EAE0CC]"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-52 animate-pulse rounded-2xl border border-[var(--border,#E2D5B8)] bg-white/70" />
            ))}
          </div>
        ) : mindmaps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border,#E2D5B8)] bg-white/70 p-12 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EFE3C7] text-[#7A1F24]">
              <Network size={26} />
            </div>
            <h3 className="mt-4 font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--text-body,#2D1A10)]">
              Chưa có sơ đồ tư duy nào
            </h3>
            <p className="mt-1 mx-auto max-w-md text-xs text-[var(--text-muted,#7A6B57)]">
              Nhập chủ đề phía trên và bấm <strong>Tạo & Mở Studio</strong> để bắt đầu phác thảo, hoặc dùng <strong>Tạo sơ đồ bằng AI</strong>.
            </p>
          </div>
        ) : filteredMindmaps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border,#E2D5B8)] bg-white/70 p-10 text-center">
            <p className="text-sm font-bold text-[var(--text-body,#2D1A10)]">
              Không tìm thấy sơ đồ nào khớp với “{searchQuery.trim()}”.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] px-3.5 py-2 text-xs font-bold text-[#7A1F24] hover:bg-[#F2E7CF]"
            >
              Xóa tìm kiếm
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMindmaps.map((mm) => {
              const tplLabel = TEMPLATE_OPTIONS.find((t) => t.type === mm.template)?.label ?? mm.template;
              return (
                <article
                  key={mm.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border,#E2D5B8)] bg-white shadow-xs transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[var(--gold,#B8893F)] hover:shadow-md active:scale-[0.99]"
                >
                  {/* Khung xem trước nền lưới chấm dot-grid */}
                  <div
                    style={DOT_GRID_STYLE}
                    className="relative flex items-center justify-center border-b border-[var(--border,#E2D5B8)]/70 bg-[#FAF6EA] px-5 py-5"
                  >
                    <div className="w-36 opacity-90 transition-transform duration-300 group-hover:scale-105">
                      <TemplateMiniDiagram type={mm.template} />
                    </div>
                    <span className="absolute left-3 top-3 rounded-full border border-[var(--border,#E2D5B8)] bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#7A1F24] shadow-2xs">
                      {tplLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDelete(mm.id)}
                      aria-label="Xoá sơ đồ"
                      className="absolute right-2.5 top-2.5 rounded-lg bg-white/85 p-1.5 text-[var(--text-muted,#7A6B57)] opacity-75 transition hover:bg-rose-50 hover:text-rose-700 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="font-[family-name:var(--font-heading)] text-base font-bold text-[var(--text-body,#2D1A10)] line-clamp-2 leading-snug">
                        {mm.title}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted,#7A6B57)]">
                        {mm.periodLabel && (
                          <span className="rounded bg-[#F5EEDC] px-2 py-0.5 font-semibold text-[#5C4E3C]">
                            {mm.periodLabel}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <GitBranch size={11} className="text-[#B8893F]" />
                          {mm.nodeCount} nút · {mm.edgeCount} nhánh
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border,#E2D5B8)]/50 pt-3">
                      <span className="text-[11px] text-[var(--text-muted,#7A6B57)]">
                        {new Date(mm.updatedAt).toLocaleDateString('vi-VN')}
                      </span>
                      <button
                        type="button"
                        disabled={openingId === mm.id}
                        onClick={() => void openMindmap(mm.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
                      >
                        {openingId === mm.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <>
                            <span>Mở Studio</span>
                            <ArrowRight size={12} />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      </div>
      </LearningSplitWorkspace>

      {showAiCreate && (
        <AiCreateMindmapModal
          onCreated={(created) => {
            setShowAiCreate(false);
            setPendingAiPrompt(null);
            setActiveMindmap(created);
            autoOpenedIdRef.current = created.id;
            syncMindmapUrl(created.id);
            void reloadList();
          }}
          onClose={() => setShowAiCreate(false)}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteId)}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={() => void confirmDeleteMindmap()}
        title="Xoá sơ đồ tư duy"
        message="Bạn có chắc chắn muốn xoá sơ đồ tư duy này không?"
        confirmLabel="Xoá sơ đồ"
        tone="danger"
      />
    </div>
  );
}
