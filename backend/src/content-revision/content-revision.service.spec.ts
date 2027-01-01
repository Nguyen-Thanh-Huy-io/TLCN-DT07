import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  ContentRevisionService,
  diffPayloads,
} from './content-revision.service';
import { RevisionTargets } from './revision-targets';

/** Bảng content_revisions giả trong bộ nhớ, đủ cho các truy vấn service dùng. */
function fakePrisma() {
  const rows: any[] = [];
  let seq = 0;
  const match = (r: any, where: any = {}) =>
    Object.entries(where).every(([k, v]) => r[k] === v);
  return {
    rows,
    contentRevision: {
      count: jest.fn(
        async ({ where }) => rows.filter((r) => match(r, where)).length,
      ),
      findFirst: jest.fn(
        async ({ where }) => rows.find((r) => match(r, where)) ?? null,
      ),
      findUnique: jest.fn(
        async ({ where }) => rows.find((r) => r.id === where.id) ?? null,
      ),
      findMany: jest.fn(async ({ where }) =>
        rows.filter((r) => match(r, where)),
      ),
      create: jest.fn(async ({ data }) => {
        const row = { id: `rev-${++seq}`, reviewerId: null, ...data };
        rows.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }) => {
        const row = rows.find((r) => r.id === where.id);
        Object.assign(row, data);
        return row;
      }),
    },
    authUser: { findMany: jest.fn(async () => []) },
  };
}

