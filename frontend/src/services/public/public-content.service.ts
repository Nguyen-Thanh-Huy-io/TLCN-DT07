/**
 * Đọc API công khai /public/* — dùng trong Server Component (fetch thuần, không axios/token).
 * Lỗi mạng / 404: danh sách trả [], chi tiết trả null — trang tự hiển thị trạng thái rỗng.
 *
 * Mọi nhãn niên đại (`dateLabel`) do backend tính sẵn (năm âm → "TCN"), frontend chỉ hiển thị.
 *
 * Barrel re-export: bảo toàn 100% public API sau khi tách module theo SRP.
 */

export {
  PUBLIC_ROUTES,
  PublicArticleCatalogSort,
  PublicRevisionAction,
  PublicRevisionContentKind,
  type ArticleCatalogTagFacet,
  type ArticleMetadata,
  type CategoryHierarchyNode,
  type EventCategoryItem,
  type PublicArticleCatalogParams,
  type PublicArticleCatalogResponse,
  type PublicArticleDetail,
  type PublicArticleSummary,
  type PublicAuthorInfo,
  type PublicBlogPostSummary,
  type PublicCategory,
  type PublicLibraryLesson,
  type PublicRevisionDiffResponse,
  type PublicRevisionDocumentSnapshot,
  type PublicRevisionHistoryEntry,
  type PublicRevisionHistoryResponse,
  type PublicTag,
  type PublicTopicRef,
} from './public-content.types';

export {
  buildArticleCatalogSearchParams,
  categoryKeyLabel,
  clearPublicRevisionHistoryCacheForTests,
  eventCategoryKey,
  eventCategoryLabel,
  extractEventCategories,
  fetchArticle,
  fetchArticleCatalog,
  fetchArticles,
  fetchBlogPost,
  fetchBlogPosts,
  fetchCategories,
  fetchPublicArticleClient,
  fetchPublicRevisionDiff,
  fetchPublicRevisionHistory,
  fetchTopics,
  findRootCategory,
} from './public-article.service';

export {
  DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG,
  checkHistoricalMapQuestionClient,
  fetchHistoricalMapCampaignBundleClient,
  fetchHistoricalMapPins,
  fetchHistoricalMapQuestionsClient,
  fetchHistoricalMapRoutes,
  fetchHistoricalMapTerritories,
  fetchTimelineBySlug,
  fetchTimelines,
  type HistoricalMapCampaignBundle,
  type HistoricalMapCampaignCatalogItem,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapPinMetadata,
  type PublicHistoricalMapRoute,
  type PublicHistoricalMapTerritory,
  type PublicMapQuickCheckOption,
  type PublicMapQuickCheckQuestion,
  type PublicMapQuickCheckResponse,
  type PublicMapQuickCheckResult,
  type PublicSiblingTimeline,
  type PublicTimeline,
  type PublicTimelineNode,
  type PublicTimelineNodeArticle,
} from './public-timeline.service';

export {
  getPublicTimelineNodes,
  searchPublicTimelineNodes,
  type PublicTimelineNodeDto,
  type PublicTimelineSearchNodeItem,
} from './public-timeline-query.service';
