import { AI_SOURCE_LIMITS, AiSourceKind } from './ai-source.constant';
import { AiSourceCatalogController } from './ai-source-catalog.controller';
import { AiSourceCatalogService } from './ai-source-catalog.service';
import type { AiSourceStrategyRegistry } from './strategies/ai-source-strategy.registry';

describe('AiSourceCatalogService & AiSourceCatalogController', () => {
  const mockStrategy = {
    searchCatalog: jest.fn(),
  };

  const mockRegistry = {
    get: jest.fn(() => mockStrategy),
  } as unknown as AiSourceStrategyRegistry;

  let service: AiSourceCatalogService;
  let controller: AiSourceCatalogController;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AiSourceCatalogService(mockRegistry);
    controller = new AiSourceCatalogController(service);
  });

  it('gọi đúng strategy theo kind và dùng DEFAULT_CATALOG_LIMIT khi thiếu limit', async () => {
    mockStrategy.searchCatalog.mockResolvedValue([
      { id: 'art-1', title: 'Hai Bà Trưng' },
    ]);

    const result = await service.searchCatalog('user-1', {
      kind: AiSourceKind.ARTICLE,
      q: 'Hai Bà Trưng',
    });

    expect(mockRegistry.get).toHaveBeenCalledWith(AiSourceKind.ARTICLE);
    expect(mockStrategy.searchCatalog).toHaveBeenCalledWith('user-1', {
      q: 'Hai Bà Trưng',
      onlySaved: false,
      limit: AI_SOURCE_LIMITS.DEFAULT_CATALOG_LIMIT,
    });
    expect(result).toHaveLength(1);
  });

  it('controller chuyển tiếp userId và query onlySaved/limit vào service', async () => {
    mockStrategy.searchCatalog.mockResolvedValue([]);

    await controller.searchCatalog(
      { user: { userId: 'user-99' } },
      { kind: AiSourceKind.NOTE, onlySaved: true, limit: 12 },
    );

    expect(mockRegistry.get).toHaveBeenCalledWith(AiSourceKind.NOTE);
    expect(mockStrategy.searchCatalog).toHaveBeenCalledWith('user-99', {
      q: undefined,
      onlySaved: true,
      limit: 12,
    });
  });
});
