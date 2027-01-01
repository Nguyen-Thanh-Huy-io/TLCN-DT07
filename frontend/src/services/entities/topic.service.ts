import api, { parsePaginatedResponse, type PaginatedResult } from '../api';
import { TagItem, TopicItem } from '@/types/models';
import { ContentStatus } from '@/constants/enums';
import type { ContentStatusValue } from './article.service';
import type { RevisionPendingResponse } from './content-revision.service';
import type {
  MapRouteLinePattern,
  MapRouteStyle,
} from '@/features/lessons/types/block-builder.types';

export interface CreateTopicDto {
  parentId?: string;
  name: string;
  description?: string;
  coverImageUrl?: string;
  isSequential?: boolean;
  displayOrder?: number;
  status?: ContentStatus;
}

export const TOPIC_ERROR_CODES = {
  HAS_DEPENDENTS: 'TOPIC_HAS_DEPENDENTS',
} as const;

export const TOPIC_DEPENDENT_ACTION = {
  ARCHIVE: 'ARCHIVE',
  DELETE: 'DELETE',
} as const;

export type TopicDependentAction =
  (typeof TOPIC_DEPENDENT_ACTION)[keyof typeof TOPIC_DEPENDENT_ACTION];

export interface TopicDependentItem {
  id: string;
  title: string;
  status: ContentStatus;
}

export interface TopicDependentsResponse {
  topicId: string;
  topicName: string;
  publishedOnly: boolean;
  total: number;
  children: TopicDependentItem[];
  lessons: TopicDependentItem[];
  timelines: TopicDependentItem[];
  articles: TopicDependentItem[];
}

export function isTopicHasDependentsError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const response = (error as { response?: { status?: number; data?: { code?: string } } }).response;
  return (
    response?.status === 409 ||
    response?.data?.code === TOPIC_ERROR_CODES.HAS_DEPENDENTS
  );
}

export interface UpdateTopicDto {
  parentId?: string | null;
  name?: string;
  description?: string;
  coverImageUrl?: string;
  isSequential?: boolean;
  displayOrder?: number;
  status?: ContentStatus;
  archiveReason?: string;
}

export class TopicApiService {
  /**
   * Lấy danh sách Chủ đề có phân trang và lọc theo Chủ đề cha
   */
  static async getTopics(params?: {
    page?: number;
    limit?: number;
    search?: string;
    parentId?: string;
    isRootOnly?: boolean;
    status?: ContentStatus;
  }): Promise<PaginatedResult<TopicItem>> {
    const res = await api.get('/topics', { params });
    return parsePaginatedResponse<TopicItem>(res.data);
  }

  /**
   * Lấy cấu trúc Cây Tri thức phân cấp (Composite Tree) của các chủ đề
   */
  static async getTopicTree(): Promise<TopicItem[]> {
    const res = await api.get('/topics/tree');
    return res.data?.data || res.data || [];
  }

  /**
   * Lấy chi tiết một Chủ đề theo ID
   */
  static async getTopicById(id: string): Promise<TopicItem> {
    const res = await api.get(`/topics/${id}`);
    return res.data?.data || res.data;
  }

  /**
   * Tạo mới một Chủ đề
   */
  static async createTopic(dto: CreateTopicDto): Promise<TopicItem> {
    const res = await api.post('/topics', dto);
    return res.data?.data || res.data;
  }

  /**
   * Cập nhật thông tin một Chủ đề.
   * Nội dung đang xuất bản + biên tập viên sửa → trả RevisionPendingResponse (xem isRevisionPending).
   */
  static async updateTopic(
    id: string,
    dto: UpdateTopicDto,
  ): Promise<TopicItem | RevisionPendingResponse> {
    const res = await api.patch(`/topics/${id}`, dto);
    return res.data?.data || res.data;
  }

