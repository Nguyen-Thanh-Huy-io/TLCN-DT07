import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  AiSourceKind,
  FlashcardSaveTargetMode,
} from '@/features/ai-sources/constants/ai-source.constants';
import { AiSourceApiService } from '@/features/ai-sources/services/ai-source.service';
import { AiFlashcardGeneratorModal } from '@/features/flashcards/components/AiFlashcardGeneratorModal';
import {
  AiGeneratorEngine,
} from '@/features/flashcards/constants/flashcard.constants';
import { FlashcardApiService } from '@/features/flashcards/services/flashcard.service';
import { AiMindmapPromptModal } from '@/features/mindmap/components/AiMindmapPromptModal';
import {
  MindmapAiEngine,
  MindmapApplyMode,
  MindmapStructure,
  MindmapTemplateType,
} from '@/features/mindmap/constants/mindmap.constants';
import { MindmapApiService } from '@/features/mindmap/services/mindmap.service';

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    promise: <T,>(promise: Promise<T>) => promise,
  },
}));

describe('AI Source Picker + Flashcard AI + Mindmap AI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AiSourceApiService, 'fetchCatalog').mockImplementation(
      async ({ kind }) => {
        if (kind === AiSourceKind.ARTICLE) {
          return [
            {
              id: 'art-111',
              kind: AiSourceKind.ARTICLE,
              title: 'Chiến thắng Bạch Đằng 938',
              subtitle: 'Ngô Quyền đánh tan quân Nam Hán',
              badge: 'Đã ghim',
              slug: 'bach-dang-938',
              isSaved: true,
            },
          ];
        }
        if (kind === AiSourceKind.LESSON) {
          return [
            {
              id: 'les-222',
              kind: AiSourceKind.LESSON,
              title: 'Bài 4: Nhà Trần chống Nguyên - Mông',
              subtitle: 'Ba lần đại thắng',
              badge: 'Đã học',
              slug: 'bai-4-nha-tran',
              isSaved: false,
            },
          ];
        }
        return [];
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('Flashcard AI: cho phép chỉ chọn đích danh Bài học (không cần gõ chủ đề), tự tắt RAG & chọn gộp vào bộ thẻ có sẵn', async () => {
    const genSpy = vi
      .spyOn(FlashcardApiService, 'generatePreview')
      .mockResolvedValue({
        deckTitle: 'Ôn tập: Bài 4: Nhà Trần chống Nguyên - Mông',
        engine: AiGeneratorEngine.GEMINI_FLASH,
        noteCount: 0,
        articleCount: 0,
        lessonCount: 1,
        wrongQuizCount: 0,
        provenance: {
          sources: [
            {
              id: 'les-222',
              kind: AiSourceKind.LESSON,
              title: 'Bài 4: Nhà Trần chống Nguyên - Mông',
            },
          ],
          usedRag: false,
          usedGoogleSearch: false,
          strictSourceMode: true,
        },
        cards: [
          {
            front: 'Hội nghị nào thể hiện quyết tâm đánh giặc thời Trần?',
            back: 'Hội nghị Diên Hồng (năm 1285) và Hội nghị Bình Than (năm 1282).',
          },
        ],
      });

    vi.spyOn(FlashcardApiService, 'listDecks').mockResolvedValue([
      {
        id: 'deck-existing',
        title: 'Bộ thẻ Triều Trần sẵn có',
        description: null,
        totalCards: 12,
        dueCards: 2,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);

    const addBatchSpy = vi
      .spyOn(FlashcardApiService, 'addCardsBatch')
      .mockResolvedValue({
        deckId: 'deck-existing',
        addedCount: 1,
        skippedCount: 0,
        totalCards: 13,
      });

    const onCreated = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(<AiFlashcardGeneratorModal onCreated={onCreated} onClose={onClose} />);

    // Ban đầu chưa gõ chủ đề & chưa chọn tài liệu -> nút Phân tích bị khóa
    const generateBtn = screen.getByRole('button', {
      name: /Phân tích & Tạo thẻ/i,
    });
    expect(generateBtn).toBeDisabled();

    // Chuyển sang tab Bài học và tick chọn đích danh 1 bài học
    fireEvent.click(screen.getByRole('button', { name: /Bài học/i }));
    const lessonCheckbox = await screen.findByRole('checkbox', {
      name: /Bài 4: Nhà Trần chống Nguyên - Mông/i,
    });
    fireEvent.click(lessonCheckbox);

    // Đủ điều kiện chỉ chọn đích danh -> nút Phân tích sáng ngay và RAG tự động TẮT
    expect(generateBtn).not.toBeDisabled();
    const ragSwitch = screen.getByRole('switch', {
      name: /Mở rộng thêm từ kho HISGO RAG/i,
    });
    expect(ragSwitch).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(generateBtn);

    await waitFor(() => expect(genSpy).toHaveBeenCalledTimes(1));
    expect(genSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        lessonIds: ['les-222'],
        articleIds: [],
        noteIds: [],
        wrongQuestionIds: [],
        useRagExpansion: false,
      }),
    );

    // Hiển thị thanh minh bạch nguồn & nút Gộp vào bộ có sẵn
    expect(await screen.findByText(/Chỉ bám sát tài liệu đã chọn/i)).toBeInTheDocument();
    const existingModeBtn = screen.getByRole('button', {
      name: /Gộp vào bộ có sẵn \(1\)/i,
    });
    fireEvent.click(existingModeBtn);
    expect(FlashcardSaveTargetMode.EXISTING_DECK).toBe('EXISTING_DECK');

    fireEvent.click(
      screen.getByRole('button', { name: /Gộp vào bộ \(1 thẻ\)/i }),
    );

    await waitFor(() =>
      expect(addBatchSpy).toHaveBeenCalledWith('deck-existing', {
        cards: [
          {
            front: 'Hội nghị nào thể hiện quyết tâm đánh giặc thời Trần?',
            back: 'Hội nghị Diên Hồng (năm 1285) và Hội nghị Bình Than (năm 1282).',
          },
        ],
      }),
    );
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('Mindmap AI Copilot: hỗ trợ chỉ đính kèm Bài viết không gõ prompt và chuyển chế độ Vẽ lại toàn bộ sơ đồ', async () => {
    const genSpy = vi
      .spyOn(MindmapApiService, 'generatePreview')
      .mockResolvedValue({
        title: 'Chiến thắng Bạch Đằng 938',
        structure: MindmapStructure.MIND_MAP,
        template: MindmapTemplateType.SPIDER,
        engine: MindmapAiEngine.GEMINI_FLASH,
        noteCount: 0,
        articleCount: 1,
        lessonCount: 0,
        provenance: {
          sources: [
            {
              id: 'art-111',
              kind: AiSourceKind.ARTICLE,
              title: 'Chiến thắng Bạch Đằng 938',
              slug: 'bach-dang-938',
            },
          ],
          usedRag: false,
          usedGoogleSearch: false,
          strictSourceMode: true,
        },
        graph: {
          nodes: [
            {
              id: 'n-root',
              x: 420,
              y: 240,
              title: 'Chiến thắng Bạch Đằng 938',
              color: 'CRIMSON' as never,
            },
          ],
          edges: [],
        },
      });

    const onApply = vi.fn();

    render(
      <AiMindmapPromptModal
        open
        structure={MindmapStructure.MIND_MAP}
        existingGraph={{
          nodes: [
            {
              id: 'n-old-root',
              x: 420,
              y: 240,
              title: 'Sơ đồ đang mở sẵn',
              color: 'CRIMSON' as never,
            },
          ],
          edges: [],
        }}
        selectedNodeId="n-old-root"
        onApply={onApply}
      />,
    );

    // Chuyển đích áp dụng sang Vẽ lại toàn bộ sơ đồ
    fireEvent.click(
      screen.getByRole('button', { name: /Vẽ lại toàn bộ sơ đồ/i }),
    );

    // Mở picker đính kèm Bài viết đích danh (không gõ prompt)
    fireEvent.click(
      screen.getByRole('button', { name: /Đính kèm tài liệu/i }),
    );
    const articleCheckbox = await screen.findByRole('checkbox', {
      name: /Chiến thắng Bạch Đằng 938/i,
    });
    fireEvent.click(articleCheckbox);

    const submitBtn = screen.getByRole('button', {
      name: /Gửi yêu cầu dựng sơ đồ/i,
    });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    await waitFor(() => expect(genSpy).toHaveBeenCalledTimes(1));
    expect(genSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        articleIds: ['art-111'],
        lessonIds: [],
        noteIds: [],
        useRagExpansion: false,
        applyMode: MindmapApplyMode.REPLACE_CANVAS,
      }),
    );
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/Chỉ bám sát tài liệu đã chọn/i),
    ).toBeInTheDocument();
  });
});
