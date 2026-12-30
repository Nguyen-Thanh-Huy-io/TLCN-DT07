'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BadgeCheck,
  Bell,
  Check,
  CheckCircle,
  ExternalLink,
  Heart,
  HelpCircle,
  Layers,
  MessageCircle,
  MessageSquare,
  ShieldAlert,
  Target,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from '@/constants/api-url';
import api from '@/services/api';
import { PublicAuthService } from '@/services/auth/public-auth.service';
import { getSafeExternalHref } from '@/utils/common';
import { LEARNING_ROUTES } from '@/constants/routes';
import { appToast } from '@/components/common/AppToastHost';
import {
  NotificationType,
  NotificationFilterTab,
  NotificationBellVariant,
} from '@/constants/enums';
import { REMINDER_PREF_STORAGE_KEY } from '@/features/flashcards/constants/flashcard.constants';
import {
  FLASHCARD_REMINDER_PREF_EVENT,
  readFlashcardReminderPref,
  shouldShowFlashcardReminder,
  type ReminderPreference,
} from '@/features/flashcards/utils/flashcard-reminder-pref.util';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface FlashcardDueReminder {
  dueCount: number;
  totalDueCount?: number;
  hasOverflow?: boolean;
  deckCount: number;
  hardCount?: number;
  estimatedMinutes?: number;
  linkUrl: string;
}

export interface NotificationBellProps {
  variant?: NotificationBellVariant | 'header' | 'topbar';
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case NotificationType.NEW_QUESTION:
      return <HelpCircle size={14} className="text-indigo-600" />;
    case NotificationType.NEW_REPLY:
      return <MessageSquare size={14} className="text-blue-600" />;
    case NotificationType.OFFICIAL_REPLY:
      return <BadgeCheck size={14} className="text-[#7A1F24]" />;
    case NotificationType.BLOG_COMMENT:
      return <MessageCircle size={14} className="text-sky-600" />;
    case NotificationType.POST_LIKED:
      return <Heart size={14} className="text-rose-600 fill-rose-500" />;
    case NotificationType.NEW_FOLLOWER:
      return <UserPlus size={14} className="text-amber-700" />;
    case NotificationType.CONTENT_APPROVED:
      return <CheckCircle size={14} className="text-emerald-600" />;
    case NotificationType.CONTENT_VIOLATION:
      return <ShieldAlert size={14} className="text-red-700" />;
    case NotificationType.CONTENT_REJECTED:
      return <AlertCircle size={14} className="text-rose-600" />;
    case NotificationType.ACHIEVEMENT_UNLOCKED:
      return <Trophy size={14} className="text-[#B8893F]" />;
    case NotificationType.GOAL_COMPLETED:
      return <Target size={14} className="text-emerald-700" />;
    default:
      return <Bell size={14} className="text-amber-600" />;
  }
};

