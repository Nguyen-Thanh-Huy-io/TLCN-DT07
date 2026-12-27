'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import {
  EcosystemCustomEvent,
  type OpenAiAssistantDetail,
} from '@/services/navigation/ecosystem-bridge.facade';
import {
  AI_ASSISTANT_WELCOME_MESSAGE,
  AssistantChatRole,
  resolveContextQuickPrompts,
} from '../constants/ai-assistant.constants';
import { AiAssistantApiService } from '../services/ai-assistant.service';
import type { ChatMessageItem } from '../components/HisgoAiChatWidgetParts';
import {
  buildAiChatCacheKey,
  clearAiChatCache,
  loadOrMigrateAiChatCache,
  saveAiChatCache,
} from '../utils/ai-chat-cache.util';

let chatMsgSeq = 0;
function nextMessageId(prefix: string): string {
  chatMsgSeq += 1;
  return `${prefix}-${Date.now()}-${chatMsgSeq}`;
}

function createInitialMessages(): ChatMessageItem[] {
  return [
    {
      id: 'welcome-msg',
      role: AssistantChatRole.ASSISTANT,
      content: AI_ASSISTANT_WELCOME_MESSAGE,
      quickActions: [
        { label: 'Thẻ ghi nhớ AI', href: '/the-ghi-nho' },
        { label: 'Sơ đồ tư duy AI', href: '/so-do-tu-duy' },
        { label: 'Phòng Luyện tập', href: '/luyen-tap' },
      ],
    },
  ];
}

/** Trích xuất tiêu đề và nội dung chính đang hiển thị trên màn hình để AI hiểu ngữ cảnh trang. */
function extractCurrentPageDomContext(): string {
  if (typeof document === 'undefined') return '';
  const headings: string[] = [];
  const root = document.querySelector('main') ?? document.body;
  root.querySelectorAll('h1, h2, h3').forEach((el) => {
    if (el.closest('[role="dialog"]')) return;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && text.length >= 3 && !headings.includes(text)) {
      headings.push(text);
    }
  });
  const paragraphs: string[] = [];
  root.querySelectorAll('p').forEach((el) => {
    if (el.closest('[role="dialog"]')) return;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && text.length >= 25 && paragraphs.length < 5) {
      paragraphs.push(text);
    }
  });
  return [
    headings.length > 0
      ? `Các mục tiêu đề trên trang: ${headings.slice(0, 8).join(' | ')}`
      : '',
    paragraphs.length > 0 ? `Nội dung chính: ${paragraphs.join(' — ')}` : '',
  ]
    .filter(Boolean)
    .join('. ')
    .slice(0, 1400);
}

const EDITOR_FULLSCREEN_PREFIXES = [
  '/lessons/',
  '/articles/create',
  '/topics/create',
  '/timelines/create',
] as const;

const EXAM_ACTIVE_SELECTOR = '[data-exam-active="true"]';

const BLOCKING_OVERLAY_SELECTOR = [
  '[role="dialog"]:not([data-ai-chat-dialog="true"])',
  '[data-fullscreen-studio="true"]',
  EXAM_ACTIVE_SELECTOR,
  'aside[aria-label="Ngăn đọc Bài viết và Bài học"]',
  'aside[aria-label="Bảng thiết kế Sơ đồ tư duy"]',
  '.sk-toc-drawer',
].join(', ');

const MOBILE_BOTTOM_BAR_SELECTOR = '[data-exam-mobile-bar="true"]';
const MAP_AI_DOCK_SELECTOR = '[data-map-ai-dock="true"]';

const MAP_DOCK_ATTR_OPEN = 'data-map-drawer-open';
const MAP_DOCK_ATTR_EXPANDED = 'data-map-drawer-expanded';
const MAP_DOCK_ATTR_WIDE = 'data-map-drawer-wide';
const MAP_DOCK_ATTR_TIMELINE = 'data-map-has-timeline';
const ATTR_TRUE_VALUE = 'true';

export interface MapAiDockState {
  readonly active: boolean;
  readonly drawerOpen: boolean;
  readonly drawerExpanded: boolean;
  readonly drawerWide: boolean;
  readonly hasTimeline: boolean;
}

