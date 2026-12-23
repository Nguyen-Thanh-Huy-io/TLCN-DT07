import {
  MatchableArticle,
  MatchableTimelineNode,
  scoreArticleForNode,
  tokenizeSearchText,
} from './world-timeline-matcher.util';

export interface TimelineExpansionSpec {
  readonly minYear: number;
  readonly maxYear: number;
  readonly targetNodes: number;
}

export interface TimelineYearBounds {
  readonly minYear: number;
  readonly maxYear: number;
}

export interface ExistingTimelineNodeInput {
  readonly id: string;
  readonly title: string;
  readonly year: number | null;
  readonly month: number | null;
  readonly day: number | null;
  readonly endYear: number | null;
  readonly articleIds: readonly string[];
}

export interface ExpandableArticleInput {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly startYear: number | null;
  readonly endYear: number | null;
  readonly dateText: string | null;
  readonly isFeatured: boolean;
  readonly coverImageUrl: string | null;
  readonly rootCategorySlug: string | null;
}

export interface PlannedNewTimelineNode {
  readonly title: string;
  readonly description: string | null;
  readonly imageUrl: string | null;
  readonly year: number;
  readonly endYear: number | null;
  readonly dateText: string | null;
  readonly primaryArticleId: string;
  readonly attachedArticleIds: readonly string[];
}

export interface SortableTimelineNode {
  readonly id: string;
  readonly year: number | null;
  readonly month: number | null;
  readonly day: number | null;
  readonly endYear: number | null;
  readonly title: string;
}

export const VN_TIMELINE_EXPANSION_SPECS: Readonly<
  Record<string, TimelineExpansionSpec>
> = {
  'thoi-ky-nguyen-thuy': { minYear: -600000, maxYear: -2000, targetNodes: 20 },
  'thoi-dung-nuoc': { minYear: -3000, maxYear: -179, targetNodes: 22 },
  'bac-thuoc': { minYear: -179, maxYear: 905, targetNodes: 45 },
  'vuong-quoc-co-champa-phu-nam': {
    minYear: -1500,
    maxYear: 1000,
    targetNodes: 24,
  },
  'thoi-ky-tu-chu': { minYear: 905, maxYear: 1009, targetNodes: 25 },
  // Nhánh Nhà Lý (mục tiêu cả nhánh 50–80)
  'nha-ly': { minYear: 1009, maxYear: 1225, targetNodes: 10 },
  'chinh-tri-kinh-te-van-hoa-ly': {
    minYear: 1009,
    maxYear: 1225,
    targetNodes: 38,
  },
  'khang-chien-chong-tong-1075-1077': {
    minYear: 1070,
    maxYear: 1085,
    targetNodes: 14,
  },
  // Nhánh Nhà Trần (mục tiêu cả nhánh 60–90)
  'trieu-dai-nha-tran': { minYear: 1225, maxYear: 1400, targetNodes: 22 },
  'ba-lan-khang-chien-chong-nguyen-mong': {
    minYear: 1257,
    maxYear: 1289,
    targetNodes: 28,
  },
  'van-hoa-xa-hoi-thoi-tran': {
    minYear: 1225,
    maxYear: 1400,
    targetNodes: 30,
  },
  'vuong-quoc-champa-x-xiv': { minYear: 900, maxYear: 1471, targetNodes: 18 },
  'nha-ho': { minYear: 1390, maxYear: 1407, targetNodes: 18 },
  // Nhánh Kháng chiến chống Minh & Lê sơ (mục tiêu cả nhánh 60–80)
  'khoi-nghia-lam-son': { minYear: 1407, maxYear: 1527, targetNodes: 10 },
  'khang-chien-chong-minh-lam-son': {
    minYear: 1407,
    maxYear: 1428,
    targetNodes: 24,
  },
  'the-che-kinh-te-van-hoa-le-so': {
    minYear: 1428,
    maxYear: 1527,
    targetNodes: 40,
  },
  'nha-mac-nam-bac-trieu': { minYear: 1527, maxYear: 1600, targetNodes: 30 },
  // Nhánh Đàng Ngoài – Đàng Trong (mục tiêu cả nhánh 40–60)
  'dang-ngoai-dang-trong': { minYear: 1558, maxYear: 1788, targetNodes: 32 },
  'kinh-te-van-hoa-dang-trong-dang-ngoai': {
    minYear: 1600,
    maxYear: 1788,
    targetNodes: 24,
  },
  'nha-tay-son': { minYear: 1771, maxYear: 1802, targetNodes: 35 },
  'trieu-nguyen': { minYear: 1802, maxYear: 1858, targetNodes: 48 },
  'khang-chien-chong-phap-1858-1896': {
    minYear: 1858,
    maxYear: 1896,
    targetNodes: 46,
  },
  'phong-trao-yeu-nuoc-1897-1918': {
    minYear: 1897,
    maxYear: 1918,
    targetNodes: 42,
  },
  'phong-trao-dan-toc-1919-1930': {
    minYear: 1919,
    maxYear: 1930,
    targetNodes: 42,
  },
  // Nhánh Vận động giải phóng 1930–1945 (mục tiêu cả nhánh 40–60)
  'van-dong-giai-phong-1930-1945': {
    minYear: 1930,
    maxYear: 1945,
    targetNodes: 44,
  },
  'cach-mang-thang-tam': { minYear: 1945, maxYear: 1945, targetNodes: 10 },
  'bao-ve-chinh-quyen-1945-1950': {
    minYear: 1945,
    maxYear: 1950,
    targetNodes: 42,
  },
  'khang-chien-chong-phap-1945-1954': {
    minYear: 1951,
    maxYear: 1954,
    targetNodes: 40,
  },
  // Nhánh Kháng chiến chống Mỹ 1954–1975 (mục tiêu 60–100)
  'xay-dung-mien-bac-dong-khoi-1954-1965': {
    minYear: 1954,
    maxYear: 1965,
    targetNodes: 42,
  },
  'khang-chien-chong-my-1954-1975': {
    minYear: 1965,
    maxYear: 1975,
    targetNodes: 48,
  },
  'thong-nhat-bao-ve-to-quoc-1975-1986': {
    minYear: 1975,
    maxYear: 1986,
    targetNodes: 36,
  },
  'thoi-ky-doi-moi-1986-2000': {
    minYear: 1986,
    maxYear: 2025,
    targetNodes: 36,
  },
};

