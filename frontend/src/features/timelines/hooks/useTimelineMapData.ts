'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  searchPlaceNominatim,
  type NominatimSearchResult,
} from '@/features/lessons/utils/antique-map.strategy';
import {
  TimelineApiService,
  type TimelineMapPinItem,
  type TimelineMapRouteItem,
  type TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import {
  ContentRevisionApiService,
  isRevisionPending,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage } from '@/services/api';
import {
  BoundaryCatalogScope,
  extractProvinceFeatures,
  extractWorldCountryFeatures,
  type ProvinceFeatureItem,
} from '@/features/historical-map/utils/province-picker.util';
import type { GeoJsonObjectLike } from '@/features/historical-map/utils/territory-geojson.util';
import { resolveBoundaryIdsToGeoJson } from '@/features/historical-map/utils/static-boundary-cache.util';
import type { PinFormState } from '../components/TimelinePinFormCard';
import type { RouteFormState } from '../components/TimelineRouteFormCard';
import {
  DEFAULT_CENTER_LAT,
  DEFAULT_CENTER_LNG,
  DEFAULT_ZOOM,
  RETRY_ERROR_MSG,
  buildPinMetadata,
  computeAverageCenter,
  getTerritoryHydrationKey,
  normalizePinArticles,
  resolvePinNodeId,
  resolveTerritoryBoundaryScope,
} from '../utils/timeline-map-pins.util';
import {
  MAP_PROPOSAL_SAVED_MSG,
  buildOptimisticPinItem,
  overlayPendingMapDraft,
  toProposalPinsPayload,
  type PendingTimelineMapDraft,
} from '../utils/timeline-map-proposal.util';

export interface SavePinParams {
  form: PinFormState;
  editingPinId: string | null;
  parsedLat: number;
  parsedLng: number;
  hasValidDraftCoords: boolean;
  keepOpen: boolean;
}

export function useTimelineMapData({
  timelineId,
  loadBoundaries,
  proposeChangesOnly = false,
  refreshTick = 0,
  snapshotMapOverride = null,
  onRevisionProposed,
}: {
  timelineId: string;
  loadBoundaries: boolean;
  proposeChangesOnly?: boolean;
  refreshTick?: number;
  snapshotMapOverride?: PendingTimelineMapDraft | null;
  onRevisionProposed?: (revision: ContentRevisionItem, message: string) => void;
}) {
  const [pins, setPins] = useState<TimelineMapPinItem[]>([]);
  const [territories, setTerritories] = useState<TimelineMapTerritoryItem[]>([]);
  const [routes, setRoutes] = useState<TimelineMapRouteItem[]>([]);
  const [provinces, setProvinces] = useState<ProvinceFeatureItem[]>([]);
  const [worldCountries, setWorldCountries] = useState<ProvinceFeatureItem[]>([]);
  const [provincesLoading, setProvincesLoading] = useState(false);
  const [hydratedGeoByKey, setHydratedGeoByKey] = useState<Record<string, GeoJsonObjectLike>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewCenter, setViewCenter] = useState({
    lat: DEFAULT_CENTER_LAT,
    lng: DEFAULT_CENTER_LNG,
    zoom: DEFAULT_ZOOM,
  });
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<NominatimSearchResult[]>([]);

  const loadMapSnapshot = useCallback(async () => {
    const [rows, terrRows, routeRows, openDraft] = await Promise.all([
      TimelineApiService.listMapPins(timelineId),
      TimelineApiService.getMapTerritories(timelineId),
      TimelineApiService.getMapRoutes(timelineId),
      !snapshotMapOverride && proposeChangesOnly
        ? ContentRevisionApiService.openDraft<PendingTimelineMapDraft>(
            'TIMELINE',
            timelineId,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    return overlayPendingMapDraft({
      livePins: rows,
      liveTerritories: terrRows,
      liveRoutes: routeRows,
      draft: snapshotMapOverride ?? openDraft?.draft ?? null,
    });
  }, [timelineId, proposeChangesOnly, snapshotMapOverride]);

  const reloadAll = useCallback(async () => {
    const next = await loadMapSnapshot();
    setPins(next.pins);
    setTerritories(next.territories);
    setRoutes(next.routes);
  }, [loadMapSnapshot]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await loadMapSnapshot();
        if (cancelled) return;
        setPins(next.pins);
        setTerritories(next.territories);
        setRoutes(next.routes);
        setViewCenter(computeAverageCenter(next.pins));
      } catch (err) {
        if (!cancelled) {
          appToast.error('Không tải được bản đồ', extractErrorMessage(err, RETRY_ERROR_MSG));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadMapSnapshot, refreshTick]);

  useEffect(() => {
    if (!loadBoundaries || (provinces.length > 0 && worldCountries.length > 0)) {
      return;
    }
    let cancelled = false;
    (async () => {
      setProvincesLoading(true);
      try {
        const [vnData, worldData] = await Promise.all([
          provinces.length > 0
            ? Promise.resolve(null)
            : TimelineApiService.loadStaticGeoJson('/geo/vietnam-provinces.geojson'),
          worldCountries.length > 0
            ? Promise.resolve(null)
            : TimelineApiService.loadStaticGeoJson('/geo/world-countries.geojson'),
        ]);
        if (cancelled) return;
        if (vnData) setProvinces(extractProvinceFeatures(vnData));
        if (worldData) setWorldCountries(extractWorldCountryFeatures(worldData));
      } catch {
        if (!cancelled) appToast.error('Không tải được dữ liệu ranh giới');
      } finally {
        if (!cancelled) setProvincesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadBoundaries, provinces.length, worldCountries.length]);

  useEffect(() => {
    const pending = territories
      .map((t) => {
        const key = getTerritoryHydrationKey(t);
        const scope = resolveTerritoryBoundaryScope(t.boundaryScope);
        if (!key || !scope || !t.boundaryIds?.length || hydratedGeoByKey[key]) return null;
        return { key, scope, boundaryIds: t.boundaryIds };
      })
      .filter(
        (
          entry,
        ): entry is { key: string; scope: BoundaryCatalogScope; boundaryIds: string[] } =>
          entry !== null,
      );
    if (pending.length === 0) return;

    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        pending.map(async (item) => {
          try {
            const geoJson = await resolveBoundaryIdsToGeoJson(item.scope, item.boundaryIds);
            return geoJson ? ([item.key, geoJson] as const) : null;
          } catch {
            return null;
          }
        }),
      );
      if (cancelled) return;
      const additions = results.filter(
        (entry): entry is readonly [string, GeoJsonObjectLike] => entry !== null,
      );
      if (additions.length === 0) return;
      setHydratedGeoByKey((prev) => {
        const next = { ...prev };
        for (const [k, geo] of additions) {
          next[k] = geo;
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [territories, hydratedGeoByKey]);

  const hydratedTerritories = useMemo<TimelineMapTerritoryItem[]>(
    () =>
      territories.map((t) => {
        if (t.geoJson) return t;
        const key = getTerritoryHydrationKey(t);
        const hydrated = key ? hydratedGeoByKey[key] : undefined;
        return hydrated ? { ...t, geoJson: hydrated as Record<string, unknown> } : t;
      }),
    [territories, hydratedGeoByKey],
  );

  const runSavingAction = useCallback(
    async (action: () => Promise<void>, errorTitle: string): Promise<boolean> => {
      setSaving(true);
      try {
        await action();
        return true;
      } catch (err) {
        appToast.error(errorTitle, extractErrorMessage(err, RETRY_ERROR_MSG));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const handleSearchPlace = useCallback(async () => {
    const q = placeQuery.trim();
    if (!q) return;
    try {
      const results = await searchPlaceNominatim(q);
      setPlaceResults(results);
      if (results.length === 0) appToast.info('Không tìm thấy địa danh');
    } catch {
      setPlaceResults([]);
    }
  }, [placeQuery]);

  const proposeMapPatch = useCallback(
    async (patch: {
      mapPins?: Record<string, unknown>[];
      territories?: TimelineMapTerritoryItem[];
      routes?: TimelineMapRouteItem[];
    }) => {
      const saved = await TimelineApiService.update(timelineId, patch);
      if (isRevisionPending(saved)) {
        onRevisionProposed?.(saved.revision, saved.message);
      }
    },
    [timelineId, onRevisionProposed],
  );

  const savePin = useCallback(
    async ({
      form,
      editingPinId,
      parsedLat,
      parsedLng,
      hasValidDraftCoords,
      keepOpen,
    }: SavePinParams): Promise<boolean> => {
      if (!form.title.trim()) {
        appToast.error('Thiếu tên địa danh');
        return false;
      }
      if (!form.coordsConfirmed) {
        appToast.error('Chưa chọn vị trí', 'Click lên bản đồ hoặc tìm địa danh để xác nhận tọa độ.');
        return false;
      }
      if (!hasValidDraftCoords) {
        appToast.error('Tọa độ chưa hợp lệ');
        return false;
      }
      return runSavingAction(async () => {
        const normalizedArticles = normalizePinArticles(form.articles);
        const payload = {
          title: form.title.trim(),
          summary: form.summary.trim() || null,
          latitude: parsedLat,
          longitude: parsedLng,
          pinKind: form.pinKind,
          timelineNodeId: form.timelineNodeId ?? null,
          articleId: normalizedArticles[0]?.id ?? null,
          isPublished: form.isPublished,
          metadata: buildPinMetadata(form),
        };
        if (proposeChangesOnly) {
          const existing = editingPinId
            ? (pins.find((p) => p.id === editingPinId) ?? null)
            : null;
          const optimisticPin = buildOptimisticPinItem({
            timelineId,
            existing,
            payload,
            linkedArticles: normalizedArticles,
            displayOrder: pins.length + 1,
          });
          const nextPins = existing
            ? pins.map((p) => (p.id === existing.id ? optimisticPin : p))
            : [...pins, optimisticPin];
          await proposeMapPatch({ mapPins: toProposalPinsPayload(nextPins) });
          setPins(nextPins);
          appToast.success(MAP_PROPOSAL_SAVED_MSG);
          return;
        }
        if (editingPinId) {
          await TimelineApiService.updateMapPin(timelineId, editingPinId, payload);
          appToast.success('Đã cập nhật ghim');
        } else {
          await TimelineApiService.createMapPin(timelineId, payload);
          appToast.success(keepOpen ? 'Đã lưu ghim — chọn vị trí tiếp theo' : 'Đã lưu ghim mới');
        }
        await reloadAll();
      }, 'Lưu ghim thất bại');
    },
    [timelineId, pins, proposeChangesOnly, proposeMapPatch, reloadAll, runSavingAction],
  );

  const attachPinToNode = useCallback(
    async (pin: TimelineMapPinItem, targetNodeId: string) => {
      await runSavingAction(async () => {
        if (proposeChangesOnly) {
          const nextPins = pins.map((p) =>
            p.id === pin.id ? { ...p, timelineNodeId: targetNodeId, timelineNode: null } : p,
          );
          await proposeMapPatch({ mapPins: toProposalPinsPayload(nextPins) });
          setPins(nextPins);
          appToast.success(MAP_PROPOSAL_SAVED_MSG, pin.title);
          return;
        }
        await TimelineApiService.updateMapPin(timelineId, pin.id, { timelineNodeId: targetNodeId });
        await reloadAll();
        appToast.success('Đã gắn ghim vào mốc', pin.title);
      }, 'Gắn ghim vào mốc thất bại');
    },
    [timelineId, pins, proposeChangesOnly, proposeMapPatch, reloadAll, runSavingAction],
  );

  const bulkAttachUnlinked = useCallback(
    async (targetNodeId: string) => {
      const unlinked = pins.filter((p) => !resolvePinNodeId(p));
      if (unlinked.length === 0) return;
      await runSavingAction(async () => {
        if (proposeChangesOnly) {
          const nextPins = pins.map((p) =>
            resolvePinNodeId(p) ? p : { ...p, timelineNodeId: targetNodeId, timelineNode: null },
          );
          await proposeMapPatch({ mapPins: toProposalPinsPayload(nextPins) });
          setPins(nextPins);
          appToast.success(MAP_PROPOSAL_SAVED_MSG, `Đã gắn ${unlinked.length} ghim vào mốc`);
          return;
        }
        await Promise.all(
          unlinked.map((p) =>
            TimelineApiService.updateMapPin(timelineId, p.id, { timelineNodeId: targetNodeId }),
          ),
        );
        await reloadAll();
        appToast.success(`Đã gắn ${unlinked.length} ghim vào mốc`);
      }, 'Gắn hàng loạt thất bại');
    },
    [pins, timelineId, proposeChangesOnly, proposeMapPatch, reloadAll, runSavingAction],
  );

  const deletePin = useCallback(
    async (pin: TimelineMapPinItem): Promise<boolean> =>
      runSavingAction(async () => {
        if (proposeChangesOnly) {
          const nextPins = pins.filter((p) => p.id !== pin.id);
          await proposeMapPatch({ mapPins: toProposalPinsPayload(nextPins) });
          setPins(nextPins);
          appToast.success(MAP_PROPOSAL_SAVED_MSG, pin.title);
          return;
        }
        await TimelineApiService.deleteMapPin(timelineId, pin.id);
        appToast.success('Đã xoá ghim', pin.title);
        await reloadAll();
      }, 'Xoá ghim thất bại'),
    [timelineId, pins, proposeChangesOnly, proposeMapPatch, reloadAll, runSavingAction],
  );

  const movePin = useCallback(
    async (index: number, delta: -1 | 1) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= pins.length) return;
      const current = pins[index];
      const sibling = pins[targetIdx];
      const nextA =
        sibling.displayOrder === current.displayOrder ? targetIdx + 1 : sibling.displayOrder;
      const nextB =
        sibling.displayOrder === current.displayOrder ? index + 1 : current.displayOrder;
      await runSavingAction(async () => {
        if (proposeChangesOnly) {
          const nextPins = [...pins];
          nextPins[index] = { ...sibling, displayOrder: nextB };
          nextPins[targetIdx] = { ...current, displayOrder: nextA };
          await proposeMapPatch({ mapPins: toProposalPinsPayload(nextPins) });
          setPins(nextPins);
          appToast.success(MAP_PROPOSAL_SAVED_MSG);
          return;
        }
        await Promise.all([
          TimelineApiService.updateMapPin(timelineId, current.id, { displayOrder: nextA }),
          TimelineApiService.updateMapPin(timelineId, sibling.id, { displayOrder: nextB }),
        ]);
        await reloadAll();
      }, 'Đổi thứ tự thất bại');
    },
    [pins, timelineId, proposeChangesOnly, proposeMapPatch, reloadAll, runSavingAction],
  );

  const saveTerritory = useCallback(
    async (item: TimelineMapTerritoryItem): Promise<boolean> => {
      const exists = territories.some((t) => t.id === item.id);
      const nextList = exists
        ? territories.map((t) => (t.id === item.id ? item : t))
        : [...territories, item];
      return runSavingAction(async () => {
        if (proposeChangesOnly) {
          await proposeMapPatch({ territories: nextList });
          setTerritories(nextList);
          appToast.success(MAP_PROPOSAL_SAVED_MSG, item.name);
          return;
        }
        const saved = await TimelineApiService.saveMapTerritories(timelineId, nextList);
        setTerritories(saved);
        appToast.success('Đã lưu ranh giới lãnh thổ', item.name);
      }, 'Lưu ranh giới thất bại');
    },
    [territories, timelineId, proposeChangesOnly, proposeMapPatch, runSavingAction],
  );

  const deleteTerritory = useCallback(
    async (terr: TimelineMapTerritoryItem): Promise<boolean> => {
      const nextList = territories.filter((t) => t.id !== terr.id);
      return runSavingAction(async () => {
        if (proposeChangesOnly) {
          await proposeMapPatch({ territories: nextList });
          setTerritories(nextList);
          appToast.success(MAP_PROPOSAL_SAVED_MSG, terr.name);
          return;
        }
        const saved = await TimelineApiService.saveMapTerritories(timelineId, nextList);
        setTerritories(saved);
        appToast.success('Đã xoá ranh giới', terr.name);
      }, 'Xoá ranh giới thất bại');
    },
    [territories, timelineId, proposeChangesOnly, proposeMapPatch, runSavingAction],
  );

  const saveRoute = useCallback(
    async (routeForm: RouteFormState | null): Promise<boolean> => {
      if (!routeForm || routeForm.fromPinId === routeForm.toPinId) {
        appToast.error('Điểm đầu và điểm đích phải khác nhau');
        return false;
      }
      const nextItem: TimelineMapRouteItem = {
        id: routeForm.id ?? `route-${crypto.randomUUID()}`,
        fromPinId: routeForm.fromPinId,
        toPinId: routeForm.toPinId,
        style: routeForm.style,
        color: routeForm.color,
        linePattern: routeForm.linePattern,
        animated: routeForm.animated,
        label: routeForm.label.trim() || null,
        curved: routeForm.curved,
        timelineNodeId: routeForm.timelineNodeId ?? null,
      };
      const exists = routes.some((r) => r.id === nextItem.id);
      const nextList = exists
        ? routes.map((r) => (r.id === nextItem.id ? nextItem : r))
        : [...routes, nextItem];
      return runSavingAction(async () => {
        if (proposeChangesOnly) {
          await proposeMapPatch({ routes: nextList });
          setRoutes(nextList);
          appToast.success(MAP_PROPOSAL_SAVED_MSG);
          return;
        }
        const saved = await TimelineApiService.saveMapRoutes(timelineId, nextList);
        setRoutes(saved);
        appToast.success(exists ? 'Đã cập nhật mũi tên' : 'Đã lưu mũi tên mới');
      }, 'Lưu mũi tên thất bại');
    },
    [routes, timelineId, proposeChangesOnly, proposeMapPatch, runSavingAction],
  );

  const deleteRoute = useCallback(
    async (route: TimelineMapRouteItem): Promise<boolean> => {
      const nextList = routes.filter((r) => r.id !== route.id);
      return runSavingAction(async () => {
        if (proposeChangesOnly) {
          await proposeMapPatch({ routes: nextList });
          setRoutes(nextList);
          appToast.success(MAP_PROPOSAL_SAVED_MSG);
          return;
        }
        const saved = await TimelineApiService.saveMapRoutes(timelineId, nextList);
        setRoutes(saved);
        appToast.success('Đã xoá mũi tên');
      }, 'Xoá mũi tên thất bại');
    },
    [routes, timelineId, proposeChangesOnly, proposeMapPatch, runSavingAction],
  );

  return {
    pins,
    territories,
    hydratedTerritories,
    routes,
    provinces,
    worldCountries,
    provincesLoading,
    hydratedGeoByKey,
    loading,
    saving,
    viewCenter,
    setViewCenter,
    placeQuery,
    setPlaceQuery,
    placeResults,
    setPlaceResults,
    handleSearchPlace,
    savePin,
    attachPinToNode,
    bulkAttachUnlinked,
    deletePin,
    movePin,
    saveTerritory,
    deleteTerritory,
    saveRoute,
    deleteRoute,
  };
}
