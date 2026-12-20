import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LearningPathFormModal } from '@/features/curriculum/components/studio/StudioModals';
import type { LearningPathItem } from '@/services/entities/learner.service';

const mockPaths: LearningPathItem[] = [
  {
    id: 'path-1',
    title: 'Lịch sử Cổ đại',
    slug: 'lich-su-co-dai',
    pathType: 'CHRONOLOGICAL',
    isSequential: true,
    displayOrder: 1,
    status: 'PUBLISHED' as any,
    createdAt: '',
    updatedAt: '',
    chapters: [],
  },
  {
    id: 'path-2',
    title: 'Lịch sử Trung đại',
    slug: 'lich-su-trung-dai',
    pathType: 'CHRONOLOGICAL',
    isSequential: true,
    displayOrder: 2,
    status: 'PUBLISHED' as any,
    createdAt: '',
    updatedAt: '',
    chapters: [],
  },
];

describe('LearningPathFormModal', () => {
  it('hiển thị bộ chọn phân loại lộ trình và điều kiện tiên quyết qua cây chọn khi có props tương ứng', async () => {
    const onPathTypeChange = vi.fn();
    const onPrerequisitePathIdChange = vi.fn();

    render(
      <LearningPathFormModal
        isOpen={true}
        heading="Tạo Lộ trình học mới"
        title="Lịch sử Cận hiện đại"
        onTitleChange={vi.fn()}
        description=""
        onDescriptionChange={vi.fn()}
        pathType="CHRONOLOGICAL"
        onPathTypeChange={onPathTypeChange}
        prerequisitePathId=""
        onPrerequisitePathIdChange={onPrerequisitePathIdChange}
        availablePrerequisitePaths={mockPaths}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitLabel="Lưu"
        submitLoadingLabel="Đang lưu..."
        loading={false}
      />,
    );

    expect(
      screen.getByRole('group', { name: /Phân loại lộ trình/i }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Chuyên đề chuyên sâu/i }),
    );
    expect(onPathTypeChange).toHaveBeenCalledWith('THEMATIC');

    const prereqTrigger = screen.getByRole('button', {
      name: /Lộ trình tiên quyết/i,
    });
    expect(prereqTrigger).toBeInTheDocument();
    expect(
      screen.getByText(/Không có \(Bắt đầu tự do \/ Chặng đầu tiên\)/i),
    ).toBeInTheDocument();

    fireEvent.click(prereqTrigger);

    const firstPathOption = await screen.findByText(/Lịch sử Cổ đại/i);
    expect(firstPathOption).toBeInTheDocument();
    expect(
      await screen.findByText(/Lịch sử Trung đại/i),
    ).toBeInTheDocument();

    fireEvent.click(firstPathOption);
    expect(onPrerequisitePathIdChange).toHaveBeenCalledWith('path-1');
  });

  it('lọc bỏ chính lộ trình đang sửa khỏi cây chọn tiên quyết để ngăn chặn vòng lặp phụ thuộc', async () => {
    render(
      <LearningPathFormModal
        isOpen={true}
        currentPathId="path-1"
        heading="Sửa Lộ trình học"
        title="Lịch sử Cổ đại"
        onTitleChange={vi.fn()}
        description=""
        onDescriptionChange={vi.fn()}
        pathType="CHRONOLOGICAL"
        onPathTypeChange={vi.fn()}
        prerequisitePathId=""
        onPrerequisitePathIdChange={vi.fn()}
        availablePrerequisitePaths={mockPaths}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitLabel="Lưu"
        submitLoadingLabel="Đang lưu..."
        loading={false}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Lộ trình tiên quyết/i }),
    );

    expect(
      await screen.findByText(/Lịch sử Trung đại/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Lịch sử Cổ đại/i)).not.toBeInTheDocument();
  });
});
