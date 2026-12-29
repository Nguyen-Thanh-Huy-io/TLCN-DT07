import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MindmapNodeTitleEditor } from '@/features/mindmap/components/MindmapNodeTitleEditor';

describe('Mindmap node title editor', () => {
  it('lets the draft wrap and saves it only once when editing finishes', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<MindmapNodeTitleEditor title="Văn Lang" onSave={onSave} onClose={onClose} />);
    const editor = screen.getByRole('textbox', { name: 'Tên nút sơ đồ' });
    const title = 'Thời kỳ dựng nước mở đầu với sự hình thành của nước Văn Lang';
    expect(editor.tagName).toBe('TEXTAREA');
    fireEvent.change(editor, { target: { value: title } });
    expect(editor).toHaveValue(title);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.keyDown(editor, { key: 'Enter' });
    fireEvent.blur(editor);
    expect(onSave).toHaveBeenCalledExactlyOnceWith(title);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps the original title when editing is cancelled', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<MindmapNodeTitleEditor title="Văn Lang" onSave={onSave} onClose={onClose} />);
    const editor = screen.getByRole('textbox', { name: 'Tên nút sơ đồ' });
    fireEvent.change(editor, { target: { value: 'Tên nháp' } });
    fireEvent.keyDown(editor, { key: 'Escape' });
    fireEvent.blur(editor);
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
