import type { SpatialCanvasNode } from '../services/concept-canvas.service';

export const SPATIAL_CANVAS_CACHE_PREFIX = 'hisgo:concept-canvas:draft:v1:';
export const SPATIAL_CANVAS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SPATIAL_CANVAS_MAX_NODES = 30;

const GUEST_SCOPE = 'guest';
const NODE_SEQ_REGEX = /^sc-node-(\d+)$/;

export interface SpatialCanvasCacheSnapshot {
  nodes: SpatialCanvasNode[];
  useGoogleSearch: boolean;
  showSemLayer: boolean;
  updatedAt: number;
}

export function buildSpatialCanvasCacheKey(userId?: string | null): string {
  return `${SPATIAL_CANVAS_CACHE_PREFIX}${userId?.trim() || GUEST_SCOPE}`;
}

function normalizeNodeForCache(node: SpatialCanvasNode): SpatialCanvasNode {
  return {
    ...node,
    loading: false,
    versions: node.versions.map((version) => ({
      ...version,
      animateText: false,
    })),
    versionIndex:
      node.versions.length > 0
        ? Math.min(Math.max(0, node.versionIndex), node.versions.length - 1)
        : 0,
  };
}

function isPersistableNode(node: SpatialCanvasNode): boolean {
  return (
    typeof node.id === 'string' &&
    typeof node.prompt === 'string' &&
    Array.isArray(node.versions) &&
    (node.versions.length > 0 || Boolean(node.error))
  );
}

export function extractMaxSpatialNodeSeq(
  nodes: readonly SpatialCanvasNode[],
): number {
  let maxSeq = 0;
  for (const node of nodes) {
    const match = NODE_SEQ_REGEX.exec(node.id);
    if (!match) continue;
    const seq = Number(match[1]);
    if (Number.isFinite(seq) && seq > maxSeq) {
      maxSeq = seq;
    }
  }
  return maxSeq;
}

export function loadSpatialCanvasCache(
  userId?: string | null,
): SpatialCanvasCacheSnapshot | null {
  if (typeof window === 'undefined') return null;
  const key = buildSpatialCanvasCacheKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SpatialCanvasCacheSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.nodes)) {
      window.localStorage.removeItem(key);
      return null;
    }
    const updatedAt = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
    if (!updatedAt || Date.now() - updatedAt > SPATIAL_CANVAS_CACHE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }

    const validNodes = parsed.nodes
      .filter(isPersistableNode)
      .slice(0, SPATIAL_CANVAS_MAX_NODES)
      .map(normalizeNodeForCache);

    if (validNodes.length === 0) {
      window.localStorage.removeItem(key);
      return null;
    }

    const validIds = new Set(validNodes.map((n) => n.id));
    const repairedNodes = validNodes.map((node) =>
      node.parentId && !validIds.has(node.parentId)
        ? { ...node, parentId: null }
        : node,
    );

    return {
      nodes: repairedNodes,
      useGoogleSearch: Boolean(parsed.useGoogleSearch),
      showSemLayer: parsed.showSemLayer !== false,
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveSpatialCanvasCache(
  snapshot: Omit<SpatialCanvasCacheSnapshot, 'updatedAt'>,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  const key = buildSpatialCanvasCacheKey(userId);
  const persistable = snapshot.nodes
    .filter(isPersistableNode)
    .slice(0, SPATIAL_CANVAS_MAX_NODES)
    .map(normalizeNodeForCache);

  if (persistable.length === 0) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors in private/restricted browsers
    }
    return;
  }

  const payload: SpatialCanvasCacheSnapshot = {
    nodes: persistable,
    useGoogleSearch: Boolean(snapshot.useGoogleSearch),
    showSemLayer: Boolean(snapshot.showSemLayer),
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Gracefully skip caching on QuotaExceededError or disabled storage
  }
}

export function clearSpatialCanvasCache(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(buildSpatialCanvasCacheKey(userId));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Đọc bản nháp theo userId; nếu người dùng vừa đăng nhập mà có bản nháp guest mới hơn
 * (hoặc tài khoản chưa có bản nháp riêng), tự động di trú sang khóa userId và xóa khóa guest.
 */
export function loadOrMigrateSpatialCanvasCache(
  userId?: string | null,
): SpatialCanvasCacheSnapshot | null {
  const cleanUserId = userId?.trim() || null;
  if (!cleanUserId) return loadSpatialCanvasCache(null);

  const userSnap = loadSpatialCanvasCache(cleanUserId);
  const guestSnap = loadSpatialCanvasCache(null);

  if (guestSnap && (!userSnap || guestSnap.updatedAt > userSnap.updatedAt)) {
    saveSpatialCanvasCache(
      {
        nodes: guestSnap.nodes,
        useGoogleSearch: guestSnap.useGoogleSearch,
        showSemLayer: guestSnap.showSemLayer,
      },
      cleanUserId,
    );
    clearSpatialCanvasCache(null);
    return guestSnap;
  }

  return userSnap;
}
