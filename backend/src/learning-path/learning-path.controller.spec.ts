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
import { LearningPathController } from './learning-path.controller';
import { LearningPathService } from './learning-path.service';

describe('LearningPathController access control (M5)', () => {
  it('protects GET /learning-paths/tracks with AuthGuard, RolesGuard, and STAFF roles', () => {
    const handler = LearningPathController.prototype.findAllTracks;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual([
      AuthGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata(ROLES_METADATA_KEY, handler)).toEqual(
      ROLE_GROUPS.STAFF,
    );
  });

  it('uses OptionalAuthGuard on GET /learning-paths and GET /learning-paths/:id and enforces publishedOnly for non-staff', async () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        LearningPathController.prototype.findAllPaths,
      ),
    ).toEqual([OptionalAuthGuard]);
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        LearningPathController.prototype.findPathById,
      ),
    ).toEqual([OptionalAuthGuard]);

    const findAllPaths = jest.fn().mockResolvedValue([]);
    const findPathById = jest.fn().mockResolvedValue({});
    const controller = new LearningPathController({
      findAllPaths,
      findPathById,
    } as unknown as LearningPathService);

    await controller.findAllPaths({} as Request);
    expect(findAllPaths).toHaveBeenLastCalledWith({
      publishedOnly: true,
      actor: undefined,
    });

    const userActor = { userId: 'u-1', role: UserRole.USER };
    await controller.findPathById('p-1', {
      user: userActor,
    } as unknown as Request);
    expect(findPathById).toHaveBeenLastCalledWith('p-1', {
      publishedOnly: true,
      actor: userActor,
    });

    const adminActor = { userId: 'a-1', role: UserRole.ADMIN };
    await controller.findAllPaths({
      user: adminActor,
    } as unknown as Request);
    expect(findAllPaths).toHaveBeenLastCalledWith({
      publishedOnly: false,
      actor: adminActor,
    });

    const superAdminActor = { userId: 's-1', role: UserRole.SUPERADMIN };
    await controller.findPathById('p-1', {
      user: superAdminActor,
    } as unknown as Request);
    expect(findPathById).toHaveBeenLastCalledWith('p-1', {
      publishedOnly: false,
      actor: superAdminActor,
    });
  });
});
