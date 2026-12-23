export const WORLD_ROOT_TOPIC_SLUG = 'lich-su-the-gioi';
export const TARGET_ARTICLES_PER_NODE = 3;

export interface MatchableTimelineNode {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly year: number | null;
  readonly endYear: number | null;
  readonly existingArticleIds: readonly string[];
  readonly maxDisplayOrder: number;
}

export interface MatchableArticle {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly startYear: number | null;
  readonly endYear: number | null;
  readonly isFeatured: boolean;
  readonly coverImageUrl: string | null;
}

export interface PlannedNodeArticleLink {
  readonly nodeId: string;
  readonly articleId: string;
  readonly displayOrder: number;
  readonly score: number;
}

const STOPWORDS: ReadonlySet<string> = new Set([
  // Vietnamese connectors / function words
  'cua',
  'va',
  'cac',
  'nhung',
  'trong',
  'tai',
  'tu',
  'den',
  've',
  'voi',
  'la',
  'mot',
  'cho',
  'su',
  'bi',
  'duoc',
  'qua',
  'tren',
  'duoi',
  'sau',
  'truoc',
  'khi',
  'nay',
  'nao',
  'nhu',
  'hay',
  'hoac',
  'ma',
  'vi',
  'do',
  'boi',
  'theo',
  'giua',
  'ra',
  'vao',
  'len',
  'xuong',
  'cung',
  'da',
  'dang',
  'se',
  'cac',
  'nhieu',
  'khong',
  // English connectors / function words
  'the',
  'and',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'from',
  'by',
  'as',
  'an',
  'or',
  'is',
  'are',
  'was',
  'were',
]);

const LOW_SIGNAL_TOKENS: ReadonlySet<string> = new Set([
  'nguoi',
  'thoi',
  'ky',
  'dai',
  'co',
  'lich',
  'su',
]);

const DOMAIN_SYNONYM_MAP: Readonly<Record<string, readonly string[]>> = {
  hominid: [
    'homo',
    'habilis',
    'erectus',
    'pithecanthropus',
    'australopithecus',
    'yuanmou',
    'neanderthal',
    'neandertals',
  ],
  lucy: [
    'australopithecus',
    'hominid',
    'homo',
    'habilis',
    'erectus',
    'pithecanthropus',
    'yuanmou',
    'neanderthal',
    'neandertals',
  ],
};

const TITLE_TOKEN_WEIGHT = 12;
const TITLE_LOW_SIGNAL_WEIGHT = 2;
const TITLE_TOKEN_CAP = 48;
const TITLE_PHRASE_BONUS = 20;
const CONTEXT_TOKEN_WEIGHT = 4;
const CONTEXT_LOW_SIGNAL_WEIGHT = 1;
const CONTEXT_TOKEN_CAP = 24;
const YEAR_OVERLAP_BONUS = 18;
const YEAR_VERY_CLOSE_BONUS = 14;
const YEAR_CLOSE_BONUS = 9;
const YEAR_NEAR_BONUS = 4;
const YEAR_FAR_PENALTY = -6;
const FEATURED_BONUS = 2;
const COVER_IMAGE_BONUS = 1.5;
const REUSE_PENALTY_PER_USE = 8;

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenizeSearchText(input: string): string[] {
  const normalized = normalizeSearchText(input);
  if (!normalized) {
    return [];
  }
  return normalized
    .split(' ')
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function expandWithSynonyms(tokens: readonly string[]): Set<string> {
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    const synonyms = DOMAIN_SYNONYM_MAP[token];
    if (synonyms) {
      for (const synonym of synonyms) {
        expanded.add(synonym);
      }
    }
  }
  return expanded;
}

function computeWeightedTokenOverlap(
  source: ReadonlySet<string>,
  target: ReadonlySet<string>,
  normalWeight: number,
  lowSignalWeight: number,
): number {
  let score = 0;
  for (const token of source) {
    if (target.has(token)) {
      score += LOW_SIGNAL_TOKENS.has(token) ? lowSignalWeight : normalWeight;
    }
  }
  return score;
}

function computeYearScore(
  node: MatchableTimelineNode,
  article: MatchableArticle,
): number {
  if (node.year === null || article.startYear === null) {
    return 0;
  }

  const nodeStart = node.year;
  const nodeEnd = node.endYear ?? node.year;
  const nodeLo = Math.min(nodeStart, nodeEnd);
  const nodeHi = Math.max(nodeStart, nodeEnd);

  const artStart = article.startYear;
  const artEnd = article.endYear ?? article.startYear;
  const artLo = Math.min(artStart, artEnd);
  const artHi = Math.max(artStart, artEnd);

  if (Math.max(nodeLo, artLo) <= Math.min(nodeHi, artHi)) {
    return YEAR_OVERLAP_BONUS;
  }

  const delta = Math.min(
    Math.abs(artStart - nodeStart),
    Math.abs(artStart - nodeEnd),
  );
  const absYear = Math.abs(nodeStart);
  const scale = Math.max(
    25,
    absYear >= 100000
      ? Math.min(absYear * 0.35, 700000)
      : absYear >= 10000
        ? absYear * 0.45
        : absYear >= 1000
          ? 150
          : 50,
  );

  if (delta <= scale * 0.2) return YEAR_VERY_CLOSE_BONUS;
  if (delta <= scale * 0.6) return YEAR_CLOSE_BONUS;
  if (delta <= scale * 1.5) return YEAR_NEAR_BONUS;
  if (delta > scale * 2) return YEAR_FAR_PENALTY;
  return 0;
}

