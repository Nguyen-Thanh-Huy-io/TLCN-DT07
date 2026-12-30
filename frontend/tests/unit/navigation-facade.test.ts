import { describe, expect, it } from 'vitest';
import { APP_ROUTES, NavigationPageKey } from '@/constants/routes';
import { NavGroupId } from '@/constants/ui-theme';
import { canAccessCmsPageByPolicy } from '@/services/auth/cms-rbac.policy';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import { navigationFacade } from '@/services/navigation/navigation-strategy.service';

describe('NavigationFacade & Dashboard CMS navigation', () => {
  it('đưa nhóm Tổng quan (/cms) lên đầu Sidebar trái', () => {
    const groups = navigationFacade.getNavGroups();
    const firstGroup = groups[0];

    expect(firstGroup.id).toBe(NavGroupId.DASHBOARD);
    expect(firstGroup.items).toHaveLength(1);
    expect(firstGroup.items[0]).toMatchObject({
      label: 'Tổng quan',
      page: NavigationPageKey.CMS,
      route: APP_ROUTES.CMS,
    });
  });

  it('tô sáng đúng mục Tổng quan khi đang ở /cms hoặc /dashboard', () => {
    expect(navigationFacade.resolveActiveSidebarPage(NavigationPageKey.CMS)).toBe(
      NavigationPageKey.CMS,
    );
    expect(
      navigationFacade.resolveActiveSidebarPage(NavigationPageKey.DASHBOARD),
    ).toBe(NavigationPageKey.CMS);
  });

  it('trả về breadcrumb tiêu đề Tổng quan cho trang /cms', () => {
    expect(navigationFacade.resolveBreadcrumb(NavigationPageKey.CMS).pageTitle).toBe(
      'Tổng quan',
    );
  });

  it('cho phép mọi vai trò nhân sự CMS truy cập /cms và chặn học viên thường', () => {
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CMS, USER_ROLE.MODERATOR)).toBe(
      true,
    );
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CMS, USER_ROLE.ADMIN)).toBe(
      true,
    );
    expect(
      canAccessCmsPageByPolicy(NavigationPageKey.CMS, USER_ROLE.SUPERADMIN),
    ).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CMS, USER_ROLE.USER)).toBe(
      false,
    );
  });

  it('tách nhóm Kiểm duyệt & Cộng đồng chứa Hàng chờ duyệt và Quản lý Blog giữa Kho dữ liệu và Hệ thống', () => {
    const groups = navigationFacade.getNavGroups();
    const knowledgeIndex = groups.findIndex(
      (group) => group.id === NavGroupId.KNOWLEDGE,
    );
    const communityIndex = groups.findIndex(
      (group) => group.id === NavGroupId.COMMUNITY,
    );
    const systemIndex = groups.findIndex(
      (group) => group.id === NavGroupId.SYSTEM,
    );

    expect(communityIndex).toBe(knowledgeIndex + 1);
    expect(systemIndex).toBe(communityIndex + 1);

    const communityGroup = groups[communityIndex];
    expect(communityGroup.label).toBe('KIỂM DUYỆT & CỘNG ĐỒNG');
    expect(communityGroup.items.map((item) => item.id)).toEqual([
      'nav-review',
      'nav-blogs',
    ]);
    expect(communityGroup.items[1]).toMatchObject({
      label: 'Quản lý Blog',
      page: NavigationPageKey.BLOGS,
      route: APP_ROUTES.BLOGS,
    });

    const systemGroup = groups[systemIndex];
    expect(systemGroup.items.map((item) => item.id)).toEqual([
      'nav-authors',
      'nav-users',
      'nav-gamification',
    ]);

    expect(
      navigationFacade.resolveActiveSidebarPage(NavigationPageKey.BLOGS),
    ).toBe(NavigationPageKey.BLOGS);
    expect(
      navigationFacade.resolveBreadcrumb(NavigationPageKey.BLOGS).pageTitle,
    ).toBe('Quản lý Blog');
  });
});
