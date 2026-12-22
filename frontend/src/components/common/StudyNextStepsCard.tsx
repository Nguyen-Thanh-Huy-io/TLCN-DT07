'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  HelpCircle,
  Layers,
  MessageCircle,
  MessageSquarePlus,
  Network,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';

const SOURCE_KIND_ARTICLE = 'article';

export enum StudyNextStepsVariant {
  FULL = 'full',
  COMPACT = 'compact',
  SIDEBAR = 'sidebar',
}

interface StudyActionItem {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  iconBoxClass: string;
  href?: string;
  onClick?: () => void;
}

export interface StudyNextStepsCardProps {
  /** Tên bài viết hoặc bài học đang đọc. */
  title: string;
  /** Đường dẫn nội bộ của trang hiện tại (VD: `/bai-viet/chien-thang-bach-dang`). */
  currentPath: string;
  /** Id chủ đề lịch sử để nối sang Đề luyện tập & Chương trình học. */
  topicId?: string | null;
  /** Đường dẫn giai đoạn trên Dòng thời gian (nếu có). */
  periodHref?: string | null;
  /** Tên giai đoạn hiển thị kèm. */
  periodName?: string | null;
  /** Thẻ gợi ý khi mở hộp đặt câu hỏi Cộng đồng. */
  primaryTag?: string | null;
  /** Đang đặt ở cuối Bài học (`lesson`) hay trang đọc Bài viết tư liệu (`article`). */
  sourceKind: 'article' | 'lesson';
  /** `full` (lưới 6 thẻ lớn), `compact` (thanh pill ngang) hoặc `sidebar` (cột phải dọc sticky). */
  variant?: StudyNextStepsVariant;
  /** Trạng thái thu gọn điều khiển từ component cha (dùng cho cột phải `3rem`). */
  collapsed?: boolean;
  /** Callback bật/tắt thu gọn từ component cha. */
  onToggleCollapse?: () => void;
}

function buildStudyActionItems(params: {
  title: string;
  currentPath: string;
  topicId?: string | null;
  primaryTag?: string | null;
  sourceKind: 'article' | 'lesson';
  isAuthenticated: boolean;
  onAskAi: () => void;
}): StudyActionItem[] {
  const {
    title,
    currentPath,
    topicId,
    primaryTag,
    sourceKind,
    isAuthenticated,
    onAskAi,
  } = params;

  const secondAction: StudyActionItem =
    sourceKind === SOURCE_KIND_ARTICLE
      ? {
          key: 'curriculum',
          label: 'Bài học chính khoá',
          description: 'Mở lộ trình & bài giảng sư phạm cùng chủ đề',
          icon: BookOpen,
          iconBoxClass: 'bg-amber-500/12 text-[#8A5A19]',
          href: EcosystemBridgeFacade.curriculumByTopic(topicId),
        }
      : {
          key: 'canvas',
          label: 'Bản đồ Khái niệm AI',
          description: 'Mở rộng mạng lưới sự kiện & nhân vật liên đới',
          icon: Sparkles,
          iconBoxClass: 'bg-amber-500/12 text-[#8A5A19]',
          href: EcosystemBridgeFacade.conceptCanvas(title),
        };

  return [
    {
      key: 'practice',
      label: 'Luyện đề kiểm tra',
      description: 'Làm trắc nghiệm củng cố chủ đề vừa đọc',
      icon: HelpCircle,
      iconBoxClass: 'bg-[#7A1F24]/10 text-[#7A1F24]',
      href: EcosystemBridgeFacade.practiceByTopic(topicId, currentPath),
    },
    secondAction,
    {
      key: 'mindmap',
      label: 'Dựng Sơ đồ tư duy AI',
      description: 'Hệ thống hoá nhánh ý chính & tự kiểm tra Active Recall',
      icon: Network,
      iconBoxClass: 'bg-indigo-500/10 text-indigo-800',
      href: EcosystemBridgeFacade.mindmapAiCreate(title, isAuthenticated),
    },
    {
      key: 'flashcard',
      label: 'Tạo bộ thẻ Flashcard SM-2',
      description: 'Biên soạn thẻ câu hỏi ôn tập lặp lại ngắt quãng',
      icon: Layers,
      iconBoxClass: 'bg-emerald-500/10 text-emerald-800',
      href: EcosystemBridgeFacade.flashcardAiCreate(
        { topic: title },
        isAuthenticated,
      ),
    },
    {
      key: 'ai',
      label: 'Hỏi sâu cùng Sử Gia AI',
      description: 'Giải thích nguyên nhân, ý nghĩa từ kho sử liệu RAG',
      icon: MessageCircle,
      iconBoxClass: 'bg-[#7A1F24]/10 text-[#7A1F24]',
      onClick: onAskAi,
    },
    {
      key: 'community',
      label: 'Đem lên hỏi Cộng đồng',
      description: 'Đặt câu hỏi thảo luận kèm thẻ dẫn chiếu bài này',
      icon: MessageSquarePlus,
      iconBoxClass: 'bg-stone-500/10 text-stone-700',
      href: EcosystemBridgeFacade.communityAsk(
        {
          askTitle: `Thảo luận về: ${title}`,
          refTitle: title,
          refHref: currentPath,
          tag: primaryTag,
        },
        isAuthenticated,
      ),
    },
  ];
}