export function scoreArticleForNode(
  node: MatchableTimelineNode,
  article: MatchableArticle,
  timelineUsageCount: number,
): number {
  const normalizedNodeTitle = normalizeSearchText(node.title);
  const normalizedArticleTitle = normalizeSearchText(article.title);

  const nodeTitleTokens = tokenizeSearchText(node.title);
  const expandedNodeTitleTokens = expandWithSynonyms(nodeTitleTokens);
  const articleTitleTokens = new Set(tokenizeSearchText(article.title));

  let titleScore = Math.min(
    TITLE_TOKEN_CAP,
    computeWeightedTokenOverlap(
      expandedNodeTitleTokens,
      articleTitleTokens,
      TITLE_TOKEN_WEIGHT,
      TITLE_LOW_SIGNAL_WEIGHT,
    ),
  );

  if (
    normalizedNodeTitle.length >= 2 &&
    normalizedArticleTitle.length >= 2 &&
    (normalizedNodeTitle.includes(normalizedArticleTitle) ||
      normalizedArticleTitle.includes(normalizedNodeTitle))
  ) {
    titleScore += TITLE_PHRASE_BONUS;
  }

  const nodeContextTokens = expandWithSynonyms(
    tokenizeSearchText(`${node.title} ${node.description ?? ''}`),
  );
  const articleContextTokens = new Set(
    tokenizeSearchText(`${article.title} ${article.summary ?? ''}`),
  );
  const contextScore = Math.min(
    CONTEXT_TOKEN_CAP,
    computeWeightedTokenOverlap(
      nodeContextTokens,
      articleContextTokens,
      CONTEXT_TOKEN_WEIGHT,
      CONTEXT_LOW_SIGNAL_WEIGHT,
    ),
  );

  const yearScore = computeYearScore(node, article);
  const qualityScore =
    (article.isFeatured ? FEATURED_BONUS : 0) +
    (article.coverImageUrl ? COVER_IMAGE_BONUS : 0);
  const reusePenalty = -REUSE_PENALTY_PER_USE * Math.max(0, timelineUsageCount);

  return titleScore + contextScore + yearScore + qualityScore + reusePenalty;
}

export function planWorldTimelineEnrichment(
  nodes: readonly MatchableTimelineNode[],
  articles: readonly MatchableArticle[],
  targetPerNode: number = TARGET_ARTICLES_PER_NODE,
): PlannedNodeArticleLink[] {
  const usageCount = new Map<string, number>();

  for (const node of nodes) {
    const uniqueExisting = new Set(node.existingArticleIds);
    for (const articleId of uniqueExisting) {
      usageCount.set(articleId, (usageCount.get(articleId) ?? 0) + 1);
    }
  }

  const prioritizedNodes = [...nodes].sort((a, b) => {
    const countDiff = a.existingArticleIds.length - b.existingArticleIds.length;
    if (countDiff !== 0) return countDiff;
    const yearA = a.year ?? Number.MAX_SAFE_INTEGER;
    const yearB = b.year ?? Number.MAX_SAFE_INTEGER;
    if (yearA !== yearB) return yearA - yearB;
    return a.id.localeCompare(b.id);
  });

  const planned: PlannedNodeArticleLink[] = [];

  for (const node of prioritizedNodes) {
    const existingSet = new Set(node.existingArticleIds);
    const needed = targetPerNode - existingSet.size;
    if (needed <= 0) {
      continue;
    }

    const candidates = articles
      .filter((article) => !existingSet.has(article.id))
      .map((article) => ({
        article,
        score: scoreArticleForNode(
          node,
          article,
          usageCount.get(article.id) ?? 0,
        ),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.article.slug.localeCompare(b.article.slug);
      });

    const baseDisplayOrder =
      existingSet.size === 0 ? -1 : node.maxDisplayOrder;
    const selected = candidates.slice(0, needed);

    selected.forEach((candidate, idx) => {
      planned.push({
        nodeId: node.id,
        articleId: candidate.article.id,
        displayOrder: baseDisplayOrder + 1 + idx,
        score: candidate.score,
      });
      usageCount.set(
        candidate.article.id,
        (usageCount.get(candidate.article.id) ?? 0) + 1,
      );
    });
  }

  return planned;
}