  /**
   * Lấy danh sách nội dung phụ thuộc đang chặn Lưu trữ / Xóa Chủ đề
   */
  static async getDependents(
    id: string,
    publishedOnly = false,
  ): Promise<TopicDependentsResponse> {
    const res = await api.get(`/topics/${id}/dependents`, {
      params: { publishedOnly: String(publishedOnly) },
    });
    return res.data?.data || res.data;
  }

  /**
   * Xóa một Chủ đề
   */
  static async deleteTopic(id: string): Promise<void> {
    await api.delete(`/topics/${id}`);
  }

  /**
   * Gắn danh sách chủ đề con vào một chủ đề cha
   */
  static async assignChildren(
    parentId: string,
    childIds: string[],
  ): Promise<{ count: number; message: string }> {
    const res = await api.post(`/topics/${parentId}/children`, { childIds });
    return res.data?.data || res.data;
  }

  /**
   * Tách một chủ đề con khỏi chủ đề cha để trở thành chủ đề gốc độc lập
   */
  static async removeChild(
    parentId: string,
    childId: string,
  ): Promise<{ message: string }> {
    const res = await api.delete(`/topics/${parentId}/children/${childId}`);
    return res.data?.data || res.data;
  }

  /**
   * Sắp xếp lại thứ tự hiển thị của các chủ đề (Batch Reordering)
   */
  static async reorderTopics(
    items: { id: string; displayOrder: number }[],
  ): Promise<{ count: number; message: string }> {
    const res = await api.patch('/topics/reorder', { items });
    return res.data?.data || res.data;
  }
}

// --- Merged from tag.service.ts ---
export const TAG_QUERY_MAX_LIMIT = 100;

export interface CreateTagDto {
  name: string;
  description?: string;
  colorHex?: string;
}

export class TagApiService {
  static async getTags(search?: string): Promise<TagItem[]> {
    const res = await api.get('/tags', {
      params: { limit: TAG_QUERY_MAX_LIMIT, search: search || undefined },
    });
    return parsePaginatedResponse<TagItem>(res.data).items;
  }

  static async getTagsPaginated(params: {
    page?: number;
    limit?: number;
    search?: string;
  } = {}): Promise<PaginatedResult<TagItem>> {
    const res = await api.get('/tags', {
      params: {
        page: params.page ?? 1,
        limit: params.limit ?? 25,
        search: params.search?.trim() || undefined,
      },
    });
    return parsePaginatedResponse<TagItem>(res.data);
  }

  static async createTag(dto: CreateTagDto): Promise<TagItem> {
    const res = await api.post('/tags', dto);
    return res.data?.data || res.data;
  }

  static async updateTag(id: string, dto: CreateTagDto): Promise<TagItem> {
    const res = await api.patch(`/tags/${id}`, dto);
    return res.data?.data || res.data;
  }

  static async deleteTag(id: string): Promise<void> {
    await api.delete(`/tags/${id}`);
  }

  static async getLessonTags(lessonId: string): Promise<TagItem[]> {
    const res = await api.get(`/lessons/${lessonId}/tags`);
    const payload = res.data?.data ?? res.data;
    const list = Array.isArray(payload) ? payload : payload?.items || [];
    return list.map((row: TagItem & { tag?: TagItem }) => row.tag ?? row);
  }

  static async attachTagsToLesson(lessonId: string, tagIds: string[]): Promise<void> {
    await api.post(`/lessons/${lessonId}/tags`, { tagIds });
  }
}

// --- Merged from timeline.service.ts ---
export interface TimelineNodeArticleRef {
  id: string;
  title: string;
  slug: string;
  status: ContentStatusValue;
}

export interface TimelineNodeItem {
  id?: string;
  articleId: string | null;
  articleIds?: string[];
  title: string;
  description: string | null;
  imageUrl: string | null;
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
  displayOrder?: number;
  article?: TimelineNodeArticleRef | null;
  articles?: Array<{ article: TimelineNodeArticleRef }>;
}