const formatRelativeTime = (dateStr: string) => {
  try {
    const then = new Date(dateStr).getTime();
    const now = Date.now();
    const diffSec = Math.max(1, Math.floor((now - then) / 1000));
    if (diffSec < 60) return 'Vừa xong';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} giờ trước`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 7) return `${diffDay} ngày trước`;
    return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  } catch {
    return 'Vừa xong';
  }
};

/**
 * Badge hiển thị số lượng thông báo phong cách mạng xã hội (Facebook, X, Instagram)
 * - Tự động hiển thị 99+ nếu vượt quá 99
 * - Có viền trắng nổi bật
 * - Hiệu ứng rung nảy (bump) và sóng lan tỏa (ping) khi có thông báo mới
 */
function NotificationBadge({ count, isBumping }: { count: number; isBumping: boolean }) {
  if (count <= 0) return null;
  const displayCount = count > 99 ? '99+' : count;

  return (
    <span
      className={`absolute -top-1.5 -right-1.5 z-10 flex items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-rose-600 font-extrabold text-white ring-2 ring-white shadow-md transition-all duration-300 pointer-events-none select-none ${
        count > 9 ? 'h-4.5 min-w-[20px] px-1 text-[10px]' : 'h-4.5 w-4.5 text-[11px]'
      } ${isBumping ? 'scale-125 ring-red-300' : 'scale-100'}`}
      style={{ height: '18px', minWidth: count > 9 ? '20px' : '18px' }}
    >
      {/* Sóng ping lan tỏa gây chú ý khi vừa nhận thông báo mới */}
      {isBumping && (
        <span className="absolute inset-0 rounded-full bg-rose-500 opacity-75 animate-ping pointer-events-none" />
      )}
      <span className="relative z-10 leading-none">{displayCount}</span>
    </span>
  );
}

function FlashcardReminderBanner({
  reminder,
  dismissed,
  onNavigate,
  onDismiss,
}: {
  reminder: FlashcardDueReminder | null;
  dismissed: boolean;
  onNavigate: () => void;
  onDismiss: () => void;
}) {
  if (!reminder || reminder.dueCount <= 0 || dismissed) return null;
  const countLabel = reminder.hasOverflow ? `${reminder.dueCount}+` : `${reminder.dueCount}`;
  const minutes = reminder.estimatedMinutes ?? Math.max(1, Math.round((reminder.dueCount * 20) / 60));
  const hardCount = reminder.hardCount ?? 0;

  return (
    <div className="relative border-b border-[#E2D5B8] bg-gradient-to-r from-[#FFF9EC] to-[#FAF1DC] px-4 py-3">
      <button
        type="button"
        onClick={onDismiss}
        title="Ẩn nhắc nhở hôm nay"
        aria-label="Ẩn nhắc nhở ôn tập"
        className="absolute right-2.5 top-2.5 rounded-full p-1 text-stone-400 transition hover:bg-black/5 hover:text-stone-700 cursor-pointer"
      >
        <X size={13} />
      </button>
      <Link
        href={reminder.linkUrl || LEARNING_ROUTES.FLASHCARDS}
        onClick={onNavigate}
        className="flex items-start gap-3 pr-5"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7A1F24] text-[#F3DEAB] shadow-2xs">
          <Layers size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="text-xs font-extrabold text-[#4E1015]">
              Lịch ôn tập SM-2 hôm nay
            </strong>
            <span className="rounded-full bg-[#7A1F24] px-2 py-0.5 text-[10px] font-bold text-white">
              {countLabel} thẻ · ~{minutes} phút
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-[#5C4E3C] leading-snug">
            Hôm nay có <strong>{countLabel} thẻ</strong> đã học đến hạn ôn lại (~{minutes} phút).
            {hardCount > 0 && (
              <>
                {' '}
                Gồm <strong>{hardCount} thẻ hay quên</strong> nên xem trước.
              </>
            )}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#7A1F24]">
            Ôn tập ngay <ExternalLink size={10} />
          </span>
        </div>
      </Link>
    </div>
  );
}

const ESCAPE_KEY = 'Escape';

function NotificationDropdownHeader({
  unreadCount,
  filterTab,
  onFilterChange,
  onMarkAllRead,
}: {
  unreadCount: number;
  filterTab: NotificationFilterTab;
  onFilterChange: (tab: NotificationFilterTab) => void;
  onMarkAllRead: () => void;
}) {
  const unreadLabel = unreadCount > 99 ? '99+' : unreadCount;
  const isAll = filterTab === NotificationFilterTab.ALL;
  const isUnread = filterTab === NotificationFilterTab.UNREAD;

  return (
    <div className="border-b border-stone-100 bg-stone-50/90 px-4 pt-3.5 pb-2.5">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-stone-900">Thông báo</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
              {unreadLabel} mới
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900 transition-colors"
          >
            <Check size={13} /> Đã đọc hết
          </button>
        )}
      </div>

      {/* Bộ lọc Tab phong cách mạng xã hội (Tất cả / Chưa đọc) */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onFilterChange(NotificationFilterTab.ALL)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
            isAll
              ? 'bg-stone-900 text-white shadow-sm'
              : 'bg-stone-200/70 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Tất cả
        </button>
        <button
          type="button"
          onClick={() => onFilterChange(NotificationFilterTab.UNREAD)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition-all flex items-center gap-1.5 ${
            isUnread
              ? 'bg-red-600 text-white shadow-sm'
              : 'bg-stone-200/70 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Chưa đọc
          {unreadCount > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                isUnread ? 'bg-white/25 text-white' : 'bg-red-600 text-white'
              }`}
            >
              {unreadLabel}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

function useDropdownDismiss(
  ref: React.RefObject<HTMLDivElement | null>,
  open: boolean,
  onClose: () => void,
) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onCloseRef.current();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ESCAPE_KEY) {
        onCloseRef.current();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [ref, open]);
}

function readPrefFromCustomEvent(event: Event): ReminderPreference {
  const detail = (event as CustomEvent<ReminderPreference>).detail;
  if (detail && typeof detail.enabled === 'boolean' && typeof detail.time === 'string') {
    return detail;
  }
  return readFlashcardReminderPref();
}