function StudyActionControl({
  item,
  variant,
}: {
  item: StudyActionItem;
  variant: StudyNextStepsVariant;
}) {
  const Icon = item.icon;
  const isCompact = variant === StudyNextStepsVariant.COMPACT;
  const isSidebar = variant === StudyNextStepsVariant.SIDEBAR;

  const className = isCompact
    ? 'group inline-flex items-center gap-1.5 rounded-full border border-[#E2D5B8] bg-white px-3 py-1.5 font-sans text-xs font-bold leading-snug text-[#2D1A10] shadow-2xs transition hover:border-[#7A1F24] hover:text-[#7A1F24] cursor-pointer'
    : isSidebar
      ? 'group flex w-full items-center gap-2.5 rounded-xl border border-[#E2D5B8] bg-white px-2.5 py-2 text-left font-sans text-xs font-bold leading-snug text-[#2D1A10] transition hover:border-[#7A1F24] hover:bg-[#FFFBF2] hover:shadow-2xs cursor-pointer'
      : 'group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 text-left font-sans text-xs font-bold leading-snug transition hover:border-[#7A1F24] hover:shadow-xs cursor-pointer';

  const content = isCompact ? (
    <>
      <span
        className={`grid size-5 shrink-0 place-items-center rounded-full ${item.iconBoxClass}`}
      >
        <Icon size={12} />
      </span>
      <span className="whitespace-nowrap">{item.label}</span>
    </>
  ) : isSidebar ? (
    <>
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-lg ${item.iconBoxClass}`}
      >
        <Icon size={14} />
      </span>
      <span className="min-w-0 flex-1 truncate font-sans text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
        {item.label}
      </span>
    </>
  ) : (
    <>
      <span
        className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${item.iconBoxClass}`}
      >
        <Icon size={16} />
      </span>
      <span className="min-w-0">
        <strong className="block font-sans text-xs font-bold leading-snug text-[#2D1A10] group-hover:text-[#7A1F24]">
          {item.label}
        </strong>
        <small className="mt-0.5 block text-[11.5px] font-normal leading-snug text-[#6E5D4B]">
          {item.description}
        </small>
      </span>
    </>
  );

  if (item.href) {
    return (
      <Link
        href={item.href}
        title={isCompact || isSidebar ? item.description : undefined}
        className={className}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={item.onClick}
      title={isCompact || isSidebar ? item.description : undefined}
      className={className}
    >
      {content}
    </button>
  );
}

