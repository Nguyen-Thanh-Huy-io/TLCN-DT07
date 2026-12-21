import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import {
  buildUrlWithReturnTo,
  consumeRouteScroll,
  sanitizeInternalReturnUrl,
  saveRouteScroll,
} from '@/utils/navigation-state.util';
import {
  LEARNING_ROUTES,
  MINDMAP_OPEN_ID_PARAM,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
  mindmapStudioRoute,
} from '@/constants/routes';
import {
  AppToastHost,
  AppToastVariant,
  appToast,
} from '@/components/common/AppToastHost';

describe('navigation-state.util', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('sanitizeInternalReturnUrl chấp nhận đường dẫn nội bộ và chặn open-redirect', () => {
    expect(sanitizeInternalReturnUrl('/cong-dong')).toBe('/cong-dong');
    expect(sanitizeInternalReturnUrl('  /bai-viet?page=2#top  ')).toBe('/bai-viet?page=2#top');
    expect(sanitizeInternalReturnUrl('//evil.com')).toBeNull();
    expect(sanitizeInternalReturnUrl('https://evil.com/path')).toBeNull();
    expect(sanitizeInternalReturnUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeInternalReturnUrl('')).toBeNull();
    expect(sanitizeInternalReturnUrl(null)).toBeNull();
  });

  it('buildUrlWithReturnTo gắn query returnTo đúng định dạng và bỏ qua returnTo không hợp lệ', () => {
    expect(buildUrlWithReturnTo('/blog/su-viet', '/cong-dong')).toBe(
      '/blog/su-viet?returnTo=%2Fcong-dong',
    );
    expect(buildUrlWithReturnTo('/blog/su-viet?tab=doc', '/cong-dong?page=2')).toBe(
      '/blog/su-viet?tab=doc&returnTo=%2Fcong-dong%3Fpage%3D2',
    );
    expect(buildUrlWithReturnTo('/blog/su-viet', '//evil.com')).toBe('/blog/su-viet');
  });

  it('saveRouteScroll và consumeRouteScroll lưu và tiêu thụ 1 lần vị trí cuộn', () => {
    saveRouteScroll('/luyen-tap', 482.6);
    expect(consumeRouteScroll('/luyen-tap')).toBe(483);
    expect(consumeRouteScroll('/luyen-tap')).toBeNull();

    saveRouteScroll('/luyen-tap', -10);
    expect(consumeRouteScroll('/luyen-tap')).toBeNull();
  });

  it('mindmapStudioRoute ghép query hợp lệ với đúng 1 dấu ? cho tab và mindmapId', () => {
    expect(mindmapStudioRoute()).toBe(LEARNING_ROUTES.MINDMAPS);
    const url = mindmapStudioRoute('mm-123');
    expect(url).toBe('/luyen-tap?tab=so-do-tu-duy&mindmapId=mm-123');
    expect(url.split('?')).toHaveLength(2);
    const query = new URLSearchParams(url.split('?')[1]);
    expect(query.get(PRACTICE_WORKSPACE_TAB_PARAM)).toBe(PracticeWorkspaceTab.MINDMAPS);
    expect(query.get(MINDMAP_OPEN_ID_PARAM)).toBe('mm-123');
  });
});

describe('AppToastHost & appToast.promise', () => {
  it('appToast.promise hiển thị LOADING rồi tự cập nhật sang SUCCESS trên cùng 1 toast', async () => {
    render(React.createElement(AppToastHost));

    let resolveFn!: (val: string) => void;
    const pending = new Promise<string>((resolve) => {
      resolveFn = resolve;
    });

    let promiseRun!: Promise<string>;
    act(() => {
      promiseRun = appToast.promise(pending, {
        loading: { title: 'Đang xử lý tác vụ...', message: 'Vui lòng chờ' },
        success: (val) => ({ title: `Hoàn tất: ${val}` }),
        error: 'Thất bại',
      });
    });

    expect(screen.getByText('Đang xử lý tác vụ...')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng chờ')).toBeInTheDocument();

    await act(async () => {
      resolveFn('OK');
      await promiseRun;
    });

    expect(screen.getByText('Hoàn tất: OK')).toBeInTheDocument();
    expect(screen.queryByText('Đang xử lý tác vụ...')).not.toBeInTheDocument();
  });

  it('appToast.promise chuyển sang ERROR khi promise bị reject và dismiss xóa toast ngay', async () => {
    render(React.createElement(AppToastHost));

    let rejectFn!: (err: Error) => void;
    const failing = new Promise<void>((_, reject) => {
      rejectFn = reject;
    });

    let promiseRun!: Promise<void>;
    act(() => {
      promiseRun = appToast.promise(failing, {
        loading: 'Đang lưu dữ liệu...',
        success: 'Đã lưu',
        error: (err) => ({
          title: 'Lưu thất bại',
          message: err instanceof Error ? err.message : 'Lỗi không xác định',
        }),
      });
    });

    expect(screen.getByText('Đang lưu dữ liệu...')).toBeInTheDocument();

    await act(async () => {
      rejectFn(new Error('Mất kết nối máy chủ'));
      await expect(promiseRun).rejects.toThrow('Mất kết nối máy chủ');
    });

    expect(screen.getByText('Lưu thất bại')).toBeInTheDocument();
    expect(screen.getByText('Mất kết nối máy chủ')).toBeInTheDocument();

    let toastId = '';
    act(() => {
      toastId = appToast.loading('Đang xuất ảnh...');
    });
    expect(screen.getByText('Đang xuất ảnh...')).toBeInTheDocument();

    act(() => {
      appToast.update(toastId, {
        variant: AppToastVariant.INFO,
        title: 'Đã hủy tác vụ',
      });
    });
    expect(screen.getByText('Đã hủy tác vụ')).toBeInTheDocument();

    act(() => {
      appToast.dismiss(toastId);
    });
    await waitFor(() => {
      expect(screen.queryByText('Đã hủy tác vụ')).not.toBeInTheDocument();
    });
  });
});
