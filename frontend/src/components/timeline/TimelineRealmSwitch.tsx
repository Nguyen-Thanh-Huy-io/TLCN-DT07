'use client';

import { motion } from 'framer-motion';
import { Loader2, Globe, Landmark, MapPin } from 'lucide-react';
import type { Era, SubEra } from './sk-adapter';

export interface TimelineRealmSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly topicId?: string | null;
  readonly periodLabel: string;
  readonly subEraCount: number;
}

export type TimelineRealmLike = Era | TimelineRealmSummary;

const TOC_ERA_PREFIX = 'era:';
const TOC_SUB_PREFIX = 'sub:';
const WORLD_SCOPE_ALIASES = new Set(['world', 'the-gioi']);
const LOCAL_SCOPE_ALIASES = new Set(['local', 'dia-phuong']);
const VIETNAM_SCOPE_ALIASES = new Set(['vietnam', 'viet-nam']);

const REALM_LABELS = {
  WORLD: 'Lịch sử Thế giới',
  LOCAL: 'Lịch sử Địa phương',
} as const;

function collectDescendantIds(subs: SubEra[], rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const s of subs) {
      if (s.parentId && result.has(s.parentId) && !result.has(s.id)) {
        result.add(s.id);
        added = true;
      }
    }
  }
  return result;
}

/**
 * Bung các thời kỳ con cấp 2 của một nhánh gốc (VD: "Lịch sử Việt Nam" hoặc
 * "Lịch sử & Văn minh Thế giới") lên làm danh sách Era cấp 1 để hiển thị
 * trực tiếp "Thời kỳ 01, 02..." thay vì bọc thêm một tầng accordion thừa.
 */
export function promoteRootEraToChildEras(rootEra: Era): Era[] {
  const sourceSubs =
    rootEra.tocSubEras && rootEra.tocSubEras.length > 0 ? rootEra.tocSubEras : rootEra.subEras;

  const directChildren = sourceSubs.filter(
    (s) => s.id !== rootEra.id && s.parentId === rootEra.id,
  );
  if (directChildren.length === 0) {
    return [rootEra];
  }

  const promoted: Era[] = [];
  const claimedSubIds = new Set<string>();

  for (const child of directChildren) {
    const descIds = collectDescendantIds(sourceSubs, child.id);
    const childActiveSubs = rootEra.subEras
      .filter((s) => descIds.has(s.id))
      .map((s) => ({ ...s, eraId: child.id }));
    if (childActiveSubs.length === 0) continue;

    for (const s of childActiveSubs) claimedSubIds.add(s.id);

    const childTocSubs = sourceSubs
      .filter((s) => s.id !== child.id && descIds.has(s.id))
      .map((s) => ({ ...s, eraId: child.id }));

    promoted.push({
      id: child.id,
      topicId: child.topicId ?? null,
      slug: child.isVirtualTopic ? '' : child.slug,
      title: child.topicName?.trim() || child.title,
      periodLabel: child.periodLabel,
      overview: child.topicDescription?.trim() || child.summary || rootEra.overview,
      subEras: childActiveSubs,
      tocSubEras: childTocSubs,
    });
  }

  const unclaimedDirectSubs = rootEra.subEras.filter((s) => !claimedSubIds.has(s.id));
  if (unclaimedDirectSubs.length > 0) {
    promoted.unshift({
      id: rootEra.id,
      topicId: rootEra.topicId ?? null,
      slug: rootEra.slug,
      title: promoted.length > 0 ? `Tổng quan ${rootEra.title}` : rootEra.title,
      periodLabel: rootEra.periodLabel,
      overview: rootEra.overview,
      subEras: unclaimedDirectSubs,
      tocSubEras: unclaimedDirectSubs.filter((s) => s.id !== rootEra.id),
    });
  }

  return promoted.length > 0 ? promoted : [rootEra];
}

export function isWorldHistoryRealm(era: Pick<TimelineRealmSummary, 'slug' | 'title'>): boolean {
  const haystack = `${era.slug} ${era.title}`.toLocaleLowerCase('vi');
  return (
    haystack.includes('the-gioi') ||
    haystack.includes('thế giới') ||
    haystack.includes('world')
  );
}

export function isLocalHistoryRealm(era: Pick<TimelineRealmSummary, 'slug' | 'title'>): boolean {
  const haystack = `${era.slug} ${era.title}`.toLocaleLowerCase('vi');
  return (
    haystack.includes('dia-phuong') ||
    haystack.includes('địa phương') ||
    haystack.includes('local')
  );
}

export function formatRealmSwitchLabel(era: Pick<TimelineRealmSummary, 'slug' | 'title'>): string {
  if (isLocalHistoryRealm(era)) return REALM_LABELS.LOCAL;
  if (isWorldHistoryRealm(era)) return REALM_LABELS.WORLD;
  return era.title;
}

function hasEraSubEras(realm: TimelineRealmLike): realm is Era {
  return 'subEras' in realm;
}

