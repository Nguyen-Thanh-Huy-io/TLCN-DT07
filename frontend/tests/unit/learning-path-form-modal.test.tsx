import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentStatus } from '@/constants/enums';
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
    status: ContentStatus.PUBLISHED,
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
    status: ContentStatus.PUBLISHED,
    createdAt: '',
    updatedAt: '',
    chapters: [],
  },
];

describe('LearningPathFormModal', () => {
  it('luồng chặng tiến trình: không còn bộ chọn phân loại và chọn được lộ trình tiên quyết trong Cài đặt nâng cao', async () => {
    const onPrerequisitePathIdChange = vi.fn();

    render(
      <LearningPathFormModal
        isOpen={true}
        heading="Thêm chặng mới"
        title="Lịch sử Cận hiện đại"
        onTitleChange={vi.fn()}
        description=""
        onDescriptionChange={vi.fn()}
        pathType="CHRONOLOGICAL"
        prerequisitePathId=""
        onPrerequisitePathIdChange={onPrerequisitePathIdChange}
        availablePrerequisitePaths={mockPaths}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitLabel="Thêm chặng"
        submitLoadingLabel="Đang tạo..."
        loading={false}
      />,
    );

    expect(screen.getByText('Tên chặng *')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Phân loại/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cài đặt nâng cao/i }));

    const prereqTrigger = screen.getByRole('button', {
      name: /Lộ trình tiên quyết/i,
    });
    expect(prereqTrigger).toBeInTheDocument();
    expect(screen.getByText('Không bắt buộc')).toBeInTheDocument();

    fireEvent.click(prereqTrigger);

    const firstPathOption = await screen.findByText(/Lịch sử Cổ đại/i);
    expect(firstPathOption).toBeInTheDocument();
    expect(await screen.findByText(/Lịch sử Trung đại/i)).toBeInTheDocument();

    fireEvent.click(firstPathOption);
    expect(onPrerequisitePathIdChange).toHaveBeenCalledWith('path-1');
  });

  it('lọc bỏ chính chặng đang sửa khỏi cây chọn tiên quyết để ngăn chặn vòng lặp phụ thuộc', async () => {
    render(
      <LearningPathFormModal
        isOpen={true}
        currentPathId="path-1"
        heading="Sửa chặng học"
        title="Lịch sử Cổ đại"
        onTitleChange={vi.fn()}
        description=""
        onDescriptionChange={vi.fn()}
        pathType="CHRONOLOGICAL"
        prerequisitePathId=""
        onPrerequisitePathIdChange={vi.fn()}
        availablePrerequisitePaths={mockPaths}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitLabel="Lưu thay đổi"
        submitLoadingLabel="Đang lưu..."
        loading={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Cài đặt nâng cao/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Lộ trình tiên quyết/i }),
    );

    expect(await screen.findByText(/Lịch sử Trung đại/i)).toBeInTheDocument();
    expect(screen.queryByText(/Lịch sử Cổ đại/i)).not.toBeInTheDocument();
  });
});
