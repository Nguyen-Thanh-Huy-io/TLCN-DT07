import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';
import {
  ROLE_GROUPS,
  ROLES_METADATA_KEY,
} from '../common/access/access.constant';
import { RolesGuard } from '../common/access/roles.guard';
import { AuthGuard } from '../common/guards/auth.guard';
import { OptionalAuthGuard } from '../common/guards/optional-auth.guard';
import { TopicController } from './topic.controller';
import { TopicService } from './topic.service';

describe('TopicController access control (M5)', () => {
  it('protects GET /topics, GET /topics/:id/dependents and GET /topics/:id with AuthGuard, RolesGuard, and STAFF roles', () => {
    for (const handler of [
      TopicController.prototype.findAll,
      TopicController.prototype.getDependents,
      TopicController.prototype.findOne,
    ]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual([
        AuthGuard,
        RolesGuard,
      ]);
      expect(Reflect.getMetadata(ROLES_METADATA_KEY, handler)).toEqual(
        ROLE_GROUPS.STAFF,
      );
    }
  });

  it('forwards publishedOnly boolean flag on GET /topics/:id/dependents', async () => {
    const getDependents = jest.fn().mockResolvedValue({
      topicId: 'topic-1',
      topicName: 'Chủ đề 1',
      publishedOnly: true,
      total: 0,
      children: [],
      lessons: [],
      timelines: [],
      articles: [],
    });
    const controller = new TopicController({
      getDependents,
    } as unknown as TopicService);

    await controller.getDependents('topic-1', 'true');
    expect(getDependents).toHaveBeenLastCalledWith('topic-1', {
      publishedOnly: true,
    });

    await controller.getDependents('topic-1', 'false');
    expect(getDependents).toHaveBeenLastCalledWith('topic-1', {
      publishedOnly: false,
    });

    await controller.getDependents('topic-1', undefined);
    expect(getDependents).toHaveBeenLastCalledWith('topic-1', {
      publishedOnly: false,
    });
  });

  it('uses OptionalAuthGuard on GET /topics/tree and enforces publishedOnly for non-staff callers', async () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        TopicController.prototype.getTopicTree,
      ),
    ).toEqual([OptionalAuthGuard]);

    const getTopicTree = jest.fn().mockResolvedValue([]);
    const controller = new TopicController({
      getTopicTree,
    } as unknown as TopicService);

    await controller.getTopicTree({} as Request);
    expect(getTopicTree).toHaveBeenLastCalledWith({ publishedOnly: true });

    await controller.getTopicTree({
      user: { userId: 'u-1', role: UserRole.USER },
    } as unknown as Request);
    expect(getTopicTree).toHaveBeenLastCalledWith({ publishedOnly: true });

    await controller.getTopicTree({
      user: { userId: 'm-1', role: UserRole.MODERATOR },
    } as unknown as Request);
    expect(getTopicTree).toHaveBeenLastCalledWith({ publishedOnly: false });
  });
});
