import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, DifficultyLevel, MediaType } from '@/constants/enums';
import {
  DEFAULT_DRAFT_DEBOUNCE_MS,
  useLocalDraftAutosave,
} from '@/hooks/useLocalDraftAutosave';
import { LessonInfoProfileTab } from '@/features/lessons/components/LessonInfoProfileTab';
import { VideoBlockItemEditor } from '@/features/lessons/components/builder/VideoBlockItemEditor';
import { VideoCheckpointKind, VideoSourceKind } from '@/features/lessons/types/block-builder.types';
import {
  LessonBlockType,
  QuizQuestionType,
  createDefaultQuestion,
} from '@/features/lessons/types/editor.types';

let mockRole = 'MODERATOR';

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => ({ id: 'user-1', username: 'tester', role: mockRole }),
}));

vi.mock('@/features/topics/components/TopicCoverImagePicker', () => ({
  TopicCoverImagePicker: () => <div data-testid="cover-picker" />,
}));

vi.mock('@/features/lessons/components/LessonTagPicker', () => ({
  LessonTagPicker: () => <div data-testid="tag-picker" />,
}));

vi.mock('@/features/lessons/components/LessonMediaManager', () => ({
  LessonMediaManager: () => <div data-testid="media-manager" />,
}));

vi.mock('@/components/common/CmsFeatureSlots', () => ({
  QuestionBankPickerSlot: () => null,
}));

describe('useLocalDraftAutosave', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('saves debounced payload after 1500ms and restores it on remount', () => {
    const key = 'hisgo:article-draft:test-1';
    const { rerender, unmount } = renderHook(
      ({ data, isDirty }) =>
        useLocalDraftAutosave({ storageKey: key, data, isDirty }),
      { initialProps: { data: { title: 'Bản đầu' }, isDirty: true } },
    );

    expect(window.localStorage.getItem(key)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(DEFAULT_DRAFT_DEBOUNCE_MS - 100);
    });
    expect(window.localStorage.getItem(key)).toBeNull();

    rerender({ data: { title: 'Bản đã sửa' }, isDirty: true });
    act(() => {
      vi.advanceTimersByTime(DEFAULT_DRAFT_DEBOUNCE_MS);
    });

    const raw = window.localStorage.getItem(key);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string);
    expect(parsed.data).toEqual({ title: 'Bản đã sửa' });
    expect(typeof parsed.savedAt).toBe('number');

    unmount();

    const restored = renderHook(() =>
      useLocalDraftAutosave<{ title: string }>({
        storageKey: key,
        data: { title: '' },
        isDirty: false,
      }),
    );

    expect(restored.result.current.restoredData).toEqual({ title: 'Bản đã sửa' });
    expect(restored.result.current.restoredAt).toBe(parsed.savedAt);
  });

  it('clears and discards stored drafts safely', () => {
    const key = 'hisgo:timeline-draft:test-clear';
    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: 1700000000000, data: { title: 'Nháp cũ' } }),
    );

    const { result } = renderHook(() =>
      useLocalDraftAutosave<{ title: string }>({
        storageKey: key,
        data: { title: '' },
        isDirty: false,
      }),
    );
    expect(result.current.restoredData).toEqual({ title: 'Nháp cũ' });

    act(() => {
      result.current.discardRestoredDraft();
    });
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(result.current.restoredData).toBeNull();
    expect(result.current.restoredAt).toBeNull();

    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: 1700000001000, data: { title: 'Nháp 2' } }),
    );
    const second = renderHook(() =>
      useLocalDraftAutosave<{ title: string }>({
        storageKey: key,
        data: { title: '' },
        isDirty: false,
      }),
    );
    act(() => {
      second.result.current.clearDraft();
    });
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(second.result.current.restoredData).toBeNull();
  });

  it('handles corrupt JSON without throwing', () => {
    const key = 'hisgo:article-draft:corrupt';
    window.localStorage.setItem(key, '{bad json');

    const { result } = renderHook(() =>
      useLocalDraftAutosave<{ title: string }>({
        storageKey: key,
        data: { title: '' },
        isDirty: false,
      }),
    );
    expect(result.current.restoredData).toBeNull();
    expect(result.current.restoredAt).toBeNull();
  });
});

