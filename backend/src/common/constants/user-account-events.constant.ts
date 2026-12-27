import { UserRole } from '@prisma/client';

export const USER_ACCOUNT_EVENTS = {
  ROLE_CHANGED: 'user.role.changed',
} as const;

export interface UserRoleChangedPayload {
  readonly userId: string;
  readonly email: string;
  readonly username: string;
  readonly previousRole: UserRole;
  readonly newRole: UserRole;
  readonly verified: boolean;
  readonly changedById?: string | null;
}
