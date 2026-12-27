import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UserRole } from '@prisma/client';
import { ROLES_METADATA_KEY } from '../common/access/access.constant';
import { RolesGuard } from '../common/access/roles.guard';
import { AuthGuard } from '../common/guards/auth.guard';
import { MetricsController } from './metrics.controller';

describe('MetricsController security metadata (M5)', () => {
  it('protects /metrics and /metrics/json with AuthGuard, RolesGuard, and SUPERADMIN role', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, MetricsController);
    const roles = Reflect.getMetadata(ROLES_METADATA_KEY, MetricsController);

    expect(guards).toEqual([AuthGuard, RolesGuard]);
    expect(roles).toEqual([UserRole.SUPERADMIN]);
  });
});