function renderLessonProfileTab(overrides?: Partial<React.ComponentProps<typeof LessonInfoProfileTab>>) {
  return render(
    <LessonInfoProfileTab
      lessonId={null}
      status={ContentStatus.DRAFT}
      saving={false}
      assigneeName="Nguyễn Văn A"
      assigneeRoleLabel="Biên tập viên"
      lastSavedTime={null}
      headerMeta={{
        title: '',
        description: '',
        shortDescription: '',
        summary: '',
        topicId: '',
        thumbnailUrl: '',
        tags: [],
      }}
      topics={[]}
      onHeaderMetaChange={vi.fn()}
      hasTopic={false}
      onOpenTopicPicker={vi.fn()}
      thumbnailUrl=""
      onThumbnailChange={vi.fn()}
      difficulty={DifficultyLevel.MEDIUM}
      setDifficulty={vi.fn()}
      selectedTags={[]}
      setSelectedTags={vi.fn()}
      displayOrder={1}
      setDisplayOrder={vi.fn()}
      mediaList={[]}
      onAddMedia={vi.fn()}
      onRemoveMedia={vi.fn()}
      sourceReferenceNote=""
      setSourceReferenceNote={vi.fn()}
      resourceLinks={[]}
      onAddResourceLink={vi.fn()}
      onUpdateResourceLink={vi.fn()}
      onRemoveResourceLink={vi.fn()}
      wordCount={0}
      estimatedReadMinutes={1}
      blockCount={0}
      onSwitchToCms={vi.fn()}
      onOpenHistory={vi.fn()}
      {...overrides}
    />,
  );
}

