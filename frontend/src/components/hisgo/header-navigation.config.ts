'use client';

import {
  GraduationCap,
  Target,
  Users,
  Newspaper,
  type LucideIcon,
} from 'lucide-react';
import { NavLinkId, NavigationPillarId } from '@/constants/enums';
import { COMMUNITY_ROUTES, LEARNING_ROUTES, LEGACY_LEARNING_PATHS } from '@/constants/routes';

export const PRACTICE_ROUTE = LEARNING_ROUTES.PRACTICE;

export interface NavigationSubItem {
  id: string;
  label: string;
  href: string;
  description: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavigationPillar {
  id: NavigationPillarId | NavLinkId;
  label: string;
  href?: string;
  subItems?: NavigationSubItem[];
  isDropdown?: boolean;
}

export const NAVIGATION_PILLARS: NavigationPillar[] = [
  {
    id: NavigationPillarId.LEARNING,
    label: 'Học tập',
    isDropdown: true,
    subItems: [
      {
        id: NavLinkId.CURRICULUM,
        label: 'Chương trình học',
        href: LEARNING_ROUTES.CURRICULUM,
        description: 'Lộ trình bài học theo khối lớp & chuyên đề',
        icon: GraduationCap,
      },
      {
        id: NavLinkId.QUIZ,
        label: 'Không gian Ôn luyện',
        href: LEARNING_ROUTES.PRACTICE,
        description: 'Đề thi trắc nghiệm, Thẻ ghi nhớ SM-2 & Sơ đồ tư duy AI',
        icon: Target,
        badge: '3 công cụ',
      },
    ],
  },
  {
    id: NavigationPillarId.TIMELINE,
    label: 'Dòng thời gian',
    href: '/dong-thoi-gian',
  },
  {
    id: NavigationPillarId.COMMUNITY,
    label: 'Cộng đồng',
    isDropdown: true,
    subItems: [
      {
        id: NavLinkId.COMMUNITY,
        label: 'Diễn đàn thảo luận',
        href: COMMUNITY_ROUTES.FEED,
        description: 'Hỏi đáp & chia sẻ kiến thức cùng cộng đồng',
        icon: Users,
      },
      {
        id: NavLinkId.BLOG,
        label: 'Góc nhìn & Blog',
        href: '/blog',
        description: 'Bài viết chuyên sâu & góc phân tích sử liệu',
        icon: Newspaper,
      },
    ],
  },
];

export const MOBILE_HOME_LINK = {
  id: NavLinkId.EXPLORE,
  label: 'Trang chủ',
  href: '/',
};

export function isLearningActive(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith(LEARNING_ROUTES.CURRICULUM) ||
    pathname.startsWith('/bai-hoc') ||
    pathname.startsWith(LEARNING_ROUTES.PRACTICE) ||
    pathname.startsWith(LEGACY_LEARNING_PATHS.FLASHCARDS) ||
    pathname.startsWith(LEGACY_LEARNING_PATHS.MINDMAPS) ||
    pathname.startsWith('/trac-nghiem')
  );
}

export function isTimelineActive(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.startsWith('/dong-thoi-gian') || pathname.startsWith('/giai-doan');
}

export function isCommunityActive(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.startsWith('/cong-dong') || pathname.startsWith('/blog');
}

export function isExploreActive(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/bai-viet') ||
    pathname.startsWith('/kham-pha-khai-niem') ||
    pathname.startsWith('/ban-do-lich-su')
  );
}
