"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  promoteRootEraToChildEras,
  resolveInitialRealmId,
  type TimelineRealmSummary,
} from "./TimelineRealmSwitch";
import type { Era } from "./sk-adapter";
import {
  BACKGROUND_HYDRATION_FALLBACK_MS,
  BACKGROUND_HYDRATION_TIMEOUT_MS,
  REALM_LOAD_ERROR_MESSAGE,
  TIMELINE_REALM_ALL_PARAM,
  TIMELINE_REALM_API_PATH,
  areAllRealmsInitiallyLoaded,
  buildOrderedRootEras,
  computeInitialActiveRealmId,
  eraOwnsFocusTocId,
  mergeLoadedEras,
  syncRealmScopeToUrl,
  toRealmSummariesFromEras,
  type IdleCallbackHandle,
  type IdleWindow,
  type TimelineRealmApiResponse,
} from "./timeline-explorer.util";

export function useTimelineRealmLoader({
  initialEras,
  availableRealms,
  initialFocusTocId,
  initialScopeSlug,
  initialRealmPartial = false,
  onApplyFocusFromEra,
}: {
  initialEras: Era[];
  availableRealms?: TimelineRealmSummary[];
  initialFocusTocId: string | null;
  initialScopeSlug: string | null;
  initialRealmPartial?: boolean;
  onApplyFocusFromEra: (owner: Era, focusTocId: string) => void;
}) {
  const hasExternalRealms = Boolean(availableRealms && availableRealms.length > 0);
  const realmSummaries = useMemo<TimelineRealmSummary[]>(
    () =>
      hasExternalRealms && availableRealms
        ? availableRealms
        : toRealmSummariesFromEras(initialEras),
    [hasExternalRealms, availableRealms, initialEras],
  );
  const hasRealmSwitch = realmSummaries.length >= 2;

  const [loadedErasById, setLoadedErasById] = useState<ReadonlyMap<string, Era>>(
    () => new Map(initialEras.map((era) => [era.id, era])),
  );
  const [allRealmsLoaded, setAllRealmsLoaded] = useState<boolean>(() =>
    areAllRealmsInitiallyLoaded(initialEras, availableRealms, hasExternalRealms),
  );
  const [loadingRealmKey, setLoadingRealmKey] = useState<string | null>(null);
  const [realmLoadError, setRealmLoadError] = useState<string | null>(null);
  const [failedRealmKey, setFailedRealmKey] = useState<string | null>(null);
  const [pendingFocusTocId, setPendingFocusTocId] = useState<string | null>(null);
  const inFlightRealmKeysRef = useRef<Set<string>>(new Set());
  const hydratedRealmIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!initialRealmPartial) return;
    const initialEra = initialEras[0];
    if (!initialEra || hydratedRealmIdsRef.current.has(initialEra.id)) return;
    hydratedRealmIdsRef.current.add(initialEra.id);

    const controller = new AbortController();
    const realmParam = initialEra.slug || initialEra.id;
    const idleWindow = window as IdleWindow;

    const runHydration = () => {
      axios
        .get<TimelineRealmApiResponse>(TIMELINE_REALM_API_PATH, {
          params: { realm: realmParam },
          signal: controller.signal,
        })
        .then((response) => {
          if (controller.signal.aborted) return;
          const incoming = Array.isArray(response.data?.eras) ? response.data.eras : [];
          if (incoming.length === 0) return;
          setLoadedErasById((prev) => mergeLoadedEras(prev, incoming));
        })
        .catch(() => {
          // Silently ignore background hydration cancellation or transient errors.
        });
    };

    let idleHandle: IdleCallbackHandle | undefined;
    let timeoutHandle: number | undefined;
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleHandle = idleWindow.requestIdleCallback(runHydration, {
        timeout: BACKGROUND_HYDRATION_TIMEOUT_MS,
      });
    } else {
      timeoutHandle = window.setTimeout(runHydration, BACKGROUND_HYDRATION_FALLBACK_MS);
    }

    return () => {
      controller.abort();
      if (idleHandle !== undefined && typeof idleWindow.cancelIdleCallback === "function") {
        idleWindow.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, [initialRealmPartial, initialEras]);

  const rootEras = useMemo(
    () => buildOrderedRootEras(initialEras, realmSummaries, loadedErasById, hasExternalRealms),
    [initialEras, realmSummaries, loadedErasById, hasExternalRealms],
  );

  const [activeRealmId, setActiveRealmId] = useState<string | null>(() =>
    computeInitialActiveRealmId(
      hasRealmSwitch,
      initialEras,
      realmSummaries,
      initialScopeSlug,
      initialFocusTocId,
    ),
  );

  const activeRealm = useMemo(() => {
    if (!hasRealmSwitch) return rootEras[0] ?? null;
    return activeRealmId ? loadedErasById.get(activeRealmId) ?? null : null;
  }, [hasRealmSwitch, activeRealmId, loadedErasById, rootEras]);

  const baseEras = useMemo(() => {
    if (hasRealmSwitch) {
      return activeRealm ? promoteRootEraToChildEras(activeRealm) : [];
    }
    return rootEras;
  }, [hasRealmSwitch, activeRealm, rootEras]);

  const loadRealm = useCallback(
    async (realmKey: string) => {
      if (realmKey === TIMELINE_REALM_ALL_PARAM && allRealmsLoaded) return;
      if (realmKey !== TIMELINE_REALM_ALL_PARAM && loadedErasById.has(realmKey)) return;
      if (inFlightRealmKeysRef.current.has(realmKey)) return;

      inFlightRealmKeysRef.current.add(realmKey);
      setLoadingRealmKey(realmKey);
      setRealmLoadError(null);
      setFailedRealmKey(null);

      try {
        const response = await axios.get<TimelineRealmApiResponse>(TIMELINE_REALM_API_PATH, {
          params: { realm: realmKey },
        });
        const incoming = Array.isArray(response.data?.eras) ? response.data.eras : [];
        if (incoming.length === 0) {
          throw new Error(REALM_LOAD_ERROR_MESSAGE);
        }
        setLoadedErasById((prev) => mergeLoadedEras(prev, incoming));
        if (realmKey === TIMELINE_REALM_ALL_PARAM) {
          setAllRealmsLoaded(true);
        }
      } catch {
        setRealmLoadError(REALM_LOAD_ERROR_MESSAGE);
        setFailedRealmKey(realmKey);
      } finally {
        inFlightRealmKeysRef.current.delete(realmKey);
        setLoadingRealmKey((current) => (current === realmKey ? null : current));
      }
    },
    [allRealmsLoaded, loadedErasById],
  );

  const handleInitialUrlParams = useCallback(
    (scope: string | null, focus: string | null) => {
      const effectiveFocus = focus ?? initialFocusTocId;
      const effectiveScope = scope ?? initialScopeSlug;

      if (effectiveFocus) {
        const owner = rootEras.find((era) => eraOwnsFocusTocId(era, effectiveFocus));
        if (owner) {
          setActiveRealmId(owner.id);
          onApplyFocusFromEra(owner, effectiveFocus);
          return;
        }
        if (!allRealmsLoaded) {
          setPendingFocusTocId(effectiveFocus);
          void loadRealm(TIMELINE_REALM_ALL_PARAM);
          return;
        }
      }

      if (effectiveScope && hasRealmSwitch) {
        const targetId = resolveInitialRealmId(realmSummaries, effectiveScope, null);
        if (!targetId) return;
        setActiveRealmId(targetId);
        if (!loadedErasById.has(targetId)) {
          void loadRealm(targetId);
        }
      }
    },
    [
      initialFocusTocId,
      initialScopeSlug,
      rootEras,
      allRealmsLoaded,
      hasRealmSwitch,
      realmSummaries,
      loadedErasById,
      onApplyFocusFromEra,
      loadRealm,
    ],
  );

  useEffect(() => {
    if (!pendingFocusTocId) return;
    const owner = rootEras.find((era) => eraOwnsFocusTocId(era, pendingFocusTocId));
    if (owner) {
      void Promise.resolve().then(() => {
        setActiveRealmId(owner.id);
        onApplyFocusFromEra(owner, pendingFocusTocId);
        setPendingFocusTocId(null);
      });
      return;
    }
    if (allRealmsLoaded) {
      void Promise.resolve().then(() => {
        setPendingFocusTocId(null);
      });
    }
  }, [pendingFocusTocId, rootEras, allRealmsLoaded, onApplyFocusFromEra]);

  const clearRealmError = useCallback(() => {
    setRealmLoadError(null);
    setFailedRealmKey(null);
  }, []);

  const ensureRealmLoaded = useCallback(
    (realmId: string) => {
      setActiveRealmId(realmId);
      clearRealmError();
      const targetRealm = realmSummaries.find((e) => e.id === realmId);
      syncRealmScopeToUrl(targetRealm?.slug);
      if (!loadedErasById.has(realmId)) {
        void loadRealm(realmId);
      }
    },
    [clearRealmError, realmSummaries, loadedErasById, loadRealm],
  );

  const ensureAllRealmsLoaded = useCallback(() => {
    if (!allRealmsLoaded) {
      void loadRealm(TIMELINE_REALM_ALL_PARAM);
    }
  }, [allRealmsLoaded, loadRealm]);

  const retryRealmLoad = useCallback(
    (isCompareMode: boolean) => {
      const keyToRetry =
        failedRealmKey ?? (isCompareMode ? TIMELINE_REALM_ALL_PARAM : activeRealmId);
      if (keyToRetry) {
        void loadRealm(keyToRetry);
      }
    },
    [failedRealmKey, activeRealmId, loadRealm],
  );

  return {
    realmSummaries,
    hasRealmSwitch,
    rootEras,
    activeRealmId,
    activeRealm,
    baseEras,
    allRealmsLoaded,
    loadingRealmKey,
    realmLoadError,
    handleInitialUrlParams,
    ensureRealmLoaded,
    ensureAllRealmsLoaded,
    retryRealmLoad,
  };
}
