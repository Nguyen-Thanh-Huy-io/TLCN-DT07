import { ContentStatus } from '@prisma/client';
import {
  LOCAL_HISTORY_ROOT,
  LOCAL_PROVINCE_SPECS,
  LOCAL_REGION_SPECS,
  type LocalProvinceSpec,
} from './local-history-structure.config';
import { computeTitleJaccard } from '../timeline-corpus-expander.util';
import { tokenizeSearchText } from '../world-timeline-matcher.util';

export interface LocalMatchableArticle {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly startYear: number | null;
  readonly endYear: number | null;
  readonly dateText: string | null;
  readonly coverImageUrl: string | null;
  readonly rootCategorySlug: string;
}

export interface LocalCuratedNodeSeed {
  readonly provinceSlug: string;
  readonly title: string;
  readonly description: string;
  readonly year: number;
  readonly month?: number | null;
  readonly day?: number | null;
  readonly endYear?: number | null;
  readonly dateText?: string | null;
  readonly kind:
    | 'ARCHAEOLOGY'
    | 'ADMIN'
    | 'POLITICS_MILITARY'
    | 'FIGURE'
    | 'CULTURE_HERITAGE'
    | 'ECONOMY'
    | 'EDUCATION_SOCIETY'
    | 'INFRASTRUCTURE';
  readonly preferredArticleSlugs?: readonly string[];
}

export interface LocalStructureValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly stats: {
    readonly totalBranches: number;
    readonly regionCount: number;
    readonly provinceCount: number;
    readonly publishedProvinceCount: number;
    readonly draftProvinceCount: number;
  };
}

/**
 * Kiểm tra xem 1 bài viết (thuộc kho Lịch sử Việt Nam) có thuộc đúng địa phương `spec` hay không.
 * Sử dụng regex tiếng Việt CÓ DẤU kèm ranh giới từ Unicode để tránh nhiễu (`thuế` vs `Huế`, `bình định` vs `Bình Định`).
 */
export function matchesLocalProvinceArticle(
  article: Pick<LocalMatchableArticle, 'title' | 'summary'>,
  spec: Pick<LocalProvinceSpec, 'includePatterns' | 'excludePatterns'>,
): boolean {
  const titleText = article.title;
  const fullText = `${article.title} ${article.summary ?? ''}`;

  for (const excludeRx of spec.excludePatterns) {
    if (excludeRx.test(fullText)) {
      return false;
    }
  }

  return spec.includePatterns.some((rx) => rx.test(titleText));
}

const DIVERSITY_CATEGORY_PRIORITY: Readonly<Record<string, number>> = {
  'van-hoa-khao-co': 3,
  'di-tich': 3,
  'the-che-xa-hoi': 2,
  'nhan-vat': 2,
  'trieu-dai': 1,
  'su-kien': 0,
};

/**
 * Chọn các bài viết từ kho Sử Việt Nam có sẵn để bổ sung mốc cho 1 tỉnh `PUBLISHED`,
 * ưu tiên cân bằng Văn hóa – Di tích – Kinh tế – Nhân vật bên cạnh Sự kiện/Quân sự,
 * và loại bỏ bài quá giống với mốc xương sống (Jaccard >= 0.55).
 */
