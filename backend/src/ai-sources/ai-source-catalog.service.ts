import { Injectable } from '@nestjs/common';
import { AI_SOURCE_LIMITS } from './ai-source.constant';
import { QueryAiSourceCatalogDto } from './dto/ai-source-catalog.dto';
import { AiSourceStrategyRegistry } from './strategies/ai-source-strategy.registry';

@Injectable()
export class AiSourceCatalogService {
  constructor(private readonly registry: AiSourceStrategyRegistry) {}

  searchCatalog(userId: string, query: QueryAiSourceCatalogDto) {
    const strategy = this.registry.get(query.kind);
    return strategy.searchCatalog(userId, {
      q: query.q,
      onlySaved: Boolean(query.onlySaved),
      limit: query.limit ?? AI_SOURCE_LIMITS.DEFAULT_CATALOG_LIMIT,
    });
  }
}
