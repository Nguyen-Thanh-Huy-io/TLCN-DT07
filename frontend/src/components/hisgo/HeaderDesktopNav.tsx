'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Compass, Sparkles, BookOpen } from 'lucide-react';
import {
  NAVIGATION_PILLARS,
  isLearningActive,
  isTimelineActive,
  isCommunityActive,
  isExploreActive,
} from './header-navigation.config';
import {
  EXPLORE_STATIC_ROUTES,
  EXPLORE_STATIC_LABELS,
  type ResolvedExploreCategory,
} from './category-navigation.facade';
import { KeyboardKey, NavigationPillarId } from '@/constants/enums';

enum DesktopNavMenu {
  LEARNING = 'LEARNING',
  EXPLORE = 'EXPLORE',
  COMMUNITY = 'COMMUNITY',
}

enum DesktopHoverSlot {
  LEARNING = 'LEARNING',
  TIMELINE = 'TIMELINE',
  EXPLORE = 'EXPLORE',
  COMMUNITY = 'COMMUNITY',
}

const DROPDOWN_PANEL_BASE_CLS =
  'rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] shadow-[0_18px_40px_rgba(32,6,10,0.22)] z-50 text-sm origin-top';
const NAV_TRIGGER_BASE_CLS =
  'relative flex items-center gap-1 px-3.5 py-1.5 rounded-full text-sm font-medium font-[family-name:var(--font-body)] whitespace-nowrap transition-colors duration-200 cursor-pointer';
const NAV_TRIGGER_ACTIVE_TEXT_CLS = 'text-[#FFF6E3] font-semibold';
const NAV_TRIGGER_IDLE_TEXT_CLS = 'text-[#F5EEDC]/85 hover:text-[#FFF6E3]';
const DROPDOWN_LINK_CLS =
  'group flex items-start gap-3 rounded-xl p-2.5 transition-colors duration-150 hover:bg-[#F0E6CF]';
const DROPDOWN_ICON_BOX_CLS =
  'mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#EFE3C7] text-[#7A1F24] transition-transform duration-200 group-hover:scale-105';
const CHEVRON_TRANSITION_CLS = 'transition-transform duration-200';
const CHEVRON_ROTATE_CLS = 'rotate-180';

const PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

const INSTANT_TRANSITION = { duration: 0.01 };

const DROPDOWN_EASE = [0.22, 1, 0.36, 1] as const;

