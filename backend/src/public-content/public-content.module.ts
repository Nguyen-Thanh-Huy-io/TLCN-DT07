import { Module } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { PublicContentController } from './public-content.controller';
import { PublicContentService } from './public-content.service';
import { PublicArticleCatalogService } from './public-article-catalog.service';
import { PublicQuizService } from './public-quiz.service';
import { PublicTimelineService } from './public-timeline.service';
import { PublicTimelineQueryService } from './public-timeline-query.service';
import { ArticleAdjacencyService } from './article-adjacency.service';
import { PublicRevisionHistoryService } from './public-revision-history.service';
import { PublicHistoricalMapService } from './public-historical-map.service';

@Module({
  controllers: [PublicContentController],
  providers: [
    PublicContentService,
    PublicArticleCatalogService,
    PublicTimelineService,
    PublicTimelineQueryService,
    PublicQuizService,
    ArticleAdjacencyService,
    PublicRevisionHistoryService,
    PublicHistoricalMapService,
    PrismaService,
    RedisService,
  ],
})
export class PublicContentModule {}
