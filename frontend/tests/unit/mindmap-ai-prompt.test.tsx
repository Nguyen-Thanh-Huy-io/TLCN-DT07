import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiMindmapPromptModal } from '@/features/mindmap/components/AiMindmapPromptModal';
import {
  MindmapApplyMode,
  MindmapBranchColor,
  MindmapStructure,
} from '@/features/mindmap/constants/mindmap.constants';
import { MindmapApiService } from '@/features/mindmap/services/mindmap.service';

const clearSources = vi.hoisted(() => vi.fn());

vi.mock('@/features/ai-sources/hooks/useAiSourcePicker', () => ({
  useAiSourcePicker: () => ({
    selectedItems: [],
    clearAll: clearSources,
    selectedIds: { articleIds: [], lessonIds: [], noteIds: [] },
  }),
}));

const graph = {
  nodes: [{ id: 'root', x: 0, y: 0, title: 'Lam Sơn', color: MindmapBranchColor.CRIMSON }],
  edges: [],
};

describe('Mindmap AI request options', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearSources.mockClear();
  });

  it('clears the old source selection when the target node changes', () => {
    const props = {
      open: true,
      structure: MindmapStructure.MIND_MAP,
      existingGraph: graph,
      onApply: vi.fn(),
    };
    const { rerender } = render(<AiMindmapPromptModal {...props} selectedNodeId="root" />);
    rerender(<AiMindmapPromptModal {...props} selectedNodeId="new-target" />);
    expect(clearSources).toHaveBeenCalledOnce();
  });

  it('asks before replacing and sends the selected branch limit only after confirmation', async () => {
    const generate = vi.spyOn(MindmapApiService, 'generatePreview').mockRejectedValue(new Error('Test'));
    render(
      <AiMindmapPromptModal
        open
        initialPrompt="Bạch Đằng"
        structure={MindmapStructure.MIND_MAP}
        existingGraph={graph}
        selectedNodeId="root"
        onApply={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Cấu hình AI/ }));
    const limit = screen.getByLabelText('Số nhánh tối đa');
    expect(limit).toHaveValue('3');
    fireEvent.change(limit, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vẽ lại toàn bộ sơ đồ' }));
    fireEvent.submit(screen.getByRole('textbox').closest('form')!);

    expect(generate).not.toHaveBeenCalled();
    const confirmation = screen.getByRole('dialog');
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Vẽ lại toàn bộ' }));

    await waitFor(() => expect(generate).toHaveBeenCalledOnce());
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({
      prompt: 'Bạch Đằng',
      applyMode: MindmapApplyMode.REPLACE_CANVAS,
      maxBranches: 5,
    }));
    expect(generate.mock.calls[0][0]).not.toHaveProperty('existingGraph');
  });
});
