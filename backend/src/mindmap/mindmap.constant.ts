export const MINDMAP_ROUTES = {
  ROOT: 'mindmaps',
  GENERATE_PREVIEW: 'generate-preview',
  BY_ID: ':id',
} as const;

export enum MindmapTemplateType {
  TREE = 'TREE',
  FLOW = 'FLOW',
  SPIDER = 'SPIDER',
  DOUBLE_BUBBLE = 'DOUBLE_BUBBLE',
  BLANK = 'BLANK',
}

export enum MindmapStructure {
  MIND_MAP = 'MIND_MAP',
  TREE_CHART = 'TREE_CHART',
  ORG_CHART = 'ORG_CHART',
  LOGIC_CHART = 'LOGIC_CHART',
  FISHBONE = 'FISHBONE',
  BUBBLE_MAP = 'BUBBLE_MAP',
  FREEFORM = 'FREEFORM',
  TIMELINE = 'TIMELINE',
}

export enum MindmapBranchSide {
  AUTO = 'AUTO',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export enum MindmapMapTheme {
  MODERN_BLUE = 'MODERN_BLUE',
  HISGO_HERITAGE = 'HISGO_HERITAGE',
  RAINBOW_PASTEL = 'RAINBOW_PASTEL',
  DARK_CHALK = 'DARK_CHALK',
  MINIMAL_INK = 'MINIMAL_INK',
  WARM_AMBER = 'WARM_AMBER',
}

export enum MindmapBranchColor {
  CRIMSON = 'CRIMSON',
  GOLD = 'GOLD',
  TEAL = 'TEAL',
  INDIGO = 'INDIGO',
  STONE = 'STONE',
}

export enum MindmapAiEngine {
  GEMINI_FLASH = 'GEMINI_FLASH',
  HEURISTIC = 'HEURISTIC',
}

export enum MindmapApplyMode {
  EXPAND_NODE = 'EXPAND_NODE',
  REPLACE_CANVAS = 'REPLACE_CANVAS',
}

export const MINDMAP_LIMITS = {
  MAX_TITLE_LENGTH: 150,
  MAX_PERIOD_LENGTH: 80,
  MAX_MINDMAPS_PER_USER: 100,
  MAX_GRAPH_BYTES: 262_144,
  MAX_AI_NOTES: 25,
  MAX_AI_ARTICLES: 10,
  MAX_BRANCH_ARTICLES: 3,
  MAX_PARENT_ARTICLES: 2,
  MAX_PARENT_CONTEXT: 500,
  MAX_AI_LESSONS: 5,
  MAX_PROMPT_LENGTH: 4000,
  MAX_AI_BRANCHES: 5,
  DEFAULT_AI_BRANCHES: 3,
  MAX_AI_CHILDREN_PER_BRANCH: 2,
  AI_TIMEOUT_MS: 28_000,
  RAG_RETRIEVE_TIMEOUT_MS: 12_000,
  RAG_TOP_K: 10,
  RAG_DISTANCE_THRESHOLD: 0.62,
} as const;

export const MINDMAP_MESSAGES = {
  NOT_FOUND: 'Không tìm thấy sơ đồ tư duy này.',
  AI_BRANCH_TARGET_REQUIRED: 'Chọn một nút đang có trên sơ đồ để nối nhánh.',
  TOO_MANY_MINDMAPS: 'Bạn đã đạt giới hạn số sơ đồ tối đa.',
  GRAPH_TOO_LARGE: 'Kích thước sơ đồ vượt quá giới hạn cho phép.',
  NO_AI_SOURCES:
    'Vui lòng nhập nội dung / chủ đề bạn muốn xây dựng hoặc chọn tài liệu, ghi chú.',
} as const;

export const MINDMAP_STRICT_SOURCE_DIRECTIVE = `
CHẾ ĐỘ BÁM SÁT TÀI LIỆU ĐÃ CHỌN (STRICT GROUNDING):
- Chỉ xây dựng các nhánh và ghi chú từ thông tin CÓ TRONG [BÀI VIẾT / BÀI HỌC / GHI CHÚ NGƯỜI HỌC ĐÃ CHỌN] bên dưới.
- TUYỆT ĐỐI KHÔNG tự suy diễn thêm sự kiện hay nhân vật ngoài phạm vi tài liệu đã cung cấp.`;