export interface TimelineItem {
  id: string;
  topicId?: string | null;
  topic?: { id: string; name: string; slug: string } | null;
  title: string;
  slug: string;
  description: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  status: ContentStatusValue;
  authorId?: string | null;
  author?: { id: string; username: string; fullName?: string | null; role?: string | null } | null;
  /** Tên người duyệt dòng thời gian — trả từ backend khi nội dung đã được duyệt. */
  reviewerName?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  nodes?: TimelineNodeItem[];
  _count?: { nodes: number };
}

export interface TimelinePayload {
  topicId?: string | null;
  title: string;
  slug?: string;
  description?: string | null;
  coverImageUrl?: string | null;
  displayOrder?: number;
  status?: ContentStatusValue;
  nodes?: Array<Omit<TimelineNodeItem, 'displayOrder' | 'article' | 'articles'>>;
}

export enum TimelineMapPinKind {
  PROVINCE = 'PROVINCE',
  CAPITAL = 'CAPITAL',
  BATTLE = 'BATTLE',
  HERITAGE = 'HERITAGE',
  LANDMARK = 'LANDMARK',
}

export const TIMELINE_MAP_PIN_PRECISION = {
  EXACT: 'EXACT',
  APPROXIMATE: 'APPROXIMATE',
} as const;

export type TimelineMapPinPrecision =
  (typeof TIMELINE_MAP_PIN_PRECISION)[keyof typeof TIMELINE_MAP_PIN_PRECISION];

export interface TimelineMapPinMetadata {
  sourceText?: string | null;
  sourceUrl?: string | null;
  precision?: TimelineMapPinPrecision | null;
  roleLabel?: string | null;
  timeLabel?: string | null;
  emoji?: string | null;
  articleIds?: string[] | null;
}

export interface TimelineMapPinItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  latitude: number;
  longitude: number;
  pinKind: TimelineMapPinKind;
  topicId: string | null;
  timelineId: string | null;
  timelineNodeId?: string | null;
  timelineNode?: { id: string; title: string; dateText: string | null } | null;
  articleId: string | null;
  article?: { id: string; title: string; slug: string; status?: ContentStatusValue } | null;
  articles?: { id: string; title: string; slug: string; status?: ContentStatusValue }[];
  isPublished: boolean;
  displayOrder: number;
  metadata?: TimelineMapPinMetadata | null;
}

export interface UpsertTimelineMapPinInput {
  title: string;
  slug?: string;
  summary?: string | null;
  latitude: number;
  longitude: number;
  pinKind?: TimelineMapPinKind;
  timelineNodeId?: string | null;
  articleId?: string | null;
  isPublished?: boolean;
  displayOrder?: number;
  metadata?: TimelineMapPinMetadata | null;
}

export interface TimelineMapTerritoryItem {
  id: string;
  name: string;
  subtitle?: string | null;
  areaKm2?: number | null;
  adminCenter?: string | null;
  changeNote?: string | null;
  sourceText?: string | null;
  strokeColor: string;
  fillColor: string;
  fillOpacity?: number;
  dashed?: boolean;
  startYear?: number | null;
  endYear?: number | null;
  labelLat?: number | null;
  labelLng?: number | null;
  timelineNodeId?: string | null;
  boundaryScope?: 'VIETNAM' | 'WORLD' | null;
  boundaryIds?: string[] | null;
  geoJson?: Record<string, unknown> | null;
}

export interface TimelineMapRouteItem {
  id: string;
  fromPinId: string;
  toPinId: string;
  style: MapRouteStyle;
  color?: string | null;
  linePattern?: MapRouteLinePattern | null;
  animated?: boolean;
  label?: string | null;
  curved?: boolean;
  timelineNodeId?: string | null;
}

const unwrapTimeline = <T,>(res: { data: { data?: T } & T }): T => (res.data?.data ?? res.data) as T;