describe('LessonInfoProfileTab cleanup & RBAC text', () => {
  beforeEach(() => {
    mockRole = 'MODERATOR';
  });

  it('hides eyebrow badge, zero-count badges, and empty counter', () => {
    renderLessonProfileTab();

    expect(screen.queryByText('BÀI HỌC LỊCH SỬ')).not.toBeInTheDocument();
    expect(screen.queryByText('0 nguồn')).not.toBeInTheDocument();
    expect(screen.queryByText('0 tệp')).not.toBeInTheDocument();
    expect(screen.queryByText('0 thẻ')).not.toBeInTheDocument();
    expect(screen.queryByText(/\(0\)/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('desc-counter')).not.toBeInTheDocument();
    expect(screen.queryByText(/Quy tắc duyệt 2 người/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Gửi Admin phê duyệt/)).toBeInTheDocument();
  });

  it('shows counts when > 0 and RBAC label for Admin/SuperAdmin', () => {
    mockRole = 'ADMIN';
    renderLessonProfileTab({
      headerMeta: {
        title: 'Chiến thắng Bạch Đằng',
        description: 'Tóm tắt ngắn gọn',
        shortDescription: 'Tóm tắt ngắn gọn',
        summary: 'Tóm tắt ngắn gọn',
        topicId: 't1',
        thumbnailUrl: '',
        tags: [],
      },
      resourceLinks: [
        { id: 'r1', type: LessonBlockType.RESOURCE_LINK, title: 'Sử ký', url: 'https://example.com' },
      ],
      mediaList: [{ caption: 'map.png', url: 'https://example.com/map.png', type: MediaType.IMAGE }],
      selectedTags: [{ id: 'tag-1', name: 'Nhà Trần' }],
    });

    expect(screen.getByTestId('desc-counter')).toHaveTextContent('/200 ký tự');
    expect(screen.getByText('1 nguồn')).toBeInTheDocument();
    expect(screen.getByText('Danh sách tài liệu tham khảo (1)')).toBeInTheDocument();
    expect(screen.getByText('1 tệp')).toBeInTheDocument();
    expect(screen.getByText('1 thẻ')).toBeInTheDocument();
    expect(screen.getByText(/Xuất bản trực tiếp/)).toBeInTheDocument();
    expect(screen.queryByText(/Quy tắc duyệt 2 người/i)).not.toBeInTheDocument();
  });

  it('does not show Xuất bản trực tiếp for SUPERADMIN', () => {
    mockRole = 'SUPERADMIN';
    renderLessonProfileTab();

    expect(screen.queryByText(/Xuất bản trực tiếp/)).not.toBeInTheDocument();
    expect(screen.getByText(/Gửi Admin phê duyệt/)).toBeInTheDocument();
  });

  it('displays Duyệt bởi reviewer line when reviewerName is set and hides it when null', () => {
    const { rerender } = renderLessonProfileTab({
      reviewerName: 'Trần Quản Trị',
    });

    expect(screen.getByText('Duyệt bởi: Trần Quản Trị')).toBeInTheDocument();

    rerender(
      <LessonInfoProfileTab
        lessonId={null}
        status={ContentStatus.DRAFT}
        saving={false}
        assigneeName="Nguyễn Văn A"
        assigneeRoleLabel="Biên tập viên"
        reviewerName={null}
        lastSavedTime={null}
        headerMeta={{
          title: '',
          description: '',
          shortDescription: '',
          summary: '',
          topicId: '',
          thumbnailUrl: '',
          tags: [],
        }}
        topics={[]}
        onHeaderMetaChange={vi.fn()}
        hasTopic={false}
        onOpenTopicPicker={vi.fn()}
        thumbnailUrl=""
        onThumbnailChange={vi.fn()}
        difficulty={DifficultyLevel.MEDIUM}
        setDifficulty={vi.fn()}
        selectedTags={[]}
        setSelectedTags={vi.fn()}
        displayOrder={1}
        setDisplayOrder={vi.fn()}
        mediaList={[]}
        onAddMedia={vi.fn()}
        onRemoveMedia={vi.fn()}
        sourceReferenceNote=""
        setSourceReferenceNote={vi.fn()}
        resourceLinks={[]}
        onAddResourceLink={vi.fn()}
        onUpdateResourceLink={vi.fn()}
        onRemoveResourceLink={vi.fn()}
        wordCount={0}
        estimatedReadMinutes={1}
        blockCount={0}
        onSwitchToCms={vi.fn()}
        onOpenHistory={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Duyệt bởi:/)).not.toBeInTheDocument();
  });
});

describe('VideoBlockItemEditor segmented checkpoint selector', () => {
  it('renders segmented pill buttons instead of native <select> for checkpoint type', () => {
    const onChange = vi.fn();
    render(
      <VideoBlockItemEditor
        data={{
          id: 'vid-1',
          type: LessonBlockType.VIDEO,
          src: '/uploads/demo.mp4',
          sourceType: VideoSourceKind.UPLOAD,
          checkpoints: [
            {
              id: 'cp-1',
              atSeconds: 45,
              kind: VideoCheckpointKind.QUIZ,
              requiredToContinue: true,
              question: createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE),
            },
          ],
        }}
        onChange={onChange}
      />,
    );

    const row = screen.getByTestId('video-checkpoint-editor-0');
    fireEvent.click(screen.getByText('00:45'));

    expect(row.querySelector('select')).toBeNull();
    const group = screen.getByRole('group', { name: 'Loại mốc 1' });
    expect(group).toBeInTheDocument();

    const singleChoiceBtn = screen.getByRole('button', { name: 'Trắc nghiệm 1 đáp án' });
    const noteBtn = screen.getByRole('button', { name: 'Thẻ chú giải sử liệu' });
    expect(singleChoiceBtn).toHaveAttribute('aria-pressed', 'true');
    expect(noteBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(noteBtn);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        checkpoints: [
          expect.objectContaining({
            id: 'cp-1',
            kind: VideoCheckpointKind.NOTE,
          }),
        ],
      }),
    );
  });
});
