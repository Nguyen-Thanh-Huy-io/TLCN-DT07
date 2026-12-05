'use client';

import { useMemo } from 'react';
import { useAuthSession } from './use-auth-session';
import {
  canAccessCmsPageByPolicy,
  canCmsAccess,
  CmsAction,
  CmsOwnershipScope,
  CmsResource,
  getDefaultOwnershipScope,
  getReadOnlyBannerMessage,
  type CmsAccessActor,
  type CmsAccessSubject,
} from './cms-rbac.policy';

export { CmsAction, CmsOwnershipScope, CmsResource };
export type { CmsAccessActor, CmsAccessSubject };

export function useCmsAccess(actorOverride?: CmsAccessActor | null) {
  const sessionUser = useAuthSession();
  const actor: CmsAccessActor | null | undefined =
    actorOverride !== undefined ? actorOverride : sessionUser;

  return useMemo(
    () => ({
      user: actor,
      can: (
        action: CmsAction,
        resource: CmsResource,
        subject?: CmsAccessSubject,
      ) => canCmsAccess(actor, action, resource, subject),
      canAccessPage: (page: string) =>
        canAccessCmsPageByPolicy(page, actor?.role),
      defaultScope: () => getDefaultOwnershipScope(actor),
      readOnlyMessage: (resource: CmsResource) =>
        getReadOnlyBannerMessage(actor, resource),
    }),
    [actor],
  );
}
