import type { ChatMessageItem } from '../components/HisgoAiChatWidgetParts';
import { AssistantChatRole } from '../constants/ai-assistant.constants';

export const AI_CHAT_CACHE_PREFIX = 'hisgo:ai-chat:history:v1:';
export const AI_CHAT_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const AI_CHAT_MAX_MESSAGES = 30;

const GUEST_SCOPE = 'guest';
const VALID_ROLES = new Set<string>(Object.values(AssistantChatRole));

export interface AiChatCacheSnapshot {
  messages: ChatMessageItem[];
  useGoogleSearch: boolean;
  updatedAt: number;
}

export function buildAiChatCacheKey(userId?: string | null): string {
  return `${AI_CHAT_CACHE_PREFIX}${userId?.trim() || GUEST_SCOPE}`;
}

function isValidMessage(item: unknown): item is ChatMessageItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<ChatMessageItem>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.role === 'string' &&
    VALID_ROLES.has(candidate.role) &&
    typeof candidate.content === 'string'
  );
}

export function loadAiChatCache(
  userId?: string | null,
): AiChatCacheSnapshot | null {
  if (typeof window === 'undefined') return null;
  const key = buildAiChatCacheKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AiChatCacheSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.messages)) {
      window.localStorage.removeItem(key);
      return null;
    }
    const updatedAt = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
    if (!updatedAt || Date.now() - updatedAt > AI_CHAT_CACHE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }

    const validMessages = parsed.messages
      .filter(isValidMessage)
      .slice(-AI_CHAT_MAX_MESSAGES);

    if (validMessages.length === 0) {
      window.localStorage.removeItem(key);
      return null;
    }

    return {
      messages: validMessages,
      useGoogleSearch: Boolean(parsed.useGoogleSearch),
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveAiChatCache(
  snapshot: Omit<AiChatCacheSnapshot, 'updatedAt'>,
  userId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  const key = buildAiChatCacheKey(userId);
  const validMessages = snapshot.messages
    .filter(isValidMessage)
    .slice(-AI_CHAT_MAX_MESSAGES);

  const hasConversation =
    validMessages.some((m) => m.role === AssistantChatRole.USER) ||
    snapshot.useGoogleSearch;

  if (!hasConversation) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors
    }
    return;
  }

  const payload: AiChatCacheSnapshot = {
    messages: validMessages,
    useGoogleSearch: Boolean(snapshot.useGoogleSearch),
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Gracefully skip caching on QuotaExceededError or disabled storage
  }
}

export function clearAiChatCache(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(buildAiChatCacheKey(userId));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Đọc lịch sử chat theo userId; nếu người dùng vừa đăng nhập và có lịch sử guest mới hơn
 * (hoặc tài khoản chưa có lịch sử riêng), tự động di trú sang khóa userId và xóa khóa guest.
 */
export function loadOrMigrateAiChatCache(
  userId?: string | null,
): AiChatCacheSnapshot | null {
  const cleanUserId = userId?.trim() || null;
  if (!cleanUserId) return loadAiChatCache(null);

  const userSnap = loadAiChatCache(cleanUserId);
  const guestSnap = loadAiChatCache(null);

  if (guestSnap && (!userSnap || guestSnap.updatedAt > userSnap.updatedAt)) {
    saveAiChatCache(
      {
        messages: guestSnap.messages,
        useGoogleSearch: guestSnap.useGoogleSearch,
      },
      cleanUserId,
    );
    clearAiChatCache(null);
    return guestSnap;
  }

  return userSnap;
}
