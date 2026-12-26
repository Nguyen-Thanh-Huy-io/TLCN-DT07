/**
 * Facade điều phối tập trung toàn bộ liên kết chéo giữa 6 phân hệ HISGO:
 * Học tập ⇄ Khám phá ⇄ Dòng thời gian ⇄ Sơ đồ tư duy ⇄ Thẻ ghi nhớ SM-2 ⇄ Cộng đồng & Sử Gia AI.
 * Loại bỏ hoàn toàn magic string và chống Open Redirect ở mọi điểm chuyển hướng.
 */

import {
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
} from '@/constants/routes';

export enum BridgeQueryParam {
  TOPIC = 'topic',
  RETURN_TO = 'returnTo',
  TAB = 'tab',
  AI_PROMPT = 'aiPrompt',
  AI_TOPIC = 'aiTopic',
  FROM_WRONG_QUIZ = 'fromWrongQuiz',
  ASK_TITLE = 'askTitle',
  REF_TITLE = 'refTitle',
  REF_HREF = 'refHref',
  TAG = 'tag',
  QUERY = 'q',
}

export enum BridgeAccountTabValue {
  MINDMAPS = 'so-do-tu-duy',
  FLASHCARDS = 'the-ghi-nho',
  HISTORY = 'lich-su',
  BOOKMARKS = 'tu-lieu',
}

export enum EcosystemCustomEvent {
  OPEN_AI_CHAT = 'hisgo:open-ai-chat',
}

export interface OpenAiAssistantDetail {
  prompt: string;
  autoSend?: boolean;
}

const BASE_PATHS = {
  LOGIN: '/login',
  CURRICULUM: '/chuong-trinh-hoc',
  PRACTICE: '/luyen-tap',
  FLASHCARDS: '/the-ghi-nho',
  MINDMAPS: '/so-do-tu-duy',
  ARTICLES: '/bai-viet',
  TIMELINE: '/dong-thoi-gian',
  PERIOD_PREFIX: '/giai-doan',
  CONCEPT_CANVAS: '/kham-pha-khai-niem',
  COMMUNITY: '/cong-dong',
  ACCOUNT: '/tai-khoan',
} as const;

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

/** Chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng `/` (chặn `//`, `/\`, control chars hoặc giao thức ngoài). */
export function sanitizeInternalHref(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (CONTROL_CHAR_REGEX.test(raw)) return null;
  const trimmed = raw.trim();
  if (!/^\/(?![/\\])/.test(trimmed) || trimmed.includes('\\')) return null;
  return trimmed;
}

/** Bọc liên kết cần tài khoản qua `/login?redirect=...` nếu người dùng hiện là khách. */
export function withAuthRedirect(isAuthenticated: boolean, targetHref: string): string {
  const safeTarget = sanitizeInternalHref(targetHref) ?? BASE_PATHS.ACCOUNT;
  if (isAuthenticated) return safeTarget;
  return `${BASE_PATHS.LOGIN}?redirect=${encodeURIComponent(safeTarget)}`;
}

export const EcosystemBridgeFacade = {
  curriculumByTopic(topicId?: string | null): string {
    if (!topicId?.trim()) return BASE_PATHS.CURRICULUM;
    const params = new URLSearchParams({ [BridgeQueryParam.TOPIC]: topicId.trim() });
    return `${BASE_PATHS.CURRICULUM}?${params.toString()}`;
  },

  practiceByTopic(topicId?: string | null, returnTo?: string | null): string {
    const params = new URLSearchParams();
    if (topicId?.trim()) params.set(BridgeQueryParam.TOPIC, topicId.trim());
    const safeReturn = sanitizeInternalHref(returnTo);
    if (safeReturn) params.set(BridgeQueryParam.RETURN_TO, safeReturn);
    const qs = params.toString();
    return qs ? `${BASE_PATHS.PRACTICE}?${qs}` : BASE_PATHS.PRACTICE;
  },

  periodDetail(slug?: string | null): string {
    return slug?.trim()
      ? `${BASE_PATHS.PERIOD_PREFIX}/${encodeURIComponent(slug.trim())}`
      : BASE_PATHS.TIMELINE;
  },

  conceptCanvas(query: string): string {
    const clean = query.trim();
    if (!clean) return BASE_PATHS.CONCEPT_CANVAS;
    const params = new URLSearchParams({ [BridgeQueryParam.QUERY]: clean });
    return `${BASE_PATHS.CONCEPT_CANVAS}?${params.toString()}`;
  },

  articlesByKeyword(keyword: string): string {
    const clean = keyword.trim().replace(/^#/, '');
    if (!clean) return BASE_PATHS.ARTICLES;
    const params = new URLSearchParams({ [BridgeQueryParam.QUERY]: clean });
    return `${BASE_PATHS.ARTICLES}?${params.toString()}`;
  },

  mindmapAiCreate(prompt: string, isAuthenticated: boolean): string {
    const params = new URLSearchParams({
      [PRACTICE_WORKSPACE_TAB_PARAM]: PracticeWorkspaceTab.MINDMAPS,
    });
    const clean = prompt.trim();
    if (clean) params.set(BridgeQueryParam.AI_PROMPT, clean.slice(0, 150));
    const target = `${BASE_PATHS.PRACTICE}?${params.toString()}`;
    return withAuthRedirect(isAuthenticated, target);
  },

  flashcardAiCreate(
    options: { topic?: string | null; fromWrongQuiz?: boolean },
    isAuthenticated: boolean,
  ): string {
    const params = new URLSearchParams({
      [PRACTICE_WORKSPACE_TAB_PARAM]: PracticeWorkspaceTab.FLASHCARDS,
    });
    const cleanTopic = options.topic?.trim();
    if (cleanTopic) params.set(BridgeQueryParam.AI_TOPIC, cleanTopic.slice(0, 180));
    if (options.fromWrongQuiz) params.set(BridgeQueryParam.FROM_WRONG_QUIZ, '1');
    const target = `${BASE_PATHS.PRACTICE}?${params.toString()}`;
    return withAuthRedirect(isAuthenticated, target);
  },

  communityAsk(
    options: {
      askTitle: string;
      refTitle: string;
      refHref: string;
      tag?: string | null;
    },
    isAuthenticated: boolean,
  ): string {
    const params = new URLSearchParams();
    if (options.askTitle.trim()) {
      params.set(BridgeQueryParam.ASK_TITLE, options.askTitle.trim().slice(0, 180));
    }
    if (options.refTitle.trim()) {
      params.set(BridgeQueryParam.REF_TITLE, options.refTitle.trim().slice(0, 180));
    }
    const safeRef = sanitizeInternalHref(options.refHref);
    if (safeRef) params.set(BridgeQueryParam.REF_HREF, safeRef);
    const cleanTag = options.tag?.trim().replace(/^#/, '');
    if (cleanTag) params.set(BridgeQueryParam.TAG, cleanTag.slice(0, 60));
    return withAuthRedirect(isAuthenticated, `${BASE_PATHS.COMMUNITY}?${params.toString()}`);
  },

  openAiAssistant(prompt: string, autoSend = true): void {
    if (typeof window === 'undefined') return;
    const clean = prompt.trim();
    if (!clean) return;
    window.dispatchEvent(
      new CustomEvent<OpenAiAssistantDetail>(EcosystemCustomEvent.OPEN_AI_CHAT, {
        detail: { prompt: clean, autoSend },
      }),
    );
  },
} as const;
