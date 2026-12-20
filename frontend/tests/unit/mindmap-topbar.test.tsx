import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  MindmapSaveState,
  MindmapTopBar,
  type MindmapTopBarProps,
} from '@/features/mindmap/components/MindmapTopBar';

const DEFAULT_TITLE = 'Chiến dịch Điện Biên Phủ 1954';
const UPDATED_TITLE = 'Chiến thắng lịch sử Điện Biên Phủ';
const STICKY_BUTTON_TEXT = 'Ghi chú dán';

function renderTopBar(overrides: Partial<MindmapTopBarProps> = {}) {
  const props: MindmapTopBarProps = {
    title: DEFAULT_TITLE,
    saveState: MindmapSaveState.SAVED,
    canUndo: true,
    canRedo: false,
    readerOpen: false,
    sidebarOpen: true,
    onBack: vi.fn(),
    onTitleChange: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onToggleReader: vi.fn(),
    onToggleSidebar: vi.fn(),
    onPrint: vi.fn(),
    onShareToCommunity: vi.fn(),
    ...overrides,
  };

  const utils = render(<MindmapTopBar {...props} />);
  return { ...utils, props };
}

describe('MindmapTopBar (Clean Header Layout)', () => {
  it('renders left/right clusters + recall trigger slot and excludes cluttered node/sticky buttons', () => {
    renderTopBar({
      recallTriggerSlot: <button type="button">Ôn tập</button>,
    });

    // Cụm 1: Danh sách, Title, Trạng thái lưu
    expect(screen.getByText('Danh sách')).toBeInTheDocument();
    expect(screen.getByDisplayValue(DEFAULT_TITLE)).toBeInTheDocument();
    expect(screen.getByText('Đã lưu')).toBeInTheDocument();

    // Cụm 2: Chỉ giữ nút Ôn tập ở giữa, đã bỏ 3 nút thừa (đã nằm trên node & phím tắt)
    expect(screen.getByText('Ôn tập')).toBeInTheDocument();
    expect(screen.queryByText('Nhánh con')).toBeNull();
    expect(screen.queryByText('Anh em')).toBeNull();
    expect(screen.queryByText('Nối dây')).toBeNull();
    expect(screen.queryByText(STICKY_BUTTON_TEXT)).toBeNull();

    // Cụm 3: Tiện ích & Xuất bản
    expect(screen.getByText('Tài liệu học')).toBeInTheDocument();
    expect(screen.getByText('Xuất')).toBeInTheDocument();
    expect(screen.getByText('Chia sẻ')).toBeInTheDocument();
  });

  it('handles undo/redo and title changes correctly', () => {
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    const onTitleChange = vi.fn();

    renderTopBar({ canUndo: true, canRedo: true, onUndo, onRedo, onTitleChange });

    fireEvent.click(screen.getByTitle('Hoàn tác (Ctrl+Z)'));
    expect(onUndo).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTitle('Làm lại (Ctrl+Y)'));
    expect(onRedo).toHaveBeenCalledTimes(1);

    const input = screen.getByLabelText('Tên sơ đồ tư duy');
    fireEvent.change(input, { target: { value: UPDATED_TITLE } });
    expect(onTitleChange).toHaveBeenCalledWith(UPDATED_TITLE);
  });

  it('renders saving and error states gracefully', () => {
    const { rerender } = render(
      <MindmapTopBar
        title={DEFAULT_TITLE}
        saveState={MindmapSaveState.SAVING}
        canUndo={false}
        canRedo={false}
        readerOpen={false}
        sidebarOpen={false}
        onBack={vi.fn()}
        onTitleChange={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onToggleReader={vi.fn()}
        onToggleSidebar={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.getByText('Đang lưu…')).toBeInTheDocument();

    rerender(
      <MindmapTopBar
        title={DEFAULT_TITLE}
        saveState={MindmapSaveState.ERROR}
        canUndo={false}
        canRedo={false}
        readerOpen={false}
        sidebarOpen={false}
        onBack={vi.fn()}
        onTitleChange={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onToggleReader={vi.fn()}
        onToggleSidebar={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.getByText('Lỗi lưu')).toBeInTheDocument();
  });

  it('opens export dropdown and triggers onPrint action', () => {
    const onPrint = vi.fn();
    renderTopBar({ onPrint });

    const exportBtn = screen.getByTitle('Tuỳ chọn xuất sơ đồ');
    fireEvent.click(exportBtn);

    const printOption = screen.getByText('In / Lưu PDF');
    expect(printOption).toBeInTheDocument();

    fireEvent.click(printOption);
    expect(onPrint).toHaveBeenCalledTimes(1);
  });
});