const INACTIVE_MAP_DOCK_STATE: MapAiDockState = {
  active: false,
  drawerOpen: false,
  drawerExpanded: false,
  drawerWide: false,
  hasTimeline: false,
};

function readMapDockState(): MapAiDockState {
  const dockEl = document.querySelector(MAP_AI_DOCK_SELECTOR);
  if (!dockEl) return INACTIVE_MAP_DOCK_STATE;
  return {
    active: true,
    drawerOpen: dockEl.getAttribute(MAP_DOCK_ATTR_OPEN) === ATTR_TRUE_VALUE,
    drawerExpanded: dockEl.getAttribute(MAP_DOCK_ATTR_EXPANDED) === ATTR_TRUE_VALUE,
    drawerWide: dockEl.getAttribute(MAP_DOCK_ATTR_WIDE) === ATTR_TRUE_VALUE,
    hasTimeline: dockEl.getAttribute(MAP_DOCK_ATTR_TIMELINE) === ATTR_TRUE_VALUE,
  };
}

function isSameMapDockState(a: MapAiDockState, b: MapAiDockState): boolean {
  return (
    a.active === b.active &&
    a.drawerOpen === b.drawerOpen &&
    a.drawerExpanded === b.drawerExpanded &&
    a.drawerWide === b.drawerWide &&
    a.hasTimeline === b.hasTimeline
  );
}

function useOverlayLayoutState(pathname: string | null): {
  hasBlockingOverlay: boolean;
  hasMobileBottomBar: boolean;
  isExamActive: boolean;
  mapDockState: MapAiDockState;
} {
  const [state, setState] = useState({
    hasBlockingOverlay: false,
    hasMobileBottomBar: false,
    isExamActive: false,
    mapDockState: INACTIVE_MAP_DOCK_STATE,
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const check = () => {
      const hasBlockingOverlay = Boolean(
        document.querySelector(BLOCKING_OVERLAY_SELECTOR),
      );
      const hasMobileBottomBar = Boolean(
        document.querySelector(MOBILE_BOTTOM_BAR_SELECTOR),
      );
      const isExamActive = Boolean(
        document.querySelector(EXAM_ACTIVE_SELECTOR),
      );
      const mapDockState = readMapDockState();
      setState((prev) =>
        prev.hasBlockingOverlay === hasBlockingOverlay &&
        prev.hasMobileBottomBar === hasMobileBottomBar &&
        prev.isExamActive === isExamActive &&
        isSameMapDockState(prev.mapDockState, mapDockState)
          ? prev
          : { hasBlockingOverlay, hasMobileBottomBar, isExamActive, mapDockState },
      );
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-exam-active',
        'data-exam-mobile-bar',
        'data-map-ai-dock',
        MAP_DOCK_ATTR_OPEN,
        MAP_DOCK_ATTR_EXPANDED,
        MAP_DOCK_ATTR_WIDE,
        MAP_DOCK_ATTR_TIMELINE,
      ],
    });
    return () => observer.disconnect();
  }, [pathname]);

  return state;
}