export function selectAdditionalCorpusArticlesForProvince(
  candidates: readonly LocalMatchableArticle[],
  spec: LocalProvinceSpec,
  existingTitles: readonly string[],
  maxCount: number,
): LocalMatchableArticle[] {
  if (maxCount <= 0) return [];

  const matched = candidates
    .filter((article) => article.startYear !== null && article.startYear !== 0)
    .filter((article) => matchesLocalProvinceArticle(article, spec))
    .filter((article) => {
      const articleTokens = new Set(tokenizeSearchText(article.title));
      return existingTitles.every(
        (title) => computeTitleJaccard(new Set(tokenizeSearchText(title)), articleTokens) < 0.55,
      );
    });

  // Sắp theo độ ưu tiên đa dạng mảng rồi tới niên đại để dễ chọn rải đều
  const prioritized = [...matched].sort((a, b) => {
    const priDiff =
      (DIVERSITY_CATEGORY_PRIORITY[b.rootCategorySlug] ?? 0) -
      (DIVERSITY_CATEGORY_PRIORITY[a.rootCategorySlug] ?? 0);
    if (priDiff !== 0) return priDiff;
    const imgDiff = Number(Boolean(b.coverImageUrl)) - Number(Boolean(a.coverImageUrl));
    if (imgDiff !== 0) return imgDiff;
    return (a.startYear ?? 0) - (b.startYear ?? 0);
  });

  const selected: LocalMatchableArticle[] = [];
  const chosenTokenSets = existingTitles.map((t) => new Set(tokenizeSearchText(t)));

  for (const article of prioritized) {
    if (selected.length >= maxCount) break;
    const articleTokens = new Set(tokenizeSearchText(article.title));
    const tooClose = chosenTokenSets.some(
      (tokens) => computeTitleJaccard(tokens, articleTokens) >= 0.62,
    );
    if (tooClose) continue;
    selected.push(article);
    chosenTokenSets.push(articleTokens);
  }

  return selected.sort(
    (a, b) => (a.startYear ?? 0) - (b.startYear ?? 0) || a.title.localeCompare(b.title, 'vi'),
  );
}

/** Kiểm tra toàn vẹn cấu trúc 1 gốc + 6 vùng + 34 tỉnh sau sáp nhập 2025. */
export function validateLocalHistoryStructure(): LocalStructureValidationResult {
  const errors: string[] = [];
  const regionSlugs = new Set<string>(LOCAL_REGION_SPECS.map((r) => r.slug));
  const seenSlugs = new Set<string>([LOCAL_HISTORY_ROOT.slug]);
  const seenOrders = new Set<number>([LOCAL_HISTORY_ROOT.displayOrder]);

  for (const region of LOCAL_REGION_SPECS) {
    if (seenSlugs.has(region.slug)) errors.push(`Trùng slug vùng: ${region.slug}`);
    if (seenOrders.has(region.displayOrder)) errors.push(`Trùng displayOrder vùng: ${region.displayOrder}`);
    seenSlugs.add(region.slug);
    seenOrders.add(region.displayOrder);
  }

  for (const prov of LOCAL_PROVINCE_SPECS) {
    if (!regionSlugs.has(prov.regionSlug)) {
      errors.push(`Tỉnh ${prov.slug} trỏ tới vùng không tồn tại: ${prov.regionSlug}`);
    }
    if (seenSlugs.has(prov.slug)) errors.push(`Trùng slug tỉnh: ${prov.slug}`);
    if (seenOrders.has(prov.displayOrder)) errors.push(`Trùng displayOrder tỉnh: ${prov.displayOrder}`);
    seenSlugs.add(prov.slug);
    seenOrders.add(prov.displayOrder);
  }

  const publishedCount = LOCAL_PROVINCE_SPECS.filter(
    (p) => p.status === ContentStatus.PUBLISHED,
  ).length;
  const draftCount = LOCAL_PROVINCE_SPECS.filter(
    (p) => p.status === ContentStatus.DRAFT,
  ).length;

  if (LOCAL_REGION_SPECS.length !== 6) {
    errors.push(`Cần đúng 6 vùng, hiện có ${LOCAL_REGION_SPECS.length}.`);
  }
  if (LOCAL_PROVINCE_SPECS.length !== 34) {
    errors.push(`Cần đúng 34 tỉnh thành sau sáp nhập, hiện có ${LOCAL_PROVINCE_SPECS.length}.`);
  }
  if (publishedCount !== 14) {
    errors.push(`Cần đúng 14 tỉnh PUBLISHED, hiện có ${publishedCount}.`);
  }
  if (draftCount !== 20) {
    errors.push(`Cần đúng 20 tỉnh DRAFT, hiện có ${draftCount}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      totalBranches: 1 + LOCAL_REGION_SPECS.length + LOCAL_PROVINCE_SPECS.length,
      regionCount: LOCAL_REGION_SPECS.length,
      provinceCount: LOCAL_PROVINCE_SPECS.length,
      publishedProvinceCount: publishedCount,
      draftProvinceCount: draftCount,
    },
  };
}
