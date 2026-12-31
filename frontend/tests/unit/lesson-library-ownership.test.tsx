import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentStatus } from '@/constants/enums';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { LessonItem } from '@/types/models';
import { LessonLibraryPanel } from '@/features/curriculum/components/studio/LessonLibraryPanel';

const MY_LESSON: LessonItem = {
  id: 'lesson-own',
  title: 'Bài học của Editor 1',
  slug: 'bai-hoc-editor-1',
  content: [],
  status: ContentStatus.DRAFT,
  createdBy: 'editor-1',
  creatorName: 'Editor 1',
};

const OTHER_PUBLISHED: LessonItem = {
  id: 'lesson-other',
  title: 'Bài học xuất bản của Editor 2',
  slug: 'bai-hoc-editor-2',
  content: [],
  status: ContentStatus.PUBLISHED,
  createdBy: 'editor-2',
  creatorName: 'Editor 2',
};

describe('LessonLibraryPanel centralized RBAC', () => {
  it('chỉ hiển thị bài của chính mình, ẩn công tắc phạm vi và ẩn link nội dung tác giả khác đối với Biên tập viên', () => {
    render(
      <LessonLibraryPanel
        lessons={[MY_LESSON, OTHER_PUBLISHED]}
        actorOverride={{ id: 'editor-1', role: USER_ROLE.MODERATOR }}
        searchTerm=""
        onSearchChange={vi.fn()}
        statusFilter="ALL"
        onStatusFilterChange={vi.fn()}
        onCreateLesson={vi.fn()}
        onOpenLesson={vi.fn()}
        onDeleteLesson={vi.fn()}
      />,
    );

    expect(screen.getByText('Bài học của Editor 1')).toBeInTheDocument();
    expect(screen.queryByText('Bài học xuất bản của Editor 2')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Phạm vi bài học' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Đội ngũ biên soạn/i })).not.toBeInTheDocument();
    expect(screen.getAllByTitle('Xóa bài học')).toHaveLength(1);
  });

  it('chỉ hiển thị bài của chính mình, bỏ công tắc phạm vi và không lặp link /authors trên toolbar đối với Admin', () => {
    render(
      <LessonLibraryPanel
        lessons={[MY_LESSON, OTHER_PUBLISHED]}
        actorOverride={{ id: 'editor-1', role: USER_ROLE.ADMIN }}
        searchTerm=""
        onSearchChange={vi.fn()}
        statusFilter="ALL"
        onStatusFilterChange={vi.fn()}
        onCreateLesson={vi.fn()}
        onOpenLesson={vi.fn()}
        onDeleteLesson={vi.fn()}
      />,
    );

    expect(screen.getByText('Bài học của Editor 1')).toBeInTheDocument();
    expect(screen.queryByText('Bài học xuất bản của Editor 2')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Phạm vi bài học' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Đội ngũ biên soạn/i })).not.toBeInTheDocument();
  });

  it('mặc định hiển thị tất cả bài ở chế độ giám sát (ẩn tạo/sửa/xóa, chỉ giữ xem) cho SuperAdmin', () => {
    render(
      <LessonLibraryPanel
        lessons={[MY_LESSON, OTHER_PUBLISHED]}
        actorOverride={{ id: 'superadmin-1', role: USER_ROLE.SUPERADMIN }}
        searchTerm=""
        onSearchChange={vi.fn()}
        statusFilter="ALL"
        onStatusFilterChange={vi.fn()}
        onCreateLesson={vi.fn()}
        onOpenLesson={vi.fn()}
        onDeleteLesson={vi.fn()}
      />,
    );

    expect(screen.getByText('Bài học của Editor 1')).toBeInTheDocument();
    expect(screen.getByText('Bài học xuất bản của Editor 2')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Phạm vi bài học' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Đội ngũ biên soạn/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Soạn bài mới/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mở soạn thảo/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Xem bài/i })).toHaveLength(2);
    expect(screen.queryByTitle('Xóa bài học')).not.toBeInTheDocument();
  });
});
