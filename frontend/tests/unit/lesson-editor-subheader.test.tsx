import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LessonEditorSubHeader } from '@/features/lessons/components/LessonEditorHeader';
import { EditorViewMode } from '@/features/lessons/types/editor.types';

describe('LessonEditorSubHeader', () => {
  it('chỉ hiển thị 4 nút [Soạn thảo | Xem trước] và [Khối] [Thuộc tính], không còn Chia đôi hay Toàn màn hình', () => {
    const onChangeTab = vi.fn();
    const onToggleLeftToc = vi.fn();
    const onToggleSidebar = vi.fn();

    render(
      <LessonEditorSubHeader
        activeTab={EditorViewMode.EDIT}
        onChangeTab={onChangeTab}
        showLeftToc
        onToggleLeftToc={onToggleLeftToc}
        showSidebar={false}
        onToggleSidebar={onToggleSidebar}
      />,
    );

    expect(screen.getAllByRole('button').map((btn) => btn.textContent?.trim())).toEqual([
      'Soạn thảo',
      'Xem trước',
      'Khối',
      'Thuộc tính',
    ]);
    expect(screen.queryByRole('button', { name: /Chia đôi/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Toàn màn hình/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Xem trước' }));
    expect(onChangeTab).toHaveBeenCalledWith(EditorViewMode.PREVIEW);

    fireEvent.click(screen.getByRole('button', { name: 'Khối' }));
    expect(onToggleLeftToc).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Thuộc tính' }));
    expect(onToggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('ẩn Khối và Thuộc tính khi ở chế độ Xem trước', () => {
    render(
      <LessonEditorSubHeader
        activeTab={EditorViewMode.PREVIEW}
        onChangeTab={vi.fn()}
        showLeftToc
        onToggleLeftToc={vi.fn()}
        showSidebar
        onToggleSidebar={vi.fn()}
      />,
    );

    expect(screen.getAllByRole('button').map((btn) => btn.textContent?.trim())).toEqual([
      'Soạn thảo',
      'Xem trước',
    ]);
  });
});
