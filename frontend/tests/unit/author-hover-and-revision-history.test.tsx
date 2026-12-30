import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthorHoverLink } from '@/components/common/AuthorHoverLink';
import { ContentRevisionHistoryTrigger } from '@/components/common/ContentRevisionHistoryModal';
import {
  clearPublicRevisionHistoryCacheForTests,
  PublicRevisionAction,
  PublicRevisionContentKind,
  type PublicRevisionHistoryResponse,
} from '@/services/public/public-content.service';
import { RevisionFieldKind, UserRole } from '@/constants/enums';
import { LessonBlockType } from '@/features/lessons/types/editor.types';

const fetchHistoryMock = vi.fn();
const fetchDiffMock = vi.fn();

vi.mock('@/services/public/public-content.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/public/public-content.service')>();
  return {
    ...actual,
    fetchPublicRevisionHistory: (...args: unknown[]) => fetchHistoryMock(...args),
    fetchPublicRevisionDiff: (...args: unknown[]) => fetchDiffMock(...args),
  };
});

describe('AuthorHoverLink', () => {
  it('hiển thị fallback "Ban biên tập HISGO" khi không có tác giả', () => {
    render(<AuthorHoverLink author={null} />);
    expect(screen.getByText('Ban biên tập HISGO')).toBeInTheDocument();
  });

  it('rê chuột vào tên tác giả hiện Hover Card với bio, vai trò và link hồ sơ công khai', () => {
    render(
      <AuthorHoverLink
        author={{
          id: 'u-1',
          username: 'ethan_vn',
          displayName: 'Nguyễn Minh Quân',
          avatarUrl: null,
          bio: 'Nghiên cứu lịch sử ngoại giao châu Á hiện đại.',
          role: UserRole.MODERATOR,
        }}
      />,
    );

    const link = screen.getByRole('link', { name: 'Nguyễn Minh Quân' });
    expect(link).toHaveAttribute('href', '/cong-dong/thanh-vien/ethan_vn');

    fireEvent.mouseEnter(link.parentElement!);

    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    expect(screen.getByText('Nghiên cứu lịch sử ngoại giao châu Á hiện đại.')).toBeInTheDocument();
    expect(screen.getByText(/Biên tập viên HISGO/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Xem hồ sơ & bài đã đăng/i })).toHaveAttribute(
      'href',
      '/cong-dong/thanh-vien/ethan_vn',
    );
  });
});