export const WORLD_TIMELINE_BOUNDS: Readonly<
  Record<string, TimelineYearBounds>
> = {
  'tien-su-nguon-goc-van-minh': { minYear: -5000000, maxYear: -3000 },
  'van-minh-ai-cap-co-dai': { minYear: -5000, maxYear: -30 },
  'van-minh-luong-ha-can-dong': { minYear: -5000, maxYear: -330 },
  'van-minh-an-do-co-trung-dai': { minYear: -2500, maxYear: 1600 },
  'van-minh-trung-hoa-co-trung-dai': { minYear: -2200, maxYear: 1644 },
  'van-minh-hy-lap-co-dai': { minYear: -2000, maxYear: -146 },
  'van-minh-la-ma-co-dai': { minYear: -753, maxYear: 476 },
  'van-minh-chau-my-co-dai': { minYear: -1200, maxYear: 1550 },
  'tay-au-trung-dai-phong-kien': { minYear: 400, maxYear: 1500 },
  'the-gioi-a-rap-hoi-giao': { minYear: 570, maxYear: 1683 },
  'giao-luu-dong-tay-a-au-trung-dai': { minYear: 500, maxYear: 1600 },
  'phuc-hung-cai-cach-ton-giao': { minYear: 1300, maxYear: 1650 },
  'phat-kien-dia-ly-thuoc-dia': { minYear: 1415, maxYear: 1800 },
  'cach-mang-khoa-hoc-khai-sang': { minYear: 1540, maxYear: 1800 },
  'cach-mang-tu-san-dan-toc': { minYear: 1640, maxYear: 1871 },
  'cach-mang-cong-nghiep-the-ky-xix': { minYear: 1760, maxYear: 1914 },
  'the-chien-thu-nhat-giua-hai-cuoc-chien': { minYear: 1914, maxYear: 1939 },
  'the-chien-thu-hai-1939-1945': { minYear: 1939, maxYear: 1945 },
  'chien-tranh-lanh-phi-thuc-dan-hoa': { minYear: 1945, maxYear: 1991 },
  'toan-cau-hoa-the-gioi-duong-dai': { minYear: 1991, maxYear: 2025 },
};

const CATEGORY_PRIORITY_SCORE: Readonly<Record<string, number>> = {
  'su-kien': 30,
  'trieu-dai': 24,
  'the-che-xa-hoi': 18,
  'tac-pham-tu-lieu': 16,
  'van-hoa-khao-co': 14,
  'di-tich': 12,
  'nhan-vat': 4,
};

const DEFAULT_CATEGORY_SCORE = 10;
const TITLE_JACCARD_DUPLICATE_THRESHOLD = 0.65;
const MAX_DATE_TEXT_LENGTH = 32;
const FEATURED_BONUS = 10;
const COVER_IMAGE_BONUS = 5;
const GOOD_SUMMARY_BONUS = 4;
const GOOD_SUMMARY_MIN_LENGTH = 60;
const YEAR_REUSE_PENALTY = 8;
const MAX_EXTRA_ATTACHED_ARTICLES = 2;
const RELATED_ATTACH_MIN_SCORE = 18;
const WORLD_TARGET_RATIO = 0.28;
const WORLD_MIN_TARGET = 14;
const WORLD_MAX_TARGET = 30;

