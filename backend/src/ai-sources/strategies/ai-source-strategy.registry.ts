import { BadRequestException, Injectable } from '@nestjs/common';
import { AI_SOURCE_MESSAGES, AiSourceKind } from '../ai-source.constant';
import type { AiSourceLoaderStrategy } from './ai-source-loader.strategy';
import { ArticleSourceStrategy } from './article-source.strategy';
import { LessonSourceStrategy } from './lesson-source.strategy';
import { NoteSourceStrategy } from './note-source.strategy';
import { WrongQuizSourceStrategy } from './wrong-quiz-source.strategy';

@Injectable()
export class AiSourceStrategyRegistry {
  private readonly strategies: ReadonlyMap<
    AiSourceKind,
    AiSourceLoaderStrategy
  >;

  constructor(
    articleStrategy: ArticleSourceStrategy,
    lessonStrategy: LessonSourceStrategy,
    noteStrategy: NoteSourceStrategy,
    wrongQuizStrategy: WrongQuizSourceStrategy,
  ) {
    this.strategies = new Map<AiSourceKind, AiSourceLoaderStrategy>([
      [articleStrategy.kind, articleStrategy],
      [lessonStrategy.kind, lessonStrategy],
      [noteStrategy.kind, noteStrategy],
      [wrongQuizStrategy.kind, wrongQuizStrategy],
    ]);
  }

  get(kind: AiSourceKind): AiSourceLoaderStrategy {
    const strategy = this.strategies.get(kind);
    if (!strategy) {
      throw new BadRequestException(AI_SOURCE_MESSAGES.UNSUPPORTED_KIND);
    }
    return strategy;
  }
}
