import { Module } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { AiSourceCatalogController } from './ai-source-catalog.controller';
import { AiSourceCatalogService } from './ai-source-catalog.service';
import { AiSourceResolverService } from './ai-source-resolver.service';
import { AiSourceStrategyRegistry } from './strategies/ai-source-strategy.registry';
import { ArticleSourceStrategy } from './strategies/article-source.strategy';
import { LessonSourceStrategy } from './strategies/lesson-source.strategy';
import { NoteSourceStrategy } from './strategies/note-source.strategy';
import { WrongQuizSourceStrategy } from './strategies/wrong-quiz-source.strategy';

// PrismaService + RedisService được khai báo để AuthGuard trên controller hoạt động độc lập.
@Module({
  controllers: [AiSourceCatalogController],
  providers: [
    AiSourceCatalogService,
    AiSourceResolverService,
    AiSourceStrategyRegistry,
    ArticleSourceStrategy,
    LessonSourceStrategy,
    NoteSourceStrategy,
    WrongQuizSourceStrategy,
    PrismaService,
    RedisService,
  ],
  exports: [AiSourceResolverService, AiSourceCatalogService],
})
export class AiSourcesModule {}