function useFlashcardReminderPrefSync(onPrefChanged: () => void) {
  const [reminderPref, setReminderPref] = useState<ReminderPreference>(() =>
    readFlashcardReminderPref(),
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const onPrefChangedRef = useRef(onPrefChanged);

  useEffect(() => {
    onPrefChangedRef.current = onPrefChanged;
  }, [onPrefChanged]);

  useEffect(() => {
    const applyNextPref = (next: ReminderPreference) => {
      setReminderPref(next);
      setNowTick(Date.now());
      onPrefChangedRef.current();
    };

    const handleCustomEvent = (event: Event) => {
      applyNextPref(readPrefFromCustomEvent(event));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === REMINDER_PREF_STORAGE_KEY) {
        applyNextPref(readFlashcardReminderPref());
      }
    };

    window.addEventListener(FLASHCARD_REMINDER_PREF_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorage);
    const tickTimer = window.setInterval(() => setNowTick(Date.now()), 60_000);

    return () => {
      window.removeEventListener(FLASHCARD_REMINDER_PREF_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(tickTimer);
    };
  }, []);

  const refreshNow = () => setNowTick(Date.now());

  return { reminderPref, nowTick, refreshNow };
}

export function NotificationBell({ variant = NotificationBellVariant.HEADER }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [flashcardReminder, setFlashcardReminder] = useState<FlashcardDueReminder | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const { reminderPref, nowTick, refreshNow } = useFlashcardReminderPrefSync(() =>
    setReminderDismissed(false),
  );
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => PublicAuthService.getCurrentUser());
  const [isBumping, setIsBumping] = useState(false);
  const [filterTab, setFilterTab] = useState<NotificationFilterTab>(NotificationFilterTab.ALL);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const bumpTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasConnectedOnceRef = useRef(false);

  const triggerBump = () => {
    setIsBumping(true);
    if (bumpTimeoutRef.current) clearTimeout(bumpTimeoutRef.current);
    bumpTimeoutRef.current = setTimeout(() => setIsBumping(false), 900);
  };

  const fetchNotifications = async () => {
    if (!PublicAuthService.getCurrentUser()) {
      setNotifications([]);
      setUnreadCount(0);
      setFlashcardReminder(null);
      return;
    }

    try {
      setLoading(true);
      const res = await api.get('/notifications?limit=25');
      const data = res.data?.data ?? res.data;
      setNotifications(data.items || []);
      setUnreadCount(data.unreadCount || 0);
      setFlashcardReminder(data.flashcardReminder ?? null);
    } catch {
      // Bỏ qua lỗi nếu chưa đăng nhập hoặc mạng tạm thời gián đoạn
    } finally {
      setLoading(false);
    }
  };

  const handleMarkOne = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  // Lắng nghe thay đổi đăng nhập / đăng xuất
  useEffect(() => {
    const unsubscribe = PublicAuthService.subscribe(() => {
      setCurrentUser(PublicAuthService.getCurrentUser());
    });
    return () => unsubscribe();
  }, []);

  // Thiết lập kết nối Socket.io thời gian thực
  useEffect(() => {
    const accessToken = PublicAuthService.getAccessToken();
    if (!currentUser?.id || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    void Promise.resolve().then(() => void fetchNotifications());

    const socket = io(API_BASE_URL, {
      auth: (cb) => cb({ token: PublicAuthService.getAccessToken() ?? '' }),
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socketRef.current = socket;

    hasConnectedOnceRef.current = false;
    socket.on('connect', () => {
      socket.emit('join-user-room', { userId: currentUser.id });
      if (hasConnectedOnceRef.current) {
        void fetchNotifications();
      } else {
        hasConnectedOnceRef.current = true;
      }
    });

    socket.on('notification:new', (newNotif: NotificationItem) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === newNotif.id)) return prev;
        return [newNotif, ...prev];
      });
      setUnreadCount((c) => c + 1);

      // Kích hoạt hiệu ứng nảy số và sóng radar
      triggerBump();

      // Hiển thị popup thông báo nổi toàn cục ở góc dưới bên trái
      appToast.notification({
        id: newNotif.id,
        title: newNotif.title,
        message: newNotif.message,
        linkUrl: newNotif.linkUrl,
        onLinkClick: () => void handleMarkOne(newNotif.id),
      });
    });

    return () => {
      socket.emit('leave-user-room', { userId: currentUser.id });
      socket.disconnect();
      socketRef.current = null;
      if (bumpTimeoutRef.current) {
        clearTimeout(bumpTimeoutRef.current);
      }
    };
  }, [currentUser?.id]);

  // Polling phụ trợ (mỗi 60s) đề phòng rớt socket
  useEffect(() => {
    if (!currentUser?.id) return;
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  useDropdownDismiss(dropdownRef, open, () => setOpen(false));

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  // Lọc theo tab Tất cả / Chưa đọc
  const displayedNotifications = notifications.filter((n) => {
    if (filterTab === NotificationFilterTab.UNREAD) return !n.isRead;
    return true;
  });

  const hasFlashcardReminder =
    !reminderDismissed &&
    shouldShowFlashcardReminder(flashcardReminder, reminderPref, new Date(nowTick));
  const badgeCount = unreadCount + Number(hasFlashcardReminder);

  const toggleOpen = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    refreshNow();
    if (nextOpen) fetchNotifications();
  };

  return (
    <>
      <div ref={dropdownRef} className="relative inline-flex items-center">
        {variant === NotificationBellVariant.TOPBAR ? (
          <button
            type="button"
            onClick={toggleOpen}
            className="relative icon-btn focus:outline-none"
            title="Thông báo"
            aria-label="Xem thông báo"
          >
            <Bell size={16} />
            <NotificationBadge count={badgeCount} isBumping={isBumping} />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#F5EEDC] transition-colors hover:bg-white/10 hover:text-[#FFF6E3] focus:outline-none"
            title="Thông báo"
            aria-label="Xem thông báo"
          >
            <Bell size={18} />
            <NotificationBadge count={badgeCount} isBumping={isBumping} />
          </button>
        )}

        {open && (
          <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border border-stone-200/90 bg-white shadow-2xl z-50 overflow-hidden text-sm animate-in fade-in zoom-in-95 duration-150">
            {/* Header thông báo */}
            <NotificationDropdownHeader
              unreadCount={unreadCount}
              filterTab={filterTab}
              onFilterChange={setFilterTab}
              onMarkAllRead={handleMarkAllRead}
            />

            {/* Nhắc lịch ôn tập Thẻ ghi nhớ SM-2 ghim đầu hộp thông báo */}
            <FlashcardReminderBanner
              reminder={hasFlashcardReminder ? flashcardReminder : null}
              dismissed={reminderDismissed || !hasFlashcardReminder}
              onNavigate={() => setOpen(false)}
              onDismiss={() => setReminderDismissed(true)}
            />

            {/* Danh sách thông báo */}
            <div className="max-h-84 overflow-y-auto divide-y divide-stone-100">
              {loading && notifications.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-400">Đang tải thông báo…</div>
              ) : displayedNotifications.length === 0 && !hasFlashcardReminder ? (
                <div className="p-8 text-center text-xs text-stone-400">
                  {filterTab === NotificationFilterTab.UNREAD ? 'Không có thông báo chưa đọc nào.' : 'Bạn chưa có thông báo nào.'}
                </div>
              ) : (
                displayedNotifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleMarkOne(n.id)}
                    className={`p-3.5 transition-colors hover:bg-stone-50 cursor-pointer flex items-start gap-3 relative ${
                      !n.isRead ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    {/* Icon đại diện tròn nổi bật */}
                    <div className="flex-shrink-0 mt-0.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm border border-stone-200/60">
                        {getNotificationIcon(n.type)}
                      </span>
                    </div>

                    {/* Nội dung thông báo */}
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="text-xs text-stone-800 leading-snug">
                        <strong className="font-semibold text-stone-900 mr-1">{n.title}</strong>
                        {n.message}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-stone-400">
                        <span className="font-medium text-stone-500">{formatRelativeTime(n.createdAt)}</span>
                        {(() => {
                          const safeLink = getSafeExternalHref(n.linkUrl);
                          if (!safeLink) return null;
                          return (
                            <>
                              <span>•</span>
                              <Link
                                href={safeLink}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMarkOne(n.id);
                                  setOpen(false);
                                }}
                                className="inline-flex items-center gap-0.5 text-amber-700 font-semibold hover:underline"
                              >
                                Xem chi tiết <ExternalLink size={10} />
                              </Link>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Chấm xanh mạng xã hội báo chưa đọc */}
                    {!n.isRead && (
                      <span
                        className="absolute right-3.5 top-5 h-2.5 w-2.5 rounded-full bg-blue-600 shadow-sm flex-shrink-0"
                        title="Chưa đọc"
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