export function resolveWorldTargetNodes(inBoundsArticleCount: number): number {
  return Math.max(
    WORLD_MIN_TARGET,
    Math.min(WORLD_MAX_TARGET, Math.round(inBoundsArticleCount * WORLD_TARGET_RATIO)),
  );
}

export function resolveTimelineExpansionSpec(
  slug: string,
  articles: readonly ExpandableArticleInput[],
): TimelineExpansionSpec | null {
  const vnSpec = VN_TIMELINE_EXPANSION_SPECS[slug];
  if (vnSpec) return vnSpec;

  const worldBounds = WORLD_TIMELINE_BOUNDS[slug];
  if (!worldBounds) return null;

  const inBoundsCount = articles.filter(
    (a) =>
      a.startYear !== null &&
      a.startYear >= worldBounds.minYear &&
      a.startYear <= worldBounds.maxYear,
  ).length;

  return {
    minYear: worldBounds.minYear,
    maxYear: worldBounds.maxYear,
    targetNodes: resolveWorldTargetNodes(inBoundsCount),
  };
}

export function computeTitleJaccard(
  tokensA: ReadonlySet<string>,
  tokensB: ReadonlySet<string>,
): number {
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isDuplicateOfAnyTitle(
  candidateTokens: ReadonlySet<string>,
  existingTitleTokenSets: readonly ReadonlySet<string>[],
): boolean {
  return existingTitleTokenSets.some(
    (existing) =>
      computeTitleJaccard(candidateTokens, existing) >=
      TITLE_JACCARD_DUPLICATE_THRESHOLD,
  );
}

export function scoreMilestoneCandidate(
  article: ExpandableArticleInput,
  yearUsageMap: ReadonlyMap<number, number>,
): number {
  if (article.startYear === null) return Number.NEGATIVE_INFINITY;

  const catScore = article.rootCategorySlug
    ? (CATEGORY_PRIORITY_SCORE[article.rootCategorySlug] ??
      DEFAULT_CATEGORY_SCORE)
    : DEFAULT_CATEGORY_SCORE;

  const endYear = article.endYear ?? article.startYear;
  const span = Math.max(0, endYear - article.startYear);
  const specificityScore =
    span <= 2 ? 14 : span <= 10 ? 10 : span <= 25 ? 4 : 0;

  const qualityScore =
    (article.isFeatured ? FEATURED_BONUS : 0) +
    (article.coverImageUrl ? COVER_IMAGE_BONUS : 0) +
    ((article.summary?.trim().length ?? 0) >= GOOD_SUMMARY_MIN_LENGTH
      ? GOOD_SUMMARY_BONUS
      : 0);

  const yearPenalty =
    YEAR_REUSE_PENALTY * (yearUsageMap.get(article.startYear) ?? 0);

  return catScore + specificityScore + qualityScore - yearPenalty;
}

function toMatchableArticle(article: ExpandableArticleInput): MatchableArticle {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    startYear: article.startYear,
    endYear: article.endYear,
    isFeatured: article.isFeatured,
    coverImageUrl: article.coverImageUrl,
  };
}

function resolveAttachedArticleIds(
  primary: ExpandableArticleInput,
  allArticles: readonly ExpandableArticleInput[],
  chosenPrimaryIds: ReadonlySet<string>,
  linkedUsageCount: ReadonlyMap<string, number>,
): string[] {
  const virtualNode: MatchableTimelineNode = {
    id: `virtual-${primary.id}`,
    title: primary.title,
    description: primary.summary,
    year: primary.startYear,
    endYear: primary.endYear,
    existingArticleIds: [primary.id],
    maxDisplayOrder: 0,
  };

  const candidates = allArticles
    .filter((article) => article.id !== primary.id)
    .map((article) => {
      const baseScore = scoreArticleForNode(
        virtualNode,
        toMatchableArticle(article),
        linkedUsageCount.get(article.id) ?? 0,
      );
      return {
        article,
        baseScore,
        isPrimaryElsewhere: chosenPrimaryIds.has(article.id),
      };
    })
    .filter((item) => item.baseScore >= RELATED_ATTACH_MIN_SCORE)
    .sort((a, b) => {
      // Ưu tiên gắn các bài không được chọn làm mốc chính (nhân vật/di tích/chuyên sâu).
      if (a.isPrimaryElsewhere !== b.isPrimaryElsewhere) {
        return a.isPrimaryElsewhere ? 1 : -1;
      }
      if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
      return a.article.slug.localeCompare(b.article.slug);
    })
    .slice(0, MAX_EXTRA_ATTACHED_ARTICLES)
    .map((item) => item.article.id);

  return [primary.id, ...candidates];
}