export const TimelineApiService = {
  async list(query: { page?: number; limit?: number; search?: string; status?: ContentStatusValue; mine?: boolean } = {}): Promise<PaginatedResult<TimelineItem>> {
    return parsePaginatedResponse<TimelineItem>((await api.get('/timelines', { params: query })).data);
  },
  async get(id: string): Promise<TimelineItem> {
    return unwrapTimeline(await api.get(`/timelines/${id}`));
  },
  async create(payload: TimelinePayload): Promise<TimelineItem> {
    return unwrapTimeline(await api.post('/timelines', payload));
  },
  /** Nội dung đang xuất bản + biên tập viên sửa → trả RevisionPendingResponse (xem isRevisionPending). */
  async update(
    id: string,
    payload: Partial<TimelinePayload> & {
      rejectionReason?: string | null;
      archiveReason?: string;
      mapPins?: Record<string, unknown>[];
      territories?: TimelineMapTerritoryItem[];
      routes?: TimelineMapRouteItem[];
    },
  ): Promise<TimelineItem | RevisionPendingResponse> {
    return unwrapTimeline(await api.patch(`/timelines/${id}`, payload));
  },
  async review(
    id: string,
    payload: {
      status: ContentStatus.PUBLISHED | ContentStatus.REJECTED | ContentStatus.DRAFT;
      rejectionReason?: string;
    },
  ): Promise<TimelineItem> {
    return unwrapTimeline(await api.patch(`/timelines/${id}/review`, payload));
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/timelines/${id}`);
  },
  async listMapPins(timelineId: string): Promise<TimelineMapPinItem[]> {
    const payload = unwrapTimeline<TimelineMapPinItem[]>(await api.get(`/timelines/${timelineId}/map-pins`));
    return Array.isArray(payload) ? payload : [];
  },
  async createMapPin(timelineId: string, body: UpsertTimelineMapPinInput): Promise<TimelineMapPinItem> {
    return unwrapTimeline(await api.post(`/timelines/${timelineId}/map-pins`, body));
  },
  async updateMapPin(
    timelineId: string,
    pinId: string,
    body: Partial<UpsertTimelineMapPinInput>,
  ): Promise<TimelineMapPinItem> {
    return unwrapTimeline(await api.patch(`/timelines/${timelineId}/map-pins/${pinId}`, body));
  },
  async deleteMapPin(timelineId: string, pinId: string): Promise<void> {
    await api.delete(`/timelines/${timelineId}/map-pins/${pinId}`);
  },
  async getMapTerritories(timelineId: string): Promise<TimelineMapTerritoryItem[]> {
    const payload = unwrapTimeline<TimelineMapTerritoryItem[]>(
      await api.get(`/timelines/${timelineId}/map-territories`),
    );
    return Array.isArray(payload) ? payload : [];
  },
  async saveMapTerritories(
    timelineId: string,
    territories: TimelineMapTerritoryItem[],
  ): Promise<TimelineMapTerritoryItem[]> {
    const payload = unwrapTimeline<TimelineMapTerritoryItem[]>(
      await api.put(`/timelines/${timelineId}/map-territories`, { territories }),
    );
    return Array.isArray(payload) ? payload : [];
  },
  async getMapRoutes(timelineId: string): Promise<TimelineMapRouteItem[]> {
    const payload = unwrapTimeline<TimelineMapRouteItem[]>(
      await api.get(`/timelines/${timelineId}/map-routes`),
    );
    return Array.isArray(payload) ? payload : [];
  },
  async saveMapRoutes(
    timelineId: string,
    routes: TimelineMapRouteItem[],
  ): Promise<TimelineMapRouteItem[]> {
    const payload = unwrapTimeline<TimelineMapRouteItem[]>(
      await api.put(`/timelines/${timelineId}/map-routes`, { routes }),
    );
    return Array.isArray(payload) ? payload : [];
  },
  async loadStaticGeoJson(path: string): Promise<unknown> {
    try {
      const res = await api.get(path, { baseURL: '' });
      return res.data ?? null;
    } catch {
      return null;
    }
  },
};