describe('ContentRevisionHistoryTrigger', () => {
  beforeEach(() => {
    fetchHistoryMock.mockReset();
    fetchDiffMock.mockReset();
  });

  it('bấm nút Lịch sử ẩn chip tên trường, bấm Xem chi tiết thay đổi hiện RevisionDiff Trước -> Sau', async () => {
    const mockResponse: PublicRevisionHistoryResponse = {
      contentType: 'ARTICLE',
      slug: 'tran-bach-dang-938',
      title: 'Chiến thắng Bạch Đằng năm 938',
      liveVersion: 2,
      publishedAt: '2026-12-07T08:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
      entries: [
        {
          version: 2,
          action: PublicRevisionAction.UPDATED,
          date: '2026-12-15T10:00:00.000Z',
          changedFields: ['Nội dung', 'Ảnh bìa'],
          editor: {
            id: 'u-2',
            username: 'editor_lan',
            displayName: 'Lê Lan',
            avatarUrl: null,
            bio: null,
            role: UserRole.ADMIN,
          },
          isCurrent: true,
        },
        {
          version: 1,
          action: PublicRevisionAction.INITIAL_PUBLISH,
          date: '2026-12-07T08:00:00.000Z',
          changedFields: [],
          editor: null,
          isCurrent: false,
        },
      ],
    };
    fetchHistoryMock.mockResolvedValueOnce(mockResponse);
    fetchDiffMock.mockResolvedValueOnce({
      version: 2,
      previousVersion: 1,
      date: '2026-12-15T10:00:00.000Z',
      editor: {
        id: 'u-2',
        username: 'editor_lan',
        displayName: 'Lê Lan',
        avatarUrl: null,
        bio: null,
        role: UserRole.ADMIN,
      },
      document: {
        title: 'Chiến thắng Bạch Đằng năm 938',
        summary: 'Tóm tắt bản mới v2',
        dateText: '938',
        coverImageUrl: 'https://example.com/bach-dang.jpg',
        blocks: [
          { id: 'b1', type: LessonBlockType.TEXT, content: '<p>Quân Nam Hán tiến vào sông Bạch Đằng.</p>' },
          { id: 'b2', type: LessonBlockType.TEXT, content: '<p>Đoạn kết mới được bổ sung.</p>' },
          { id: 'img-1', type: LessonBlockType.IMAGE, src: 'https://example.com/coc.jpg', caption: 'Cọc gỗ Bạch Đằng' },
        ],
        sources: ['Đại Việt sử ký toàn thư'],
      },
      previousDocument: {
        title: 'Chiến thắng Bạch Đằng năm 938',
        summary: 'Tóm tắt bản cũ v1',
        dateText: '938',
        coverImageUrl: null,
        blocks: [
          { id: 'b1', type: LessonBlockType.TEXT, content: '<p>Quân Nam Hán tiến vào sông Bạch Đằng.</p>' },
        ],
        sources: ['Đại Việt sử ký toàn thư'],
      },
      changes: [
        {
          key: 'summary',
          label: 'Tóm tắt',
          kind: RevisionFieldKind.LONGTEXT,
          before: 'Tóm tắt bản cũ v1',
          after: 'Tóm tắt bản mới v2',
        },
        {
          key: 'categoryId',
          label: 'Chuyên mục',
          kind: RevisionFieldKind.REF,
          before: 'cat-1',
          after: 'cat-2',
        },
        {
          key: 'contentBlocks',
          label: 'Nội dung',
          kind: RevisionFieldKind.BLOCKS,
          before: [
            { id: 'b1', type: LessonBlockType.TEXT, content: '<p>Quân Nam Hán tiến vào sông Bạch Đằng.</p>' },
          ],
          after: [
            { id: 'b1', type: LessonBlockType.TEXT, content: '<p>Quân Nam Hán tiến vào sông Bạch Đằng.</p>' },
            { id: 'b2', type: LessonBlockType.TEXT, content: '<p>Đoạn kết mới được bổ sung.</p>' },
          ],
        },
        {
          key: 'displayOrder',
          label: 'Thứ tự hiển thị',
          kind: RevisionFieldKind.TEXT,
          before: '1',
          after: '2',
        },
      ],
      labels: { 'cat-1': 'Sự kiện', 'cat-2': 'Chiến thắng' },
    });

    render(
      <ContentRevisionHistoryTrigger
        contentKind={PublicRevisionContentKind.ARTICLE}
        slug="tran-bach-dang-938"
        title="Chiến thắng Bạch Đằng năm 938"
        publishedAt="2026-12-07T08:00:00.000Z"
        updatedAt="2026-12-15T10:00:00.000Z"
      />,
    );

    const trigger = screen.getByRole('button', { name: /Lịch sử/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('v2 · Hiện tại')).toBeInTheDocument();
      expect(screen.getByText('Xuất bản lần đầu')).toBeInTheDocument();
    });

    expect(fetchHistoryMock).toHaveBeenCalledWith(
      PublicRevisionContentKind.ARTICLE,
      'tran-bach-dang-938',
    );
    expect(screen.getByRole('link', { name: /Lê Lan/i })).toHaveAttribute(
      'href',
      '/cong-dong/thanh-vien/editor_lan',
    );

    // Mở chế độ xem thay đổi qua RevisionDiff (2 khu Thông tin + Nội dung) cho v2
    fireEvent.click(screen.getByRole('button', { name: /Xem thay đổi/i }));

    await waitFor(() => {
      expect(fetchDiffMock).toHaveBeenCalledWith(
        PublicRevisionContentKind.ARTICLE,
        'tran-bach-dang-938',
        2,
      );
      expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByText('bị bỏ')).toBeInTheDocument();
      expect(screen.getByText('được thêm')).toBeInTheDocument();
      expect(screen.queryByText('Nội dung thêm mới')).not.toBeInTheDocument();
      expect(screen.queryByText('Nội dung đã bỏ')).not.toBeInTheDocument();
      expect(screen.queryByText('Thứ tự hiển thị')).not.toBeInTheDocument();
      expect(screen.getByText('Thông tin')).toBeInTheDocument();
      expect(screen.getByText('Chiến thắng')).toBeInTheDocument();
      expect(screen.getByText('Đoạn kết mới được bổ sung.')).toBeInTheDocument();
    });

    // Tắt công tắc Hiện thay đổi -> render toàn bài phiên bản qua ContentDocumentPreviewRenderer
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByText('bị bỏ')).not.toBeInTheDocument();
    expect(screen.getByText('Chiến thắng Bạch Đằng năm 938')).toBeInTheDocument();
    expect(screen.getByText('Tóm tắt bản mới v2')).toBeInTheDocument();
    expect(screen.getByText('Đại Việt sử ký toàn thư')).toBeInTheDocument();
    expect(screen.getByText('Cọc gỗ Bạch Đằng')).toBeInTheDocument();
    expect(document.querySelector('img[src="https://example.com/coc.jpg"]')).not.toBeNull();

    // Quay lại danh sách
    fireEvent.click(screen.getByRole('button', { name: /Danh sách/i }));
    await waitFor(() => {
      expect(screen.getByText('Xuất bản lần đầu')).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('fetchPublicRevisionHistory', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearPublicRevisionHistoryCacheForTests();
  });

  it('bóc đúng envelope { statusCode, data } từ NestJS và từ chối payload thiếu entries', async () => {
    const actual = await vi.importActual<
      typeof import('@/services/public/public-content.service')
    >('@/services/public/public-content.service');
    actual.clearPublicRevisionHistoryCacheForTests();

    const envelope = {
      statusCode: 200,
      message: 'OK',
      data: {
        contentType: 'ARTICLE',
        slug: 'bai-viet-moi',
        title: 'Bài viết mới',
        liveVersion: 1,
        publishedAt: '2026-12-07T08:00:00.000Z',
        updatedAt: '2026-12-07T08:00:00.000Z',
        entries: [
          {
            version: 1,
            action: PublicRevisionAction.INITIAL_PUBLISH,
            date: '2026-12-07T08:00:00.000Z',
            changedFields: [],
            editor: null,
            isCurrent: true,
          },
        ],
      },
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => envelope,
      }),
    );

    const result = await actual.fetchPublicRevisionHistory(
      PublicRevisionContentKind.ARTICLE,
      'bai-viet-moi',
    );
    expect(result.liveVersion).toBe(1);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].action).toBe(PublicRevisionAction.INITIAL_PUBLISH);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ statusCode: 200, data: {} }),
      }),
    );

    await expect(
      actual.fetchPublicRevisionHistory(
        PublicRevisionContentKind.ARTICLE,
        'bai-viet-loi',
      ),
    ).rejects.toThrow('Invalid revision history response');
  });
});
