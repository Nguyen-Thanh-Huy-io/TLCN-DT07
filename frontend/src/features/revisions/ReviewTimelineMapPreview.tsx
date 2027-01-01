'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import { isValidGeoCoord } from '@/features/lessons/utils/antique-map.strategy';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import { AtlasScope } from '@/features/historical-map/data/historical-map-atlas.data';
import {
  ATLAS_VIEWPORTS,
  computePointsBounds,
} from '@/features/historical-map/utils/historical-map.strategy';
import { BoundaryCatalogScope } from '@/features/historical-map/utils/province-picker.util';
import { resolveBoundaryIdsToGeoJson } from '@/features/historical-map/utils/static-boundary-cache.util';
import {
  computeGeoJsonBounds,
  type GeoJsonBounds,
  type GeoJsonObjectLike,
} from '@/features/historical-map/utils/territory-geojson.util';
import {
  toCanvasPinKind,
  toCanvasRouteEdges,
} from '@/features/timelines/utils/timeline-map-pins.util';
import { TimelineMapPinKind } from '@/services/entities/topic.service';
import type {
  ReviewTimelineMapPinPreview,
  ReviewTimelineRoutePreview,
  ReviewTimelineTerritoryPreview,
} from './review-preview.registry';

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#EFE6D2]/60 text-sm font-semibold text-[#6B4C1F]">
        Đang tải bản đồ lịch sử…
      </div>
    ),
  },
);

const TERRITORY_HYDRATION_SEP = '::';
const VALID_PIN_KINDS: ReadonlySet<string> = new Set(Object.values(TimelineMapPinKind));

function resolveTimelinePinKind(rawKind: string): TimelineMapPinKind {
  return VALID_PIN_KINDS.has(rawKind)
    ? (rawKind as TimelineMapPinKind)
    : TimelineMapPinKind.LANDMARK;
}

