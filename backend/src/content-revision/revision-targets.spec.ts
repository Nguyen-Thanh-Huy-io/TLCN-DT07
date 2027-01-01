import { NotFoundException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { ArticleService } from '../article/article.service';
import { PrismaService } from '../common/services/prisma.service';
import { LearningPathService } from '../learning-path/learning-path.service';
import { LessonService } from '../lesson/lesson.service';
import { TimelineService } from '../timeline/timeline.service';
import { TimelineMapPinService } from '../timeline/timeline-map-pin.service';
import { TopicService } from '../topic/topic.service';
import { RevisionContentType } from './content-revision.constant';
import { pickFields, RevisionTargets } from './revision-targets';

describe('RevisionTargets & pickFields', () => {
  const mockLessonSvc = { findOne: jest.fn(), update: jest.fn() };
  const mockArticleSvc = { findOne: jest.fn(), update: jest.fn() };
  const mockTimelineSvc = { findOne: jest.fn(), update: jest.fn() };
  const mockTopicSvc = { findOne: jest.fn(), update: jest.fn() };
  const mockLearningPathSvc = {
    findPathById: jest.fn(),
    updatePath: jest.fn(),
    updateChapter: jest.fn(),
  };
  const mockPrisma = { chapter: { findUnique: jest.fn() } };

  const moduleRef = {
    get: jest.fn((token: unknown) => {
      if (token === LessonService) return mockLessonSvc;
      if (token === ArticleService) return mockArticleSvc;
      if (token === TimelineService) return mockTimelineSvc;
      if (token === TopicService) return mockTopicSvc;
      if (token === LearningPathService) return mockLearningPathSvc;
      if (token === PrismaService) return mockPrisma;
      return null;
    }),
  } as unknown as ModuleRef;

  const targets = new RevisionTargets(moduleRef);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('throws NotFoundException for unknown revision content type', () => {
    expect(() =>
      targets.get('UNKNOWN' as unknown as RevisionContentType),
    ).toThrow(NotFoundException);
  });

  it('pickFields filters only editable fields for each content type', () => {
    const picked = pickFields('ARTICLE', {
      title: 'T1',
      summary: 'S1',
      status: 'PUBLISHED',
      slug: 'ignore-me',
    });
    expect(picked.title).toBe('T1');
    expect(picked.summary).toBe('S1');
    expect(picked.status).toBeUndefined();
    expect(picked.slug).toBeUndefined();
  });

  it('handles LESSON target load, title, status, toPayload, apply, and overlay (array + string content)', async () => {
    const t = targets.get('LESSON');
    mockLessonSvc.findOne.mockResolvedValue({ id: 'l1', title: 'L1' });
    mockLessonSvc.update.mockResolvedValue({ id: 'l1' });

    await expect(t.load('l1')).resolves.toEqual({ id: 'l1', title: 'L1' });
    expect(t.title({ title: 'L1' })).toBe('L1');
    expect(t.status({ status: 'PUBLISHED' })).toBe('PUBLISHED');

    const payloadNoContent = t.toPayload({ title: 'L1' });
    expect(payloadNoContent.content).toEqual([]);

    const payloadWithContent = t.toPayload({
      title: 'L1',
      content: [{ type: 'text' }],
    });
    expect(payloadWithContent.content).toEqual([{ type: 'text' }]);

    await t.apply('l1', { title: 'Updated' });
    expect(mockLessonSvc.update).toHaveBeenCalledWith('l1', {
      title: 'Updated',
    });

    const overlaidArr = t.overlay(
      { id: 'l1', description: 'Desc' },
      { content: [{ type: 'p' }] },
    );
    expect(overlaidArr.summary).toBe('Desc');
    expect(overlaidArr.contentRichText).toBe(JSON.stringify([{ type: 'p' }]));

    const overlaidStr = t.overlay(
      { id: 'l1' },
      { content: '<p>Hello</p>', description: '' },
    );
    expect(overlaidStr.summary).toBe('');
    expect(overlaidStr.contentRichText).toBe('<p>Hello</p>');

    const overlaidNull = t.overlay({ id: 'l1' }, {});
    expect(overlaidNull.contentRichText).toBe('[]');
  });

  it('handles TIMELINE target toPayload & overlay across all node article formats', async () => {
    const t = targets.get('TIMELINE');
    mockTimelineSvc.findOne.mockResolvedValue({ id: 'tl1', title: 'TL1' });
    mockTimelineSvc.update.mockResolvedValue({ id: 'tl1' });

    await t.load('tl1');
    expect(t.title({ title: 'TL1' })).toBe('TL1');
    expect(t.status({ status: 'DRAFT' })).toBe('DRAFT');
    await t.apply('tl1', { title: 'TL2' });
    expect(mockTimelineSvc.update).toHaveBeenCalledWith('tl1', {
      title: 'TL2',
    });

    // Non-array nodes
    expect(t.toPayload({ title: 'TL', nodes: null }).nodes).toEqual([]);

    // Mixed node formats: articleIds, articles[{articleId}], articles[{article:{id}}], single articleId, none
    const payload = t.toPayload({
      title: 'TL',
      nodes: [
        {
          id: 'n1',
          title: 'N1',
          description: 'D1',
          imageUrl: '/uploads/tl.jpg',
          dateText: '938',
          year: 938,
          month: 11,
          day: 1,
          endYear: 939,
          articleIds: ['a1', 'a1', '', 123],
        },
        {
          title: 'N2',
          articles: [{ articleId: 'a2' }, { article: { id: 'a3' } }, {}],
        },
        {
          id: '',
          title: 'N3',
          articleId: 'a4',
        },
        {
          title: 'N4',
          articleId: '',
        },
      ],
    });
    const nodes = payload.nodes as Array<Record<string, unknown>>;
    expect(nodes[0]).toMatchObject({
      id: 'n1',
      articleId: 'a1',
      articleIds: ['a1'],
      year: 938,
    });
    expect(nodes[1]).toMatchObject({
      articleId: 'a2',
      articleIds: ['a2', 'a3'],
      description: null,
    });
    expect(nodes[2]).toMatchObject({
      articleId: 'a4',
      articleIds: ['a4'],
    });
    expect(nodes[2].id).toBeUndefined();
    expect(nodes[3]).toMatchObject({
      articleId: null,
      articleIds: [],
    });

    // overlay without nodes array
    expect(t.overlay({ title: 'Old' }, { title: 'New' })).toEqual({
      title: 'New',
    });

    // overlay with live nodes and proposed nodes
    const overlaid = t.overlay(
      {
        title: 'Live',
        nodes: [
          {
            id: 'n1',
            extra: 'keep',
            articles: [
              { nodeId: 'n1', articleId: 'a1', article: { id: 'a1' } },
              { nodeId: 'n1', article: { id: 'a2' } },
            ],
          },
          {
            id: '',
            articles: 'not-array',
          },
        ],
      },
      {
        nodes: [
          {
            id: 'n1',
            title: 'Updated N1',
            articleIds: ['a1', 'a2', 'missing'],
          },
          { title: 'New N2', articleIds: ['a2'] },
        ],
      },
    );
    expect(overlaid.nodes).toHaveLength(2);
    expect(overlaid.nodes[0].extra).toBe('keep');
    expect(overlaid.nodes[0].articles).toHaveLength(2);
    expect(overlaid.nodes[1].articles).toHaveLength(1);
    expect(overlaid.nodes[1].articles[0].articleId).toBe('a2');

    // overlay when liveNodes is not array
    const overlaidNoLive = t.overlay(
      { title: 'NoLive', nodes: null },
      { nodes: [{ title: 'P1' }] },
    );
    expect(overlaidNoLive.nodes[0].articles).toEqual([]);
  });

  it('handles TIMELINE load, toPayload, and apply with TimelineMapPinService (remapping draft pin ids in routes)', async () => {
    const mockMapSvc = {
      listByTimeline: jest.fn().mockResolvedValue([
        {
          id: 'pin-1',
          title: 'Hà Nội',
          summary: 'Kinh đô',
          latitude: 21.0285,
          longitude: 105.8542,
          pinKind: 'CAPITAL',
          timelineNodeId: 'n1',
          articleId: null,
          isPublished: true,
          displayOrder: 1,
          metadata: null,
          articles: [{ id: 'a1', title: 'Ignored volatile field' }],
        },
      ]),
      getTerritoriesByTimeline: jest.fn().mockResolvedValue([{ id: 'terr-1' }]),
      getRoutesByTimeline: jest
        .fn()
        .mockResolvedValue([
          { id: 'r1', fromPinId: 'pin-1', toPinId: 'pin-2' },
        ]),
      replacePinsForTimeline: jest.fn().mockResolvedValue({
        idMap: { 'pin-1': 'pin-1', 'draft-pin-new': 'pin-real-2' },
        pins: [],
      }),
      saveTerritoriesByTimeline: jest.fn().mockResolvedValue([]),
      saveRoutesByTimeline: jest.fn().mockResolvedValue([]),
    };
    const refWithMap = {
      get: jest.fn((token: unknown) => {
        if (token === TimelineService) return mockTimelineSvc;
        if (token === TimelineMapPinService) return mockMapSvc;
        return null;
      }),
    } as unknown as ModuleRef;
    const t = new RevisionTargets(refWithMap).get('TIMELINE');

    mockTimelineSvc.findOne.mockResolvedValue({
      id: 'tl-map',
      title: 'TL Map',
      nodes: [],
    });

    const loaded = await t.load('tl-map');
    expect(loaded.mapPins).toHaveLength(1);
    expect(loaded.territories).toEqual([{ id: 'terr-1' }]);
    expect(loaded.routes).toHaveLength(1);

    const payload = t.toPayload(loaded);
    expect(payload.mapPins).toEqual([
      {
        id: 'pin-1',
        title: 'Hà Nội',
        summary: 'Kinh đô',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'CAPITAL',
        timelineNodeId: 'n1',
        articleId: null,
        isPublished: true,
        displayOrder: 1,
        metadata: null,
      },
    ]);
    expect(payload.territories).toEqual([{ id: 'terr-1' }]);
    expect(payload.routes).toEqual([
      { id: 'r1', fromPinId: 'pin-1', toPinId: 'pin-2' },
    ]);

    mockTimelineSvc.update.mockClear();
    await t.apply('tl-map', {
      mapPins: [{ id: 'pin-1' }, { id: 'draft-pin-new' }],
      territories: [{ id: 'terr-2' }],
      routes: [{ id: 'r-new', fromPinId: 'pin-1', toPinId: 'draft-pin-new' }],
    });
    expect(mockTimelineSvc.update).not.toHaveBeenCalled();
    expect(mockMapSvc.replacePinsForTimeline).toHaveBeenCalledWith('tl-map', [
      { id: 'pin-1' },
      { id: 'draft-pin-new' },
    ]);
    expect(mockMapSvc.saveTerritoriesByTimeline).toHaveBeenCalledWith(
      'tl-map',
      [{ id: 'terr-2' }],
    );
    expect(mockMapSvc.saveRoutesByTimeline).toHaveBeenCalledWith('tl-map', [
      { id: 'r-new', fromPinId: 'pin-1', toPinId: 'pin-real-2' },
    ]);
  });

  it('handles ARTICLE, TOPIC, LEARNING_PATH, and CHAPTER simple targets', async () => {
    const articleT = targets.get('ARTICLE');
    mockArticleSvc.findOne.mockResolvedValue({ id: 'a1', title: 'A1' });
    mockArticleSvc.update.mockResolvedValue({ id: 'a1' });
    await articleT.load('a1');
    expect(articleT.title({ title: 'A1' })).toBe('A1');
    expect(articleT.status({ status: 'PUBLISHED' })).toBe('PUBLISHED');
    expect(articleT.overlay({ a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 });
    await articleT.apply('a1', { title: 'A2' });

    const topicT = targets.get('TOPIC');
    mockTopicSvc.findOne.mockResolvedValue({ id: 'tp1', name: 'TP1' });
    mockTopicSvc.update.mockResolvedValue({ id: 'tp1' });
    await topicT.load('tp1');
    expect(topicT.title({ name: 'TP1' })).toBe('TP1');
    expect(topicT.toPayload({ name: 'TP1', slug: 'ignored' }).name).toBe('TP1');
    await topicT.apply('tp1', { name: 'TP2' });

    const lpT = targets.get('LEARNING_PATH');
    mockLearningPathSvc.findPathById.mockResolvedValue({
      id: 'lp1',
      title: 'LP1',
    });
    mockLearningPathSvc.updatePath.mockResolvedValue({ id: 'lp1' });
    await lpT.load('lp1');
    expect(lpT.title({ title: 'LP1' })).toBe('LP1');
    await lpT.apply('lp1', { title: 'LP2' });

    const chT = targets.get('CHAPTER');
    mockPrisma.chapter.findUnique.mockResolvedValueOnce(null);
    await expect(chT.load('missing')).rejects.toThrow(NotFoundException);

    mockPrisma.chapter.findUnique.mockResolvedValueOnce({
      id: 'ch1',
      title: 'CH1',
    });
    mockLearningPathSvc.updateChapter.mockResolvedValue({ id: 'ch1' });
    await expect(chT.load('ch1')).resolves.toEqual({ id: 'ch1', title: 'CH1' });
    expect(chT.title({ title: 'CH1' })).toBe('CH1');
    await chT.apply('ch1', { title: 'CH2' });
  });
});
