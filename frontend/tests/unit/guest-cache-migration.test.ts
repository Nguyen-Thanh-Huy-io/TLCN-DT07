import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSpatialCanvasCacheKey,
  loadOrMigrateSpatialCanvasCache,
  loadSpatialCanvasCache,
  saveSpatialCanvasCache,
} from '@/features/mindmap/utils/spatial-canvas-cache.util';
import {
  buildAiChatCacheKey,
  loadAiChatCache,
  loadOrMigrateAiChatCache,
  saveAiChatCache,
} from '@/features/ai-assistant/utils/ai-chat-cache.util';
import { AssistantChatRole } from '@/features/ai-assistant/constants/ai-assistant.constants';
import {
  ConceptCanvasEngine,
  type SpatialCanvasNode,
} from '@/features/mindmap/services/concept-canvas.service';

const SAMPLE_NODE: SpatialCanvasNode = {
  id: 'sc-node-1',
  parentId: null,
  prompt: 'Cách mạng công nghiệp',
  x: 100,
  y: 100,
  loading: false,
  error: null,
  versions: [
    {
      periodLabel: 'TK XVIII–XIX',
      text: 'Bước ngoặt lớn của nhân loại.',
      prompts: [],
      imageUrl: null,
      engine: ConceptCanvasEngine.GEMINI_AI,
      matchedArticles: [],
      matchedTimelineNodes: [],
      webSources: [],
      animateText: false,
    },
  ],
  versionIndex: 0,
};

describe('guest -> user cache migration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('di trú bản nháp SpatialConceptCanvas từ guest sang userId khi đăng nhập và xóa khóa guest', () => {
    saveSpatialCanvasCache(
      { nodes: [SAMPLE_NODE], useGoogleSearch: true, showSemLayer: false },
      null,
    );
    expect(window.localStorage.getItem(buildSpatialCanvasCacheKey(null))).not.toBeNull();

    const migrated = loadOrMigrateSpatialCanvasCache('user-123');
    expect(migrated?.nodes).toHaveLength(1);
    expect(migrated?.nodes[0].prompt).toBe('Cách mạng công nghiệp');
    expect(migrated?.useGoogleSearch).toBe(true);
    expect(migrated?.showSemLayer).toBe(false);

    // Khóa guest đã xóa, khóa user-123 đã lưu
    expect(loadSpatialCanvasCache(null)).toBeNull();
    expect(loadSpatialCanvasCache('user-123')?.nodes).toHaveLength(1);
  });

  it('di trú lịch sử chat Sử Gia AI từ guest sang userId khi guest mới hơn hoặc user chưa có dữ liệu', () => {
    saveAiChatCache(
      {
        messages: [
          { id: 'u-1', role: AssistantChatRole.USER, content: 'Nhà Trần thành lập năm nào?' },
        ],
        useGoogleSearch: false,
      },
      null,
    );

    const migrated = loadOrMigrateAiChatCache('user-456');
    expect(migrated?.messages).toHaveLength(1);
    expect(migrated?.messages[0].content).toBe('Nhà Trần thành lập năm nào?');

    expect(window.localStorage.getItem(buildAiChatCacheKey(null))).toBeNull();
    expect(loadAiChatCache('user-456')?.messages).toHaveLength(1);
  });
});