function NavPillBackdrop({
  active,
  hovered,
  reducedMotion,
}: {
  active: boolean;
  hovered: boolean;
  reducedMotion: boolean;
}) {
  const transition = reducedMotion ? INSTANT_TRANSITION : PILL_SPRING;

  return (
    <>
      {hovered && !active && (
        <motion.span
          layoutId="hisgo-nav-hover-pill"
          transition={transition}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-white/12"
        />
      )}
      {active && (
        <motion.span
          layoutId="hisgo-nav-active-pill"
          transition={transition}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-white/20 border border-[#D4AE67]/45 shadow-[inset_0_1px_0_rgba(255,246,227,0.22)]"
        />
      )}
    </>
  );
}

function DropdownMotionPanel({
  open,
  className,
  reducedMotion,
  children,
}: {
  open: boolean;
  className: string;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
          transition={
            reducedMotion
              ? { duration: 0.08 }
              : { duration: 0.18, ease: DROPDOWN_EASE }
          }
          className={className}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface HeaderDesktopNavProps {
  dynamicCategories: ResolvedExploreCategory[];
  onDropdownOpenChange?: (open: boolean) => void;
}

export function HeaderDesktopNav({
  dynamicCategories,
  onDropdownOpenChange,
}: HeaderDesktopNavProps) {
  const pathname = usePathname();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [openMenu, setOpenMenu] = useState<DesktopNavMenu | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<DesktopHoverSlot | null>(null);

  const navRef = useRef<HTMLElement>(null);

  const closeAll = () => setOpenMenu(null);
  const toggleMenu = (target: DesktopNavMenu) =>
    setOpenMenu((prev) => (prev === target ? null : target));

  useEffect(() => {
    onDropdownOpenChange?.(openMenu !== null);
  }, [openMenu, onDropdownOpenChange]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        closeAll();
      }
    };

    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const learningPillar = NAVIGATION_PILLARS.find((p) => p.id === NavigationPillarId.LEARNING);
  const communityPillar = NAVIGATION_PILLARS.find((p) => p.id === NavigationPillarId.COMMUNITY);
  const timelinePillar = NAVIGATION_PILLARS.find((p) => p.id === NavigationPillarId.TIMELINE);

  const learningActive = isLearningActive(pathname);
  const timelineActive = isTimelineActive(pathname);
  const exploreRouteActive = isExploreActive(pathname);
  const communityActive = isCommunityActive(pathname);

  const learningOpen = openMenu === DesktopNavMenu.LEARNING;
  const exploreOpen = openMenu === DesktopNavMenu.EXPLORE;
  const communityOpen = openMenu === DesktopNavMenu.COMMUNITY;

  return (
    <nav
      ref={navRef}
      onMouseLeave={() => setHoveredSlot(null)}
      className="hidden xl:flex items-center gap-1 2xl:gap-1.5 p-1 rounded-full bg-black/20 border border-[#D4AE67]/25 backdrop-blur-sm shadow-[inset_0_1px_1px_rgba(255,246,227,0.08)]"
      aria-label="Thanh điều hướng chính"
    >
      {/* 1. Trụ cột: Học tập (Dropdown) */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredSlot(DesktopHoverSlot.LEARNING)}
      >
        <button
          type="button"
          aria-expanded={learningOpen}
          onClick={() => toggleMenu(DesktopNavMenu.LEARNING)}
          className={`${NAV_TRIGGER_BASE_CLS} ${
            learningActive ? NAV_TRIGGER_ACTIVE_TEXT_CLS : NAV_TRIGGER_IDLE_TEXT_CLS
          }`}
        >
          <NavPillBackdrop
            active={learningActive}
            hovered={hoveredSlot === DesktopHoverSlot.LEARNING}
            reducedMotion={shouldReduceMotion}
          />
          <span className="relative z-10">{learningPillar?.label ?? 'Học tập'}</span>
          <ChevronDown
            size={14}
            className={`relative z-10 ${CHEVRON_TRANSITION_CLS} ${
              learningOpen ? CHEVRON_ROTATE_CLS : ''
            }`}
          />
        </button>

        <DropdownMotionPanel
          open={learningOpen}
          reducedMotion={shouldReduceMotion}
          className={`absolute left-0 mt-2.5 w-72 p-2 ${DROPDOWN_PANEL_BASE_CLS}`}
        >
          <div className="space-y-1">
            {learningPillar?.subItems?.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={closeAll}
                  className={DROPDOWN_LINK_CLS}
                >
                  <div className={DROPDOWN_ICON_BOX_CLS}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <strong className="text-xs font-bold text-[var(--ink,#14233F)]">
                        {item.label}
                      </strong>
                      {item.badge && (
                        <span className="rounded bg-[#7A1F24]/10 px-1.5 py-0.2 text-[9px] font-bold text-[#7A1F24]">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="block text-[11px] text-[var(--text-muted,#7A6B57)] leading-tight mt-0.5">
                      {item.description}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </DropdownMotionPanel>
      </div>

      {/* 2. Trụ cột: Dòng thời gian */}
      {timelinePillar?.href && (
        <Link
          href={timelinePillar.href}
          onClick={closeAll}
          onMouseEnter={() => setHoveredSlot(DesktopHoverSlot.TIMELINE)}
          className={`${NAV_TRIGGER_BASE_CLS} ${
            timelineActive ? NAV_TRIGGER_ACTIVE_TEXT_CLS : NAV_TRIGGER_IDLE_TEXT_CLS
          }`}
        >
          <NavPillBackdrop
            active={timelineActive}
            hovered={hoveredSlot === DesktopHoverSlot.TIMELINE}
            reducedMotion={shouldReduceMotion}
          />
          <span className="relative z-10">{timelinePillar.label}</span>
        </Link>
      )}

      {/* 3. Trụ cột: Khám phá tri thức (Dropdown) */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredSlot(DesktopHoverSlot.EXPLORE)}
      >
        <button
          type="button"
          aria-expanded={exploreOpen}
          onClick={() => toggleMenu(DesktopNavMenu.EXPLORE)}
          className={`${NAV_TRIGGER_BASE_CLS} ${
            exploreRouteActive ? NAV_TRIGGER_ACTIVE_TEXT_CLS : NAV_TRIGGER_IDLE_TEXT_CLS
          }`}
        >
          <NavPillBackdrop
            active={exploreRouteActive}
            hovered={hoveredSlot === DesktopHoverSlot.EXPLORE}
            reducedMotion={shouldReduceMotion}
          />
          <span className="relative z-10">Khám phá</span>
          <ChevronDown
            size={14}
            className={`relative z-10 ${CHEVRON_TRANSITION_CLS} ${
              exploreOpen ? CHEVRON_ROTATE_CLS : ''
            }`}
          />
        </button>

        <DropdownMotionPanel
          open={exploreOpen}
          reducedMotion={shouldReduceMotion}
          className={`absolute left-0 mt-2.5 w-80 p-2.5 ${DROPDOWN_PANEL_BASE_CLS}`}
        >
          {/* 1. Tính năng nổi bật */}
          <div className="space-y-1">
            <Link
              href={EXPLORE_STATIC_ROUTES.HISTORICAL_MAP}
              onClick={closeAll}
              className={DROPDOWN_LINK_CLS}
            >
              <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#B8893F] to-[#8A6122] text-[#FFF6E3] shadow-xs transition-transform duration-200 group-hover:scale-105">
                <Compass size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <strong className="text-xs font-bold text-[var(--ink,#14233F)]">
                    {EXPLORE_STATIC_LABELS.HISTORICAL_MAP}
                  </strong>
                  <span className="rounded bg-[#B8893F]/15 px-1 py-0.2 text-[9px] font-bold text-[#7A5218]">
                    {EXPLORE_STATIC_LABELS.HISTORICAL_MAP_BADGE}
                  </span>
                </div>
                <span className="block text-[11px] text-[var(--text-muted,#7A6B57)] leading-tight mt-0.5">
                  {EXPLORE_STATIC_LABELS.HISTORICAL_MAP_DESC}
                </span>
              </div>
            </Link>

            <Link
              href={EXPLORE_STATIC_ROUTES.CONCEPT_MAP}
              onClick={closeAll}
              className={DROPDOWN_LINK_CLS}
            >
              <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7A1F24] to-[#521217] text-[#FFF6E3] shadow-xs transition-transform duration-200 group-hover:scale-105">
                <Sparkles size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <strong className="text-xs font-bold text-[var(--ink,#14233F)]">
                    {EXPLORE_STATIC_LABELS.CONCEPT_MAP}
                  </strong>
                  <span className="rounded bg-[#7A1F24]/10 px-1 py-0.2 text-[9px] font-bold text-[#7A1F24]">
                    {EXPLORE_STATIC_LABELS.CONCEPT_MAP_BADGE}
                  </span>
                </div>
                <span className="block text-[11px] text-[var(--text-muted,#7A6B57)] leading-tight mt-0.5">
                  {EXPLORE_STATIC_LABELS.CONCEPT_MAP_DESC}
                </span>
              </div>
            </Link>

            <Link
              href={EXPLORE_STATIC_ROUTES.ALL_ARTICLES}
              onClick={closeAll}
              className={DROPDOWN_LINK_CLS}
            >
              <div className={DROPDOWN_ICON_BOX_CLS}>
                <BookOpen size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <strong className="block text-xs font-bold text-[var(--ink,#14233F)]">
                  {EXPLORE_STATIC_LABELS.ALL_ARTICLES}
                </strong>
                <span className="block text-[11px] text-[var(--text-muted,#7A6B57)] leading-tight mt-0.5">
                  {EXPLORE_STATIC_LABELS.ALL_ARTICLES_DESC}
                </span>
              </div>
            </Link>
          </div>

          {/* 2. Chuyên mục lịch sử từ CSDL */}
          <div className="mt-2 pt-2 border-t border-[var(--border,#E2D5B8)]/80">
            <div className="px-2 pb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted,#7A6B57)]">
                {EXPLORE_STATIC_LABELS.CATEGORY_SECTION_TITLE}
              </span>
              <Link
                href={EXPLORE_STATIC_ROUTES.ALL_ARTICLES}
                onClick={closeAll}
                className="text-[10px] font-semibold text-[#7A1F24] hover:underline"
              >
                Tất cả →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {dynamicCategories.map((cat) => {
                const IconComp = cat.icon;
                return (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    onClick={closeAll}
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-[var(--ink,#14233F)] hover:bg-[#F0E6CF] transition-colors font-medium truncate"
                    title={cat.description}
                  >
                    <IconComp size={13} className="shrink-0 text-[#7A1F24]" />
                    <span className="truncate">{cat.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </DropdownMotionPanel>
      </div>

      {/* 4. Trụ cột: Cộng đồng (Dropdown) */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredSlot(DesktopHoverSlot.COMMUNITY)}
      >
        <button
          type="button"
          aria-expanded={communityOpen}
          onClick={() => toggleMenu(DesktopNavMenu.COMMUNITY)}
          className={`${NAV_TRIGGER_BASE_CLS} ${
            communityActive ? NAV_TRIGGER_ACTIVE_TEXT_CLS : NAV_TRIGGER_IDLE_TEXT_CLS
          }`}
        >
          <NavPillBackdrop
            active={communityActive}
            hovered={hoveredSlot === DesktopHoverSlot.COMMUNITY}
            reducedMotion={shouldReduceMotion}
          />
          <span className="relative z-10">{communityPillar?.label ?? 'Cộng đồng'}</span>
          <ChevronDown
            size={14}
            className={`relative z-10 ${CHEVRON_TRANSITION_CLS} ${
              communityOpen ? CHEVRON_ROTATE_CLS : ''
            }`}
          />
        </button>

        <DropdownMotionPanel
          open={communityOpen}
          reducedMotion={shouldReduceMotion}
          className={`absolute right-0 mt-2.5 w-72 p-2 ${DROPDOWN_PANEL_BASE_CLS}`}
        >
          <div className="space-y-1">
            {communityPillar?.subItems?.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={closeAll}
                  className={DROPDOWN_LINK_CLS}
                >
                  <div className={DROPDOWN_ICON_BOX_CLS}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <strong className="block text-xs font-bold text-[var(--ink,#14233F)]">
                      {item.label}
                    </strong>
                    <span className="block text-[11px] text-[var(--text-muted,#7A6B57)] leading-tight mt-0.5">
                      {item.description}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </DropdownMotionPanel>
      </div>
    </nav>
  );
}
