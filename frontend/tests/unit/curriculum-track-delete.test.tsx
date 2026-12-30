import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentStatus, LearningPathType } from '@/constants/enums';
import type {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import { LearningPathListPanel } from '@/features/curriculum/components/studio/LearningPathListPanel';
import { canDeleteCurriculumTrack } from '@/features/curriculum/components/studio/learning-path-list.util';

vi.mock('@/services/auth/use-cms-access', () => ({
  CmsAction: { REVIEW: 'REVIEW' },
  CmsResource: { LESSON: 'LESSON' },
  useCmsAccess: () => ({
    user: { id: 'admin-1', role: 'ADMIN' },
    can: () => true,
  }),
}));

const makeTrack = (overrides?: Partial<CurriculumTrackItem>): CurriculumTrackItem => ({
  id: 'track-1',
  title: 'Mạch lịch sử cổ đại',
  slug: 'mach-lich-su-co-dai',
  description: 'Mô tả mạch',
  displayOrder: 1,
  status: ContentStatus.ARCHIVED,
  createdBy: 'admin-1',
  ...overrides,
});

const makeStage = (
  id: string,
  overrides?: Partial<LearningPathItem>,
): LearningPathItem => ({
  id,
  title: `Chặng ${id}`,
  slug: `chang-${id}`,
  description: null,
  coverImageUrl: null,
  pathType: LearningPathType.CHRONOLOGICAL,
  isSequential: true,
  trackId: 'track-1',
  stageOrder: 1,
  displayOrder: 1,
  status: ContentStatus.ARCHIVED,
  createdBy: 'admin-1',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  chapters: [],
  _count: { enrollments: 0 },
  ...overrides,
});

describe('Curriculum track cascade delete & toolbar cleanup', () => {
  it('không còn hiển thị nút Đội ngũ biên soạn trên thanh công cụ chương trình học', () => {
    render(
      <LearningPathListPanel
        paths={[makeStage('s1', { status: ContentStatus.DRAFT })]}
        tracks={[makeTrack({ status: ContentStatus.DRAFT })]}
        loading={false}
        isReviewer
        onSelectPath={vi.fn()}
        onDeleteTrack={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('link', { name: /Đội ngũ biên soạn/i }),
    ).toBeNull();
  });

  it('mạch ARCHIVED có 2 chặng & 0 học viên hiện nút xóa và truyền stageCount = 2', () => {
    const onDeleteTrack = vi.fn();
    const track = makeTrack({ status: ContentStatus.ARCHIVED });
    const stages = [makeStage('s1'), makeStage('s2', { stageOrder: 2 })];

    expect(canDeleteCurriculumTrack(track, stages, true)).toBe(true);
    expect(canDeleteCurriculumTrack(track, stages, false)).toBe(true);
    expect(
      canDeleteCurriculumTrack(
        makeTrack({ status: ContentStatus.PUBLISHED }),
        [makeStage('p1', { status: ContentStatus.PUBLISHED })],
        true,
      ),
    ).toBe(true);
    expect(
      canDeleteCurriculumTrack(
        makeTrack({ status: ContentStatus.PUBLISHED }),
        [makeStage('p1', { status: ContentStatus.PUBLISHED })],
        false,
      ),
    ).toBe(false);

    render(
      <LearningPathListPanel
        paths={stages}
        tracks={[track]}
        loading={false}
        isReviewer
        onSelectPath={vi.fn()}
        onDeleteTrack={onDeleteTrack}
      />,
    );

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái'), {
      target: { value: ContentStatus.ARCHIVED },
    });

    const deleteBtn = screen.getByRole('button', {
      name: `Xóa mạch ${track.title}`,
    });
    expect(deleteBtn).toBeEnabled();
    fireEvent.click(deleteBtn);
    expect(onDeleteTrack).toHaveBeenCalledWith(track, 2);
  });

  it('mạch ARCHIVED có học viên đang theo học hiện nút xóa bị disabled kèm tooltip rõ lý do', () => {
    const track = makeTrack({ status: ContentStatus.ARCHIVED });
    const stages = [
      makeStage('s1', { _count: { enrollments: 3 } }),
      makeStage('s2', { stageOrder: 2, _count: { enrollments: 2 } }),
    ];

    expect(canDeleteCurriculumTrack(track, stages, true)).toBe(false);

    render(
      <LearningPathListPanel
        paths={stages}
        tracks={[track]}
        loading={false}
        isReviewer
        onSelectPath={vi.fn()}
        onDeleteTrack={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái'), {
      target: { value: ContentStatus.ARCHIVED },
    });

    const blockedBtn = screen.getByRole('button', {
      name: `Không thể xóa mạch ${track.title}: có 5 học viên đang theo học`,
    });
    expect(blockedBtn).toBeDisabled();
    expect(blockedBtn).toHaveAttribute(
      'title',
      'Không thể xóa: có 5 học viên đang theo học trong mạch này',
    );
  });

  it('mạch PUBLISHED có học viên vẫn hiện nút xóa bị disabled kèm tooltip rõ lý do', () => {
    const track = makeTrack({ status: ContentStatus.PUBLISHED });
    const stages = [makeStage('p1', { status: ContentStatus.PUBLISHED, _count: { enrollments: 2 } })];

    render(
      <LearningPathListPanel
        paths={stages}
        tracks={[track]}
        loading={false}
        isReviewer
        onSelectPath={vi.fn()}
        onDeleteTrack={vi.fn()}
      />,
    );

    const blockedBtn = screen.getByRole('button', {
      name: `Không thể xóa mạch ${track.title}: có 2 học viên đang theo học`,
    });
    expect(blockedBtn).toBeDisabled();
  });
});