export function useHisgoAiChatWidget() {
  const pathname = usePathname();
  const user = useAuthSession();
  const quickPrompts = resolveContextQuickPrompts(pathname, Boolean(user));
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>(
    createInitialMessages,
  );
  const [input, setInput] = useState('');
  const [useGoogleSearch, setUseGoogleSearch] = useState(false);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cacheUserId = user?.id ?? null;
  const cacheKey = buildAiChatCacheKey(cacheUserId);
  const hydratedKeyRef = useRef<string | null>(null);
  const { hasBlockingOverlay, hasMobileBottomBar, isExamActive, mapDockState } =
    useOverlayLayoutState(pathname);
  const isEditorRoute = EDITOR_FULLSCREEN_PREFIXES.some((prefix) =>
    pathname?.startsWith(prefix),
  );

  useEffect(() => {
    if (user === undefined) return;
    if (hydratedKeyRef.current === cacheKey) return;
    hydratedKeyRef.current = cacheKey;

    const cached = loadOrMigrateAiChatCache(cacheUserId);
    void Promise.resolve().then(() => {
      if (cached && cached.messages.length > 0) {
        setMessages(cached.messages);
        setUseGoogleSearch(cached.useGoogleSearch);
        return;
      }
      setMessages(createInitialMessages());
      setUseGoogleSearch(false);
    });
  }, [cacheKey, cacheUserId, user]);

  useEffect(() => {
    if (hydratedKeyRef.current !== cacheKey) return;
    saveAiChatCache({ messages, useGoogleSearch }, cacheUserId);
  }, [cacheKey, cacheUserId, messages, useGoogleSearch]);

  useEffect(() => {
    if (!isExamActive || !open) return undefined;
    const timer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [isExamActive, open]);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, open, sending]);

  const handleSend = async (rawText?: string, forceGoogleSearch = false) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    const effectiveGoogleSearch = forceGoogleSearch || useGoogleSearch;
    if (forceGoogleSearch && !useGoogleSearch) {
      setUseGoogleSearch(true);
    }

    const userMsg: ChatMessageItem = {
      id: nextMessageId('u'),
      role: AssistantChatRole.USER,
      content: text,
    };

    const recentHistory = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    if (!rawText) setInput('');
    setSending(true);

    try {
      const pageContext = extractCurrentPageDomContext();
      const res = await AiAssistantApiService.chat({
        message: text,
        currentPath: pathname || '/',
        ...(pageContext ? { pageContext } : {}),
        history: recentHistory,
        useGoogleSearch: effectiveGoogleSearch,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('a'),
          role: AssistantChatRole.ASSISTANT,
          content: res.reply || 'Sử Gia AI chưa nhận được phản hồi hợp lệ.',
          engine: res.engine,
          suggestGoogleFallback: res.suggestGoogleFallback,
          retryPrompt: res.suggestGoogleFallback ? text : undefined,
          suggestedLinks: res.suggestedLinks,
          sourceCitations: res.sourceCitations,
          inlineCitations: res.inlineCitations,
          webSources: res.webSources,
          webSearchQueries: res.webSearchQueries,
          quickActions: res.quickActions,
        },
      ]);
    } catch (err) {
      const rawError = extractErrorMessage(err, '');
      const isTechnicalError =
        !rawError ||
        /^(Request failed|timeout of|Network Error|canceled)/i.test(rawError);
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('err'),
          role: AssistantChatRole.ASSISTANT,
          content: isTechnicalError
            ? 'Xin lỗi, kết nối tới Sử Gia AI đang tạm gián đoạn hoặc phản hồi chậm. Bạn vui lòng thử lại sau giây lát nhé!'
            : rawError,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => {
    clearAiChatCache(cacheUserId);
    setMessages(createInitialMessages());
  };

  const sendRef = useRef(handleSend);
  useEffect(() => {
    sendRef.current = handleSend;
  });

  useEffect(() => {
    const onOpenAi = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      if (typeof document !== 'undefined' && document.querySelector(EXAM_ACTIVE_SELECTOR)) {
        return;
      }
      const detail: OpenAiAssistantDetail | undefined = event.detail;
      const promptText = detail?.prompt?.trim();
      if (!promptText) return;
      setOpen(true);
      if (detail?.autoSend !== false) {
        setTimeout(() => {
          void sendRef.current(promptText);
        }, 60);
      } else {
        setInput(promptText);
      }
    };
    window.addEventListener(EcosystemCustomEvent.OPEN_AI_CHAT, onOpenAi);
    return () => window.removeEventListener(EcosystemCustomEvent.OPEN_AI_CHAT, onOpenAi);
  }, []);

  return {
    expanded,
    handleReset,
    handleSend,
    hasMobileBottomBar,
    mapDockState,
    hidden: isExamActive || (!open && (isEditorRoute || hasBlockingOverlay)),
    input,
    messages,
    open: isExamActive ? false : open,
    quickPrompts,
    scrollRef,
    sending,
    setExpanded,
    setInput,
    setOpen,
    setUseGoogleSearch,
    useGoogleSearch,
  };
}