export function planTimelineNodeExpansion(
  existingNodes: readonly ExistingTimelineNodeInput[],
  articles: readonly ExpandableArticleInput[],
  spec: TimelineExpansionSpec,
): PlannedNewTimelineNode[] {
  const needed = spec.targetNodes - existingNodes.length;
  if (needed <= 0) {
    return [];
  }

  const alreadyLinkedIds = new Set<string>();
  const linkedUsageCount = new Map<string, number>();
  const yearUsageMap = new Map<number, number>();
  const seenTitleTokenSets: Set<string>[] = [];

  for (const node of existingNodes) {
    const uniqueIds = new Set(node.articleIds);
    for (const id of uniqueIds) {
      alreadyLinkedIds.add(id);
      linkedUsageCount.set(id, (linkedUsageCount.get(id) ?? 0) + 1);
    }
    if (node.year !== null) {
      yearUsageMap.set(node.year, (yearUsageMap.get(node.year) ?? 0) + 1);
    }
    const tokens = new Set(tokenizeSearchText(node.title));
    if (tokens.size > 0) seenTitleTokenSets.push(tokens);
  }

  const eligiblePool = articles
    .filter(
      (article): article is ExpandableArticleInput & { startYear: number } =>
        article.startYear !== null &&
        article.startYear >= spec.minYear &&
        article.startYear <= spec.maxYear &&
        !alreadyLinkedIds.has(article.id),
    )
    .map((article) => ({
      article,
      titleTokens: new Set(tokenizeSearchText(article.title)),
    }))
    .filter(
      (item) => !isDuplicateOfAnyTitle(item.titleTokens, seenTitleTokenSets),
    );

  const selected: Array<ExpandableArticleInput & { startYear: number }> = [];
  const chosenPrimaryIds = new Set<string>();
  const remaining = [...eligiblePool];

  while (selected.length < needed && remaining.length > 0) {
    let bestIdx = -1;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      const score = scoreMilestoneCandidate(candidate.article, yearUsageMap);
      if (
        score > bestScore ||
        (score === bestScore &&
          bestIdx >= 0 &&
          candidate.article.slug.localeCompare(
            remaining[bestIdx].article.slug,
          ) < 0)
      ) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) break;
    const [picked] = remaining.splice(bestIdx, 1);

    if (isDuplicateOfAnyTitle(picked.titleTokens, seenTitleTokenSets)) {
      continue;
    }

    selected.push(picked.article);
    chosenPrimaryIds.add(picked.article.id);
    if (picked.titleTokens.size > 0) {
      seenTitleTokenSets.push(picked.titleTokens);
    }
    yearUsageMap.set(
      picked.article.startYear,
      (yearUsageMap.get(picked.article.startYear) ?? 0) + 1,
    );
    linkedUsageCount.set(
      picked.article.id,
      (linkedUsageCount.get(picked.article.id) ?? 0) + 1,
    );
  }

  return selected.map((article) => {
    const trimmedDateText = article.dateText?.trim() || null;
    const dateText =
      trimmedDateText && trimmedDateText.length <= MAX_DATE_TEXT_LENGTH
        ? trimmedDateText
        : null;

    const attachedArticleIds = resolveAttachedArticleIds(
      article,
      articles,
      chosenPrimaryIds,
      linkedUsageCount,
    );
    for (const attachedId of attachedArticleIds.slice(1)) {
      linkedUsageCount.set(
        attachedId,
        (linkedUsageCount.get(attachedId) ?? 0) + 1,
      );
    }

    return {
      title: article.title,
      description: article.summary,
      imageUrl: article.coverImageUrl,
      year: article.startYear,
      endYear: article.endYear,
      dateText,
      primaryArticleId: article.id,
      attachedArticleIds,
    };
  });
}

export function sortTimelineNodesChronologically<
  T extends SortableTimelineNode,
>(nodes: readonly T[]): T[] {
  return [...nodes].sort((a, b) => {
    const yearA = a.year ?? Number.MAX_SAFE_INTEGER;
    const yearB = b.year ?? Number.MAX_SAFE_INTEGER;
    if (yearA !== yearB) return yearA - yearB;

    const monthA = a.month ?? 0;
    const monthB = b.month ?? 0;
    if (monthA !== monthB) return monthA - monthB;

    const dayA = a.day ?? 0;
    const dayB = b.day ?? 0;
    if (dayA !== dayB) return dayA - dayB;

    const endA = a.endYear ?? yearA;
    const endB = b.endYear ?? yearB;
    if (endA !== endB) return endA - endB;

    return a.title.localeCompare(b.title, 'vi');
  });
}