function resolveBoundaryScope(
  rawScope: ReviewTimelineTerritoryPreview['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

function getTerritoryHydrationKey(territory: ReviewTimelineTerritoryPreview): string | null {
  if (territory.geoJson) return null;
  const scope = resolveBoundaryScope(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

function mergeGeoJsonBounds(boxes: readonly GeoJsonBounds[]): GeoJsonBounds | null {
  if (boxes.length === 0) return null;
  let [[minLat, minLng], [maxLat, maxLng]] = boxes[0];
  for (let i = 1; i < boxes.length; i += 1) {
    const [[bMinLat, bMinLng], [bMaxLat, bMaxLng]] = boxes[i];
    if (bMinLat < minLat) minLat = bMinLat;
    if (bMinLng < minLng) minLng = bMinLng;
    if (bMaxLat > maxLat) maxLat = bMaxLat;
    if (bMaxLng > maxLng) maxLng = bMaxLng;
  }
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

function computePreviewFocusBounds(
  pins: readonly MapPinItem[],
  territories: readonly TerritoryOverlayItem[],
): GeoJsonBounds | null {
  const boxes: GeoJsonBounds[] = [];
  const validPoints = pins
    .filter((pin): pin is MapPinItem & { lat: number; lng: number } =>
      isValidGeoCoord(pin.lat, pin.lng),
    )
    .map((pin) => ({ lat: pin.lat, lng: pin.lng }));
  const pinBounds = computePointsBounds(validPoints);
  if (pinBounds) boxes.push(pinBounds);
  for (const territory of territories) {
    const tBounds = computeGeoJsonBounds(territory.geoJson);
    if (tBounds) boxes.push(tBounds);
  }
  return mergeGeoJsonBounds(boxes);
}

function computeInitialViewport(bounds: GeoJsonBounds | null): {
  lat: number;
  lng: number;
  zoom: number;
} {
  if (!bounds) return ATLAS_VIEWPORTS[AtlasScope.VIETNAM];
  const [[minLat, minLng], [maxLat, maxLng]] = bounds;
  const lat = Number(((minLat + maxLat) / 2).toFixed(4));
  const lng = Number(((minLng + maxLng) / 2).toFixed(4));
  const maxSpan = Math.max(Math.abs(maxLat - minLat), Math.abs(maxLng - minLng));
  let zoom = 9;
  if (maxSpan > 40) zoom = 3;
  else if (maxSpan > 15) zoom = 4;
  else if (maxSpan > 8) zoom = 5;
  else if (maxSpan > 3) zoom = 6;
  else if (maxSpan > 1) zoom = 7;
  else if (maxSpan > 0.35) zoom = 8;
  return { lat, lng, zoom };
}

function buildCanvasPinsFromPreview(
  mapPins: readonly ReviewTimelineMapPinPreview[],
): MapPinItem[] {
  return mapPins
    .filter(
      (pin): pin is ReviewTimelineMapPinPreview & { latitude: number; longitude: number } =>
        Boolean(pin.id) && isValidGeoCoord(pin.latitude, pin.longitude),
    )
    .map((pin) => ({
      id: pin.id,
      label: pin.title,
      description: pin.summary || undefined,
      yearText: pin.dateLabel || undefined,
      kind: toCanvasPinKind(resolveTimelinePinKind(pin.pinKind)),
      emoji: pin.emoji || null,
      lat: pin.latitude,
      lng: pin.longitude,
    }));
}

function buildCanvasTerritoriesFromPreview(
  territories: readonly ReviewTimelineTerritoryPreview[],
): TerritoryOverlayItem[] {
  return territories
    .filter((territory) => Boolean(territory.geoJson))
    .map((territory) => ({
      id: territory.id,
      name: territory.name,
      subtitle: territory.subtitle,
      strokeColor: territory.strokeColor,
      fillColor: territory.fillColor,
      fillOpacity: territory.fillOpacity,
      dashed: territory.dashed,
      labelLat: territory.labelLat,
      labelLng: territory.labelLng,
      geoJson: territory.geoJson,
    }));
}

function buildCanvasRoutesFromPreview(
  routes: readonly ReviewTimelineRoutePreview[],
  validPinIds: ReadonlySet<string>,
): readonly MapRouteEdge[] {
  const validRoutes = routes.filter(
    (route) => validPinIds.has(route.fromPinId) && validPinIds.has(route.toPinId),
  );
  return toCanvasRouteEdges(validRoutes, validRoutes.length > 0);
}

function useHydratedPreviewTerritories(
  territories: readonly ReviewTimelineTerritoryPreview[],
): readonly ReviewTimelineTerritoryPreview[] {
  const [hydratedGeoByKey, setHydratedGeoByKey] = useState<
    Record<string, GeoJsonObjectLike>
  >({});

  useEffect(() => {
    const pending = territories
      .map((territory) => {
        const key = getTerritoryHydrationKey(territory);
        const scope = resolveBoundaryScope(territory.boundaryScope);
        if (!key || !scope || !territory.boundaryIds?.length || hydratedGeoByKey[key]) {
          return null;
        }
        return { key, scope, boundaryIds: territory.boundaryIds };
      })
      .filter(
        (
          entry,
        ): entry is {
          key: string;
          scope: BoundaryCatalogScope;
          boundaryIds: readonly string[];
        } => entry !== null,
      );
    if (pending.length === 0) return undefined;

    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        pending.map(async (item) => {
          try {
            const geoJson = await resolveBoundaryIdsToGeoJson(
              item.scope,
              item.boundaryIds,
            );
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
        for (const [k, geo] of additions) next[k] = geo;
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [territories, hydratedGeoByKey]);

  return useMemo(
    () =>
      territories.map((territory) => {
        if (territory.geoJson) return territory;
        const key = getTerritoryHydrationKey(territory);
        const hydrated = key ? hydratedGeoByKey[key] : undefined;
        return hydrated
          ? { ...territory, geoJson: hydrated as Record<string, unknown> }
          : territory;
      }),
    [territories, hydratedGeoByKey],
  );
}

function PinPreviewRow({
  pin,
  isActive,
  onSelect,
}: {
  pin: ReviewTimelineMapPinPreview;
  isActive: boolean;
  onSelect: (pinId: string) => void;
}) {
  const canSelect = Boolean(pin.id);
  const rowClass = isActive
    ? 'border-[#7A1F24]/50 bg-[#FBECEB]/60'
    : 'border-slate-200 bg-slate-50/70 hover:border-amber-300 hover:bg-amber-50/40';

  return (
    <li>
      <button
        type="button"
        disabled={!canSelect}
        onClick={() => onSelect(pin.id)}
        aria-pressed={isActive}
        className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs text-slate-700 transition disabled:cursor-default ${rowClass}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-slate-900">
            {pin.emoji ? `${pin.emoji} ` : ''}
            {pin.title}
          </strong>
          {pin.kindLabel && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
              {pin.kindLabel}
            </span>
          )}
          {pin.nodeTitle && (
            <span className="text-slate-500">Mốc: {pin.nodeTitle}</span>
          )}
        </div>
        {pin.sourceText && (
          <p className="mt-0.5 text-[11px] text-slate-500">Nguồn: {pin.sourceText}</p>
        )}
      </button>
    </li>
  );
}

function TerritoryPreviewChip({
  territory,
}: {
  territory: ReviewTimelineTerritoryPreview;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs text-amber-950">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border"
        style={{
          backgroundColor: territory.fillColor,
          borderColor: territory.strokeColor,
        }}
      />
      <span>
        <strong>{territory.name}</strong>
        {territory.subtitle ? ` — ${territory.subtitle}` : ''}
      </span>
    </span>
  );
}

export interface ReviewTimelineMapPreviewProps {
  readonly mapPins?: readonly ReviewTimelineMapPinPreview[];
  readonly territories?: readonly ReviewTimelineTerritoryPreview[];
  readonly routes?: readonly ReviewTimelineRoutePreview[];
}

export function ReviewTimelineMapPreview({
  mapPins = [],
  territories = [],
  routes = [],
}: ReviewTimelineMapPreviewProps) {
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const hydratedTerritories = useHydratedPreviewTerritories(territories);
  const canvasPins = useMemo(() => buildCanvasPinsFromPreview(mapPins), [mapPins]);
  const canvasTerritories = useMemo(
    () => buildCanvasTerritoriesFromPreview(hydratedTerritories),
    [hydratedTerritories],
  );
  const validPinIds = useMemo(
    () => new Set(canvasPins.map((pin) => pin.id)),
    [canvasPins],
  );
  const routeEdges = useMemo(
    () => buildCanvasRoutesFromPreview(routes, validPinIds),
    [routes, validPinIds],
  );
  const focusBounds = useMemo(
    () => computePreviewFocusBounds(canvasPins, canvasTerritories),
    [canvasPins, canvasTerritories],
  );
  const initialViewport = useMemo(
    () => computeInitialViewport(focusBounds),
    [focusBounds],
  );
  const boundsKey = useMemo(
    () => (focusBounds ? JSON.stringify(focusBounds) : ''),
    [focusBounds],
  );

  useEffect(() => {
    if (!boundsKey) return undefined;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) setFocusTrigger((prev) => prev + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [boundsKey]);

  const handleSelectPin = useCallback((pinId: string) => {
    setActivePinId(pinId);
  }, []);

  const hasHydratableTerritory = useMemo(
    () => territories.some((t) => getTerritoryHydrationKey(t) !== null),
    [territories],
  );
  const shouldShowCanvas =
    canvasPins.length > 0 || canvasTerritories.length > 0 || hasHydratableTerritory;

  if (mapPins.length === 0 && territories.length === 0 && routes.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3" data-testid="review-timeline-map-preview">
      {shouldShowCanvas && (
        <div className="h-[360px] w-full overflow-hidden rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2] sm:h-[420px]">
          <AntiqueLeafletCanvas
            centerLat={initialViewport.lat}
            centerLng={initialViewport.lng}
            zoom={initialViewport.zoom}
            tilePreset={MapTilePreset.ANTIQUE_TERRAIN}
            pins={canvasPins}
            territories={canvasTerritories}
            activePinId={activePinId}
            activePinLabelOnly={false}
            hideOverlappingTerritoryLabels={true}
            showRoute={routeEdges.length > 0}
            routeStyle={MapRouteStyle.NONE}
            routeEdges={routeEdges}
            focusBounds={focusBounds}
            focusTrigger={focusTrigger}
            focusMaxZoom={12}
            focusPadding={{ topLeft: [40, 40], bottomRight: [40, 40] }}
            flyToMinZoom={7}
            scrollWheelZoom={true}
            frameless={true}
            heightClass="h-full w-full"
            onSelectPin={handleSelectPin}
          />
        </div>
      )}

      {mapPins.length > 0 && (
        <ul className="space-y-1.5" aria-label="Danh sách địa điểm trên bản đồ">
          {mapPins.map((pin, idx) => (
            <PinPreviewRow
              key={pin.id || `pin-${idx}-${pin.title}`}
              pin={pin}
              isActive={Boolean(pin.id) && pin.id === activePinId}
              onSelect={handleSelectPin}
            />
          ))}
        </ul>
      )}

      {territories.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Danh sách vùng lãnh thổ">
          {territories.map((territory, idx) => (
            <TerritoryPreviewChip
              key={territory.id || `territory-${idx}-${territory.name}`}
              territory={territory}
            />
          ))}
        </div>
      )}
    </div>
  );
}
