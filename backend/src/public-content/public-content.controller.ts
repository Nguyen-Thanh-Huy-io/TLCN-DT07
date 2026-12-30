import {
  Controller,
  Get,
  Header,
  Post,
  Body,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import { PublicContentService } from './public-content.service';
import { PublicArticleCatalogService } from './public-article-catalog.service';
import { PublicRevisionHistoryService } from './public-revision-history.service';
import { PublicHistoricalMapService } from './public-historical-map.service';
import {
  CACHE_CONTROL_HEADER,
  PUBLIC_CACHE_CONTROL_HEADER,
} from './public-ttl-cache';
import {
  ARTICLE_CATALOG_LIMITS,
  PublicArticleCatalogQueryDto,
  PublicArticleCatalogResponseDto,
} from './dto/public-article-catalog.dto';
import { PublicTimelineQueryService } from './public-timeline-query.service';
import {
  PublicTimelineCompareQueryDto,
  PublicTimelineNodesQueryDto,
  PublicTimelineNodesSearchQueryDto,
} from './dto/public-timeline-query.dto';
import { PublicQuizQueryDto } from './dto/public-quiz-query.dto';
import { SubmitQuizAttemptDto } from './dto/submit-quiz-attempt.dto';
import { OptionalAuthGuard } from '../common/guards/optional-auth.guard';
import type { AuthenticatedRequest } from '../common/access/roles.guard';

const SUMMARY_TRUE_VALUES = new Set(['1', 'true']);

class CheckMapQuickCheckAnswerDto {
  @Allow()
  answer: unknown;
}

/** API công khai (không cần đăng nhập) — chỉ trả nội dung đã xuất bản. */
@ApiTags('Public Content (Trang công khai)')
@Controller('public')
export class PublicContentController {
  constructor(
    private readonly service: PublicContentService,
    private readonly catalogService: PublicArticleCatalogService,
    private readonly revisionHistory: PublicRevisionHistoryService,
    private readonly historicalMapService: PublicHistoricalMapService,
    private readonly timelineQuery: PublicTimelineQueryService,
  ) {}

  @Get('categories')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({ summary: 'Chuyên mục kèm số bài đã xuất bản' })
  getCategories() {
    return this.service.getCategories();
  }

  @Get('categories/:slug')
  @ApiOperation({
    summary: 'Chuyên mục + bài viết (gồm cả chuyên mục con trực tiếp)',
  })
  getCategory(@Param('slug') slug: string) {
    return this.service.getCategoryBySlug(slug);
  }

  @Get('articles')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({
    summary: 'Danh sách bài viết (lọc chuyên mục / tag / từ khoá / nổi bật)',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'slug chuyên mục',
  })
  @ApiQuery({ name: 'tag', required: false, description: 'id tag' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({
    name: 'topicIds',
    required: false,
    description: 'Danh sách topicId phân tách dấu phẩy',
  })
  @ApiQuery({
    name: 'ids',
    required: false,
    description: 'Danh sách ID bài viết phân tách dấu phẩy',
  })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getArticles(
    @Query('category') category?: string,
    @Query('tag') tag?: string,
    @Query('q') q?: string,
    @Query('topicIds') topicIds?: string,
    @Query('ids') ids?: string,
    @Query('featured') featured?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    const parsedTopicIds = topicIds
      ? topicIds
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean)
          .slice(0, ARTICLE_CATALOG_LIMITS.MAX_CSV_VALUES)
      : undefined;
    const parsedIds = ids
      ? ids
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean)
          .slice(0, ARTICLE_CATALOG_LIMITS.MAX_ARTICLE_IDS_LOOKUP)
      : undefined;
    const maxLimit = parsedIds?.length
      ? ARTICLE_CATALOG_LIMITS.MAX_ARTICLE_IDS_LOOKUP
      : parsedTopicIds?.length
        ? 1500
        : 200;
    return this.service.getArticles({
      category,
      tag,
      q,
      topicIds: parsedTopicIds,
      ids: parsedIds,
      featured: featured === 'true',
      limit: limit ? Math.min(limit, maxLimit) : undefined,
    });
  }

  @Get('articles/catalog')
  @ApiOperation({
    summary:
      'Thư viện bài viết phân trang từ Server kèm thống kê số lượng thật theo Chuyên mục, Chủ đề & Thẻ',
  })
  getArticleCatalog(
    @Query() query: PublicArticleCatalogQueryDto,
  ): Promise<PublicArticleCatalogResponseDto> {
    return this.catalogService.queryCatalog(query);
  }

  @Get('articles/:slug/history/:version')
  @ApiOperation({
    summary:
      'Chi tiết thay đổi công khai giữa phiên bản trước và phiên bản chọn của bài viết',
  })
  getArticleVersionDiff(
    @Param('slug') slug: string,
    @Param('version', ParseIntPipe) version: number,
  ) {
    return this.revisionHistory.getArticleVersionDiff(slug, version);
  }

  @Get('articles/:slug/history')
  @ApiOperation({
    summary:
      'Lịch sử phiên bản công khai của bài viết đã xuất bản (chỉ mốc, ngày, mục đổi, người sửa)',
  })
  getArticleHistory(@Param('slug') slug: string) {
    return this.revisionHistory.getArticleHistory(slug);
  }

  @Get('lessons/:slug/history/:version')
  @ApiOperation({
    summary:
      'Chi tiết thay đổi công khai giữa phiên bản trước và phiên bản chọn của bài học',
  })
  getLessonVersionDiff(
    @Param('slug') slug: string,
    @Param('version', ParseIntPipe) version: number,
  ) {
    return this.revisionHistory.getLessonVersionDiff(slug, version);
  }

  @Get('lessons/:slug/history')
  @ApiOperation({
    summary:
      'Lịch sử phiên bản công khai của bài học đã xuất bản (chỉ mốc, ngày, mục đổi, người sửa)',
  })
  getLessonHistory(@Param('slug') slug: string) {
    return this.revisionHistory.getLessonHistory(slug);
  }

  @Get('articles/:slug')
  @ApiOperation({
    summary:
      'Chi tiết bài viết + bài liên quan + bài trước/sau + dòng thời gian chứa bài',
  })
  getArticle(@Param('slug') slug: string) {
    return this.service.getArticleBySlug(slug);
  }

  @Get('blog')
  @ApiOperation({ summary: 'Danh sách blog đã xuất bản' })
  getBlogPosts() {
    return this.service.getBlogPosts();
  }

  @Get('blog/:slug')
  @ApiOperation({ summary: 'Chi tiết blog đã xuất bản' })
  getBlogPostBySlug(@Param('slug') slug: string) {
    return this.service.getBlogPostBySlug(slug);
  }

  @Get('timelines')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({ summary: 'Mọi dòng thời gian đã xuất bản kèm mốc' })
  @ApiQuery({
    name: 'summary',
    required: false,
    description: 'Truyền 1 hoặc true để chỉ lấy thông tin tóm tắt nhẹ',
  })
  @ApiQuery({
    name: 'rootTopicId',
    required: false,
    description: 'Chỉ lấy dòng thời gian thuộc nhánh chủ đề gốc',
  })
  @ApiQuery({
    name: 'nodeLimit',
    required: false,
    type: Number,
    description: 'Giới hạn số mốc trả về trên mỗi dòng thời gian (1–100)',
  })
  getTimelines(
    @Query('summary') summary?: string,
    @Query('rootTopicId') rootTopicId?: string,
    @Query('nodeLimit') nodeLimit?: string,
  ) {
    const isSummary = summary
      ? SUMMARY_TRUE_VALUES.has(summary.trim().toLowerCase())
      : false;
    const normalizedRootTopicId = rootTopicId?.trim() || undefined;
    const trimmedLimit = nodeLimit?.trim();
    const parsedNodeLimit =
      trimmedLimit && /^\d+$/.test(trimmedLimit)
        ? Number.parseInt(trimmedLimit, 10)
        : undefined;
    const validNodeLimit =
      parsedNodeLimit && parsedNodeLimit > 0 ? parsedNodeLimit : undefined;
    if (!isSummary && !normalizedRootTopicId && !validNodeLimit) {
      return this.service.getTimelines();
    }
    return this.service.getTimelines({
      ...(isSummary ? { summary: true } : {}),
      ...(normalizedRootTopicId ? { rootTopicId: normalizedRootTopicId } : {}),
      ...(validNodeLimit ? { nodeLimit: validNodeLimit } : {}),
    });
  }

  // Route tĩnh phải khai báo TRƯỚC 'timelines/:slug' để không bị :slug bắt nhầm.
  @Get('timelines/nodes/search')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({ summary: 'Tìm mốc dòng thời gian (phân trang, bộ lọc)' })
  searchTimelineNodes(@Query() query: PublicTimelineNodesSearchQueryDto) {
    return this.timelineQuery.searchTimelineNodes(query);
  }

  @Get('timelines/compare')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({ summary: 'So sánh hai phạm vi dòng thời gian theo năm' })
  compareTimelines(@Query() query: PublicTimelineCompareQueryDto) {
    return this.timelineQuery.compareTimelines(query);
  }

  @Get('timelines/:slug/nodes')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({ summary: 'Mốc của một dòng thời gian (phân trang)' })
  getTimelineNodes(
    @Param('slug') slug: string,
    @Query() query: PublicTimelineNodesQueryDto,
  ) {
    return this.timelineQuery.getTimelineNodes(slug, query);
  }

  @Get('timelines/:slug')
  @ApiOperation({ summary: 'Một dòng thời gian kèm mốc' })
  getTimeline(@Param('slug') slug: string) {
    return this.service.getTimelineBySlug(slug);
  }

  @Get('tags')
  @ApiOperation({ summary: 'Tag có bài viết đã xuất bản' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getTags(
    @Query('q') q?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.service.getTags({
      q,
      limit: limit ? Math.min(limit, 100) : undefined,
    });
  }

  @Get('historical-map/pins')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({
    summary: 'Danh sách ghim Bản đồ Lịch sử đã xuất bản từ PostgreSQL',
  })
  getHistoricalMapPins(@Query('timelineSlug') timelineSlug?: string) {
    return this.historicalMapService.getPublishedPins(timelineSlug);
  }

  @Get('historical-map/territories')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({
    summary:
      'Danh sách vùng ranh giới lãnh thổ (GeoJSON) đã xuất bản theo Timeline',
  })
  getHistoricalMapTerritories(@Query('timelineSlug') timelineSlug?: string) {
    return this.historicalMapService.getPublishedTerritories(timelineSlug);
  }

  @Get('historical-map/routes')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({
    summary:
      'Danh sách tuyến đường / mũi tên diễn tiến đã xuất bản theo Timeline',
  })
  getHistoricalMapRoutes(@Query('timelineSlug') timelineSlug?: string) {
    return this.historicalMapService.getPublishedRoutes(timelineSlug);
  }

  @Get('historical-map/questions')
  @ApiOperation({
    summary:
      'Danh sách câu hỏi Ôn nhanh công khai (không kèm đáp án) theo Topic slug',
  })
  @ApiQuery({ name: 'topicSlug', required: true, type: String })
  getHistoricalMapQuestions(@Query('topicSlug') topicSlug?: string) {
    return this.historicalMapService.getQuickCheckQuestions(topicSlug);
  }

  @Post('historical-map/questions/:id/check')
  @ApiOperation({
    summary: 'Kiểm tra đáp án một câu hỏi Ôn nhanh trên Bản đồ Lịch sử',
  })
  checkHistoricalMapQuestion(
    @Param('id') questionId: string,
    @Body() dto: CheckMapQuickCheckAnswerDto,
  ) {
    return this.historicalMapService.checkQuickCheckAnswer(
      questionId,
      dto.answer,
    );
  }

  @Get('lessons')
  @ApiOperation({ summary: 'Thư viện bài học đã xuất bản' })
  getLessons() {
    return this.service.getLibraryLessons();
  }

  @Get('topics')
  @Header(CACHE_CONTROL_HEADER, PUBLIC_CACHE_CONTROL_HEADER)
  @ApiOperation({
    summary: 'Toàn bộ cây Chủ đề đã xuất bản (phẳng, FE tự ráp qua parentId)',
  })
  getTopics() {
    return this.service.getTopics();
  }

  @Get('topics/:slug')
  @ApiOperation({ summary: 'Chủ đề + chủ đề con đã xuất bản' })
  getTopic(@Param('slug') slug: string) {
    return this.service.getTopicBySlug(slug);
  }

  @Get('quizzes')
  @ApiOperation({
    summary:
      'Đề luyện tập công khai (scope = PRACTICE, có câu hỏi, thuộc chủ đề đã xuất bản)',
  })
  listQuizzes(@Query() query: PublicQuizQueryDto) {
    return this.service.listPracticeQuizzes(query);
  }

  @Get('quizzes/:id')
  @ApiOperation({
    summary:
      'Chi tiết 1 đề công khai theo ID (bao gồm cả đề Chương / Bài thi vượt cấp Chặng)',
  })
  getPublicQuiz(@Param('id') quizId: string) {
    return this.service.getPublicQuizById(quizId);
  }

  @Post('quizzes/:id/submit')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary: 'Nộp bài khảo thí / luyện tập',
    description:
      'Khách vẫn nộp được; nếu có token thì lượt làm gắn với tài khoản.',
  })
  submitQuiz(
    @Param('id') quizId: string,
    @Body() dto: SubmitQuizAttemptDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.submitQuizAttempt(quizId, dto, req.user?.userId);
  }
}