describe('ContentRevisionService', () => {
  let live: Record<string, any>;
  let prisma: ReturnType<typeof fakePrisma>;
  let apply: jest.Mock;
  let service: ContentRevisionService;

  beforeEach(() => {
    live = {
      title: 'Trận Bạch Đằng',
      summary: 'Ngô Quyền đánh tan quân Nam Hán',
      status: 'PUBLISHED',
    };
    prisma = fakePrisma();
    apply = jest.fn(async (_id: string, payload: Record<string, any>) =>
      Object.assign(live, payload),
    );
    const target = {
      load: jest.fn(async () => ({ ...live })),
      title: (d: any) => d.title,
      status: (d: any) => d.status,
      toPayload: (d: any) => ({ title: d.title, summary: d.summary }),
      apply,
      overlay: (d: any, p: any) => ({ ...d, ...p }),
    };
    const targets = { get: () => target } as unknown as RevisionTargets;
    service = new ContentRevisionService(prisma as any, targets);
  });

  it('biên tập viên sửa nội dung đang xuất bản: lưu bản sửa, bản công khai giữ nguyên', async () => {
    const res = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Bản sửa', status: 'DRAFT' },
      'editor',
    );

    expect(res.revisionPending).toBe(true);
    expect(res.revision).toMatchObject({
      kind: 'PROPOSAL',
      status: 'PENDING',
      version: 2,
    });
    // status không nằm trong bản sửa; các trường khác lấy từ bản hiện tại.
    expect(res.revision.payload).toEqual({
      title: 'Trận Bạch Đằng',
      summary: 'Bản sửa',
    });
    expect(live.summary).toBe('Ngô Quyền đánh tan quân Nam Hán');
    expect(apply).not.toHaveBeenCalled();
  });

  it('sửa tiếp khi đã có bản chờ thì ghi đè đúng bản đó (tối đa một bản mở)', async () => {
    const first = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Lần 1' },
      'editor',
    );
    const second = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Lần 2' },
      'editor-2',
    );

    expect(second.revision.id).toBe(first.revision.id);
    expect(prisma.rows.filter((r) => r.kind === 'PROPOSAL')).toHaveLength(1);
    expect(second.revision).toMatchObject({
      authorId: 'editor-2',
      payload: { summary: 'Lần 2' },
    });
  });

  it('nhiều lần propose khác trường trên cùng bản chờ sẽ gộp thay đổi và giữ nguyên basePayload ban đầu', async () => {
    const first = await service.propose(
      'ARTICLE',
      'ev-1',
      { title: 'Tiêu đề mới' },
      'editor',
    );
    const second = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Tóm tắt mới' },
      'editor',
    );

    expect(second.revision.id).toBe(first.revision.id);
    expect(second.revision.payload).toEqual({
      title: 'Tiêu đề mới',
      summary: 'Tóm tắt mới',
    });
    expect(second.revision.basePayload).toEqual({
      title: 'Trận Bạch Đằng',
      summary: 'Ngô Quyền đánh tan quân Nam Hán',
    });

    await service.approve(second.revision.id, 'reviewer');
    expect(apply).toHaveBeenCalledWith('ev-1', {
      title: 'Tiêu đề mới',
      summary: 'Tóm tắt mới',
    });
  });

  it('duyệt: chụp bản cũ vào lịch sử rồi áp dụng bản sửa', async () => {
    const { revision } = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Bản sửa' },
      'editor',
    );

    const approved = await service.approve(revision.id, 'reviewer');

    expect(apply).toHaveBeenCalledWith('ev-1', { summary: 'Bản sửa' });
    expect(live.summary).toBe('Bản sửa');
    const snapshot = prisma.rows.find((r) => r.kind === 'SNAPSHOT');
    expect(snapshot).toMatchObject({
      version: 1,
      payload: { summary: 'Ngô Quyền đánh tan quân Nam Hán' },
    });
    expect(approved).toMatchObject({
      status: 'APPROVED',
      reviewerId: 'reviewer',
      version: 2,
    });
  });

  it('duyệt chỉ áp dụng trường biên tập viên đã đổi, không ghi đè sửa trực tiếp của người duyệt', async () => {
    const { revision } = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Bản sửa' },
      'editor',
    );
    // Người duyệt sửa thẳng tiêu đề trong lúc bản sửa đang chờ.
    live.title = 'Trận Bạch Đằng năm 938';

    const detail = await service.detail(revision.id);
    expect(detail.changes.map((c) => c.key)).toEqual(['summary']);

    await service.approve(revision.id, 'reviewer');
    expect(apply).toHaveBeenLastCalledWith('ev-1', { summary: 'Bản sửa' });
    expect(live).toMatchObject({
      title: 'Trận Bạch Đằng năm 938',
      summary: 'Bản sửa',
    });
  });

  it('không được tự duyệt bản sửa của chính mình', async () => {
    const { revision } = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'x' },
      'same-user',
    );
    await expect(service.approve(revision.id, 'same-user')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('từ chối bắt buộc có lý do và không đụng nội dung', async () => {
    const { revision } = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'x' },
      'editor',
    );
    await expect(service.reject(revision.id, 'reviewer', '  ')).rejects.toThrow(
      BadRequestException,
    );

    const rejected = await service.reject(
      revision.id,
      'reviewer',
      'Thiếu nguồn',
    );
    expect(rejected).toMatchObject({
      status: 'REJECTED',
      reviewNote: 'Thiếu nguồn',
    });
    expect(apply).not.toHaveBeenCalled();
  });

  it('khôi phục phiên bản cũ: bản hiện tại cũng được chụp lại trước', async () => {
    const { revision } = await service.propose(
      'ARTICLE',
      'ev-1',
      { summary: 'Bản sửa' },
      'editor',
    );
    await service.approve(revision.id, 'reviewer');
    const v1 = prisma.rows.find(
      (r) => r.kind === 'SNAPSHOT' && r.version === 1,
    );

    const res = await service.restore(v1.id, 'reviewer');

    expect(res.restoredVersion).toBe(1);
    expect(live.summary).toBe('Ngô Quyền đánh tan quân Nam Hán');
    expect(
      prisma.rows.filter((r) => r.kind === 'SNAPSHOT').map((r) => r.version),
    ).toEqual([1, 2]);
  });

  it('khác biệt chỉ gồm trường đổi (thứ tự khóa trong object không tính là đổi)', () => {
    const changes = diffPayloads(
      'ARTICLE',
      { title: 'A', contentBlocks: [{ id: '1', type: 'TEXT' }], tagIds: ['x'] },
      {
        title: 'A',
        contentBlocks: [{ type: 'TEXT', id: '1' }],
        tagIds: ['x', 'y'],
      },
    );
    expect(changes.map((c) => c.key)).toEqual(['tagIds']);
    expect(changes[0]).toMatchObject({
      label: 'Tag',
      before: ['x'],
      after: ['x', 'y'],
    });
  });

  it('diffPayloads không báo diff giả khi metadata đều trống ({}, null, { customKey: "" })', () => {
    expect(
      diffPayloads('ARTICLE', { metadata: {} }, { metadata: null }),
    ).toEqual([]);
    expect(
      diffPayloads(
        'ARTICLE',
        { metadata: {} },
        { metadata: { customKey: '' } },
      ),
    ).toEqual([]);
    expect(
      diffPayloads(
        'ARTICLE',
        { metadata: { customKey: '', nested: { empty: null, arr: [] } } },
        { metadata: null },
      ),
    ).toEqual([]);
    expect(
      diffPayloads(
        'ARTICLE',
        { metadata: { customKey: '' } },
        { metadata: { dynasty: 'Nhà Trần' } },
      ).map((c) => c.key),
    ).toEqual(['metadata']);
  });

  it('detail() trả currentPayload và giải tên topicId không đổi cùng articleIds/articleId trong nodes của TIMELINE', async () => {
    const timelinePayload = {
      title: 'Dòng thời gian Trần',
      topicId: 'topic-1',
      nodes: [
        {
          id: 'node-1',
          title: 'Bình Lệ Nguyên',
          articleId: 'art-1',
          articleIds: ['art-1', 'art-2'],
        },
      ],
    };
    const nextPayload = {
      ...timelinePayload,
      title: 'Dòng thời gian nhà Trần',
      nodes: [
        ...timelinePayload.nodes,
        {
          id: 'node-2',
          title: 'Bạch Đằng 1288',
          articleId: 'art-3',
          articleIds: ['art-3'],
        },
      ],
    };
    const timelinePrisma = {
      ...fakePrisma(),
      topic: {
        findMany: jest.fn(async () => [{ id: 'topic-1', name: 'Nhà Trần' }]),
      },
      article: {
        findMany: jest.fn(async () => [
          { id: 'art-1', title: 'Trận Bình Lệ Nguyên' },
          { id: 'art-2', title: 'Hội nghị Bình Than' },
          { id: 'art-3', title: 'Chiến thắng Bạch Đằng 1288' },
        ]),
      },
    };
    const timelineTarget = {
      load: jest.fn(async () => ({ ...timelinePayload })),
      title: (d: any) => d.title,
      status: () => 'PUBLISHED',
      toPayload: (d: any) => d,
      apply: jest.fn(),
      overlay: (d: any, p: any) => ({ ...d, ...p }),
    };
    const timelineService = new ContentRevisionService(
      timelinePrisma as any,
      { get: () => timelineTarget } as unknown as RevisionTargets,
    );
    const { revision } = await timelineService.propose(
      'TIMELINE',
      'tl-1',
      nextPayload,
      'editor',
    );

    const detail = await timelineService.detail(revision.id);

    expect(detail.currentPayload).toEqual(timelinePayload);
    expect(detail.labels).toEqual({
      'topic-1': 'Nhà Trần',
      'art-1': 'Trận Bình Lệ Nguyên',
      'art-2': 'Hội nghị Bình Than',
      'art-3': 'Chiến thắng Bạch Đằng 1288',
    });
    expect(timelinePrisma.topic.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['topic-1'] } },
      select: { id: true, name: true },
    });
    expect(timelinePrisma.article.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['art-1', 'art-2', 'art-3'] } },
      select: { id: true, title: true },
    });
  });

  it('detail() giải tên learningPathId cho CHAPTER từ bản loaded kể cả khi payload không giữ learningPathId', async () => {
    const chapterPrisma = {
      ...fakePrisma(),
      learningPath: {
        findMany: jest.fn(async () => [
          { id: 'lp-1', title: 'Lịch sử Việt Nam cận đại' },
        ]),
      },
    };
    const chapterTarget = {
      load: jest.fn(async () => ({
        title: 'Chương 1',
        description: 'Mở đầu',
        learningPathId: 'lp-1',
      })),
      title: (d: any) => d.title,
      status: () => 'PUBLISHED',
      toPayload: (d: any) => ({ title: d.title, description: d.description }),
      apply: jest.fn(),
      overlay: (d: any, p: any) => ({ ...d, ...p }),
    };
    const chapterService = new ContentRevisionService(
      chapterPrisma as any,
      { get: () => chapterTarget } as unknown as RevisionTargets,
    );
    const { revision } = await chapterService.propose(
      'CHAPTER',
      'ch-1',
      { title: 'Chương 1 (sửa)' },
      'editor',
    );

    const detail = await chapterService.detail(revision.id);

    expect(detail.currentPayload).toEqual({
      title: 'Chương 1',
      description: 'Mở đầu',
    });
    expect(detail.labels).toEqual({ 'lp-1': 'Lịch sử Việt Nam cận đại' });
  });

  it('detail() và history() bỏ qua mapPins/territories/routes khi SNAPSHOT TIMELINE cũ không chứa các khóa đó', async () => {
    const legacySnapshotPayload = {
      title: 'Dòng thời gian Trần',
      nodes: [{ id: 'n1', title: 'Bình Lệ Nguyên' }],
    };
    const currentTimeline = {
      title: 'Dòng thời gian Trần',
      nodes: [{ id: 'n1', title: 'Bình Lệ Nguyên' }],
      mapPins: [{ id: 'pin-1', title: 'Hà Nội' }],
      territories: [{ id: 'terr-1', name: 'Đại Việt' }],
      routes: [{ id: 'r1', fromPinId: 'pin-1', toPinId: 'pin-2' }],
    };
    const tlPrisma = fakePrisma();
    tlPrisma.rows.push({
      id: 'snap-legacy',
      contentType: 'TIMELINE',
      contentId: 'tl-1',
      kind: 'SNAPSHOT',
      status: 'ARCHIVED',
      version: 1,
      title: 'Dòng thời gian Trần',
      payload: legacySnapshotPayload,
      basePayload: null,
      authorId: 'reviewer',
      reviewerId: null,
      reviewNote: null,
      reviewedAt: null,
      createdAt: new Date('2026-12-30T00:00:00Z'),
      updatedAt: new Date('2026-12-30T00:00:00Z'),
    });
    const tlTarget = {
      load: jest.fn(async () => ({ ...currentTimeline })),
      title: (d: any) => d.title,
      status: () => 'PUBLISHED',
      toPayload: (d: any) => ({ ...d }),
      apply: jest.fn(),
      overlay: (d: any, p: any) => ({ ...d, ...p }),
    };
    const tlService = new ContentRevisionService(
      tlPrisma as any,
      { get: () => tlTarget } as unknown as RevisionTargets,
    );

    const detail = await tlService.detail('snap-legacy');
    expect(detail.changes).toEqual([]);

    const history = await tlService.history('TIMELINE', 'tl-1');
    expect(history.items[0].changedFields).toEqual([]);
  });
});