function StudySidebarPanel({
  actions,
  periodHref,
  periodName,
  isCollapsed,
  controlled,
  onToggle,
}: {
  actions: StudyActionItem[];
  periodHref?: string | null;
  periodName?: string | null;
  isCollapsed: boolean;
  controlled: boolean;
  onToggle: () => void;
}) {
  if (isCollapsed && controlled) {
    return (
      <section
        aria-label="Bước học tiếp theo"
        data-study-next-steps="true"
        className="print:hidden"
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded="false"
          aria-label="Mở rộng bước học tiếp theo"
          title="Mở rộng Bước học tiếp theo"
          className="flex h-44 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA]/95 text-xs font-bold text-[#7A6B57] shadow-2xs transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
        >
          <ChevronLeft size={16} />
          <span className="[writing-mode:vertical-rl] tracking-wider">
            BƯỚC HỌC
          </span>
        </button>
      </section>
    );
  }

  const toggleIcon = controlled ? (
    <ChevronRight size={14} />
  ) : isCollapsed ? (
    <ChevronDown size={14} />
  ) : (
    <ChevronUp size={14} />
  );

  return (
    <section
      aria-label="Bước học tiếp theo"
      data-study-next-steps="true"
      className="rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA]/95 p-3.5 shadow-2xs print:hidden"
    >
      <div
        className={`flex items-start justify-between gap-2 ${
          isCollapsed ? '' : 'border-b border-[#E2D5B8]/80 pb-2.5'
        }`}
      >
        <div className="min-w-0">
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#8A5A19]">
            BƯỚC HỌC TIẾP THEO
          </span>
          <h3 className="mt-0.5 font-[family-name:var(--font-heading)] text-sm font-bold text-[#2D1A10]">
            Khép kín kiến thức
          </h3>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!isCollapsed}
          aria-label={
            isCollapsed
              ? 'Mở rộng bước học tiếp theo'
              : 'Thu gọn bước học tiếp theo'
          }
          title={
            isCollapsed ? 'Mở rộng' : controlled ? 'Thu gọn sang mép phải' : 'Thu gọn'
          }
          className="mt-0.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-[#E2D5B8] bg-white text-[#7A6B57] transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
        >
          {toggleIcon}
        </button>
      </div>
      {!isCollapsed && (
        <>
          {periodHref && periodName && (
            <Link
              href={periodHref}
              title={`Giai đoạn: ${periodName}`}
              className="mt-2.5 inline-flex w-fit max-w-full items-center gap-1 rounded-full border border-[#D8C8AA] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F6E9EA]"
            >
              <Compass size={12} className="shrink-0" />
              <span className="truncate">Giai đoạn: {periodName}</span>
            </Link>
          )}
          <div className="mt-2.5 flex flex-col gap-1.5">
            {actions.map((item) => (
              <StudyActionControl
                key={item.key}
                item={item}
                variant={StudyNextStepsVariant.SIDEBAR}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function StudyNextStepsCard({
  title,
  currentPath,
  topicId,
  periodHref,
  periodName,
  primaryTag,
  sourceKind,
  variant = StudyNextStepsVariant.FULL,
  collapsed,
  onToggleCollapse,
}: StudyNextStepsCardProps) {
  const user = useAuthSession();
  const isAuthenticated = Boolean(user?.id);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const isSidebarCollapsed = collapsed ?? sidebarCollapsed;
  const handleToggleSidebar =
    onToggleCollapse ?? (() => setSidebarCollapsed((v) => !v));

  const actions = buildStudyActionItems({
    title,
    currentPath,
    topicId,
    primaryTag,
    sourceKind,
    isAuthenticated,
    onAskAi: () => {
      EcosystemBridgeFacade.openAiAssistant(
        `Hãy tóm tắt các ý cốt lõi, nguyên nhân - hệ quả và ý nghĩa lịch sử quan trọng cần nhớ của "${title}".`,
      );
    },
  });

  if (variant === StudyNextStepsVariant.SIDEBAR) {
    return (
      <StudySidebarPanel
        actions={actions}
        periodHref={periodHref}
        periodName={periodName}
        isCollapsed={isSidebarCollapsed}
        controlled={Boolean(onToggleCollapse)}
        onToggle={handleToggleSidebar}
      />
    );
  }

  if (variant === StudyNextStepsVariant.COMPACT) {
    return (
      <section
        aria-label="Bước học tiếp theo"
        data-study-next-steps="true"
        className="mb-6 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA]/90 px-4 py-3.5 shadow-2xs print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8A5A19]">
            BƯỚC HỌC TIẾP THEO · KHÉP KÍN KIẾN THỨC
          </span>
          {periodHref && periodName && (
            <Link
              href={periodHref}
              className="inline-flex items-center gap-1 rounded-full border border-[#D8C8AA] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F6E9EA]"
            >
              <Compass size={12} />
              <span>Giai đoạn: {periodName}</span>
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions.map((item) => (
            <StudyActionControl key={item.key} item={item} variant={variant} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Bước học tiếp theo"
      data-study-next-steps="true"
      className="my-10 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-2xs print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D5B8]/80 pb-3.5">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8A5A19]">
            BƯỚC HỌC TIẾP THEO · KHÉP KÍN KIẾN THỨC
          </span>
          <h3 className="mt-0.5 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10]">
            Chuyển hoá nội dung vừa đọc thành trí nhớ dài hạn
          </h3>
        </div>
        {periodHref && periodName && (
          <Link
            href={periodHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8C8AA] bg-white px-3 py-1 text-xs font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F6E9EA]"
          >
            <Compass size={13} />
            <span>Giai đoạn: {periodName}</span>
          </Link>
        )}
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map((item) => (
          <StudyActionControl key={item.key} item={item} variant={variant} />
        ))}
      </div>
    </section>
  );
}
