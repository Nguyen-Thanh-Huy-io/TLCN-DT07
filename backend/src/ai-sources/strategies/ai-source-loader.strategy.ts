import { AiSourceCatalogItem, AiSourceKind } from '../ai-source.constant';

export interface AiSourceCatalogSearchOpts {
  q?: string;
  onlySaved?: boolean;
  limit: number;
}

export interface AiSourceLoaderStrategy {
  readonly kind: AiSourceKind;
  searchCatalog(
    userId: string,
    opts: AiSourceCatalogSearchOpts,
  ): Promise<AiSourceCatalogItem[]>;
}