function eraOwnsTocId(realm: TimelineRealmLike, tocId: string): boolean {
  if (tocId.startsWith(TOC_ERA_PREFIX)) {
    const targetId = tocId.slice(TOC_ERA_PREFIX.length);
    if (realm.id === targetId) return true;
    if (!hasEraSubEras(realm)) return false;
    const allSubs = realm.tocSubEras ?? realm.subEras;
    return allSubs.some((s) => s.id === targetId);
  }
  if (tocId.startsWith(TOC_SUB_PREFIX)) {
    if (!hasEraSubEras(realm)) return false;
    const targetId = tocId.slice(TOC_SUB_PREFIX.length);
    const allSubs = realm.tocSubEras ?? realm.subEras;
    return allSubs.some((s) => s.id === targetId);
  }
  return false;
}

function matchesScopeSlug(era: Pick<TimelineRealmSummary, 'slug' | 'title'>, scopeSlug: string): boolean {
  const normalized = scopeSlug.trim().toLocaleLowerCase('vi');
  if (!normalized) return false;
  if (era.slug.toLocaleLowerCase('vi') === normalized) return true;
  if (LOCAL_SCOPE_ALIASES.has(normalized)) return isLocalHistoryRealm(era);
  if (WORLD_SCOPE_ALIASES.has(normalized)) return isWorldHistoryRealm(era);
  if (VIETNAM_SCOPE_ALIASES.has(normalized)) {
    return !isWorldHistoryRealm(era) && !isLocalHistoryRealm(era);
  }
  return false;
}

export function resolveInitialRealmId(
  rootEras: readonly TimelineRealmLike[],
  initialScopeSlug: string | null,
  initialFocusTocId: string | null,
): string | null {
  if (rootEras.length < 2) return null;

  if (initialFocusTocId) {
    const owner = rootEras.find((era) => eraOwnsTocId(era, initialFocusTocId));
    if (owner) return owner.id;
  }

  if (initialScopeSlug) {
    const bySlug = rootEras.find((era) => matchesScopeSlug(era, initialScopeSlug));
    if (bySlug) return bySlug.id;
  }

  return rootEras[0].id;
}

/**
 * Chuẩn hóa `focusedTocId` khi nhánh gốc đã được bung thành các Era cấp 2:
 * - Nếu trỏ đúng vào root realm -> bỏ (vì switch đã chọn đúng realm).
 * - Nếu `sub:<id>` trỏ vào một node vừa được thăng cấp thành Era -> đổi sang `era:<id>`.
 */
export function normalizeFocusTocIdForScopedEras(
  tocId: string | null,
  activeRealmId: string | null,
  scopedEras: Era[],
): string | null {
  if (!tocId) return null;
  if (activeRealmId && tocId === `${TOC_ERA_PREFIX}${activeRealmId}`) {
    return null;
  }
  if (tocId.startsWith(TOC_SUB_PREFIX)) {
    const subId = tocId.slice(TOC_SUB_PREFIX.length);
    if (scopedEras.some((e) => e.id === subId)) {
      return `${TOC_ERA_PREFIX}${subId}`;
    }
  }
  return tocId;
}

interface TimelineRealmSwitchProps {
  readonly realms: readonly TimelineRealmLike[];
  readonly activeRealmId: string;
  readonly loadingRealmId?: string | null;
  readonly hidden?: boolean;
  readonly onSelectRealm: (realmId: string) => void;
}

export function TimelineRealmSwitch({
  realms,
  activeRealmId,
  loadingRealmId = null,
  hidden = false,
  onSelectRealm,
}: TimelineRealmSwitchProps) {
  if (hidden || realms.length < 2) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-3.5 z-40 flex justify-center px-3"
      role="region"
      aria-label="Chuyển đổi mạch lịch sử"
    >
      <div
        role="tablist"
        aria-label="Chọn phạm vi dòng thời gian"
        className="pointer-events-auto inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#D8C5A0]/90 bg-[#FFFDF8]/88 p-1 shadow-[0_8px_24px_rgba(61,32,20,0.14)] backdrop-blur-lg"
      >
        {realms.map((realm) => {
          const isActive = realm.id === activeRealmId;
          const isLoading = loadingRealmId === realm.id;
          const isWorld = isWorldHistoryRealm(realm);
          const isLocal = isLocalHistoryRealm(realm);
          const label = formatRealmSwitchLabel(realm);
          return (
            <button
              key={realm.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-busy={isLoading}
              onClick={() => onSelectRealm(realm.id)}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-[color,transform] active:scale-[0.98] sm:px-4 sm:text-[13px] ${
                isActive
                  ? 'text-[#FFFDF8]'
                  : 'text-[#5C4433] hover:text-[#7A1F24]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="timeline-realm-switch-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#7A1F24] shadow-[0_4px_12px_rgba(122,31,36,0.3)]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {isLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : isLocal ? (
                  <MapPin size={15} />
                ) : isWorld ? (
                  <Globe size={15} />
                ) : (
                  <Landmark size={15} />
                )}
                <span>{label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
