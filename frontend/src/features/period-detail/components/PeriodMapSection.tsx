'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { BookOpen, Clock, Compass, MapPin, Route } from 'lucide-react';
import {
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  MAP_TILE_CONFIGS,
  formatCoordinatesLabel,
} from '@/features/lessons/utils/antique-map.strategy';
import {
  PUBLIC_ROUTES,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapRoute,
  type PublicHistoricalMapTerritory,
} from '@/services/public/public-content.service';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import { computePointsBounds } from '@/features/historical-map/utils/historical-map.strategy';
import { BoundaryCatalogScope } from '@/features/historical-map/utils/province-picker.util';
import { resolveBoundaryIdsToGeoJson } from '@/features/historical-map/utils/static-boundary-cache.util';
import {
  computeGeoJsonBounds,
  type GeoJsonBounds,
  type GeoJsonObjectLike,
} from '@/features/historical-map/utils/territory-geojson.util';
import { TimelineMapPinKind } from '@/services/entities/topic.service';

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] w-full items-center justify-center rounded-xl border border-[#B8893F]/45 bg-[#EFE6D2]/70 text-sm font-semibold text-[#6B4C1F]">
        Đang mở bản đồ lịch sử…
      </div>
    ),
  },
);

const TERRITORY_HYDRATION_SEP = '::';
const VALID_ROUTE_STYLES = new Set<string>(Object.values(MapRouteStyle));
const VALID_ROUTE_LINE_PATTERNS = new Set<string>(Object.values(MapRouteLinePattern));

function mapKindToCanvas(kind: string): MapPinKind {
  switch (kind) {
    case MapPinKind.CAPITAL:
      return MapPinKind.CAPITAL;
    case MapPinKind.BATTLE:
      return MapPinKind.BATTLE;
    case MapPinKind.HERITAGE:
      return MapPinKind.HERITAGE;
    case TimelineMapPinKind.PROVINCE:
      return MapPinKind.PROVINCE;
    default:
      return MapPinKind.LANDMARK;
  }
}

function getPinTimeLabel(pin: Pick<PublicHistoricalMapPin, 'metadata'>): string | null {
  const value = pin.metadata?.timeLabel?.trim();
  return value ? value : null;
}

function resolveBoundaryScope(
  rawScope: PublicHistoricalMapTerritory['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

function getTerritoryHydrationKey(territory: PublicHistoricalMapTerritory): string | null {
  if (territory.geoJson) return null;
  const scope = resolveBoundaryScope(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

function mergeBounds(boxes: readonly GeoJsonBounds[]): GeoJsonBounds | null {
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

function buildCanvasRouteEdges(
  mapRoutes: readonly PublicHistoricalMapRoute[],
): MapRouteEdge[] {
  return mapRoutes
    .filter((r) => Boolean(r.fromPinSlug && r.toPinSlug && r.fromPinSlug !== r.toPinSlug))
    .map((r) => ({
      id: r.id,
      fromPinId: r.fromPinSlug,
      toPinId: r.toPinSlug,
      style: VALID_ROUTE_STYLES.has(r.style)
        ? (r.style as MapRouteStyle)
        : MapRouteStyle.SEQUENCE,
      color: r.color ?? null,
      linePattern:
        r.linePattern && VALID_ROUTE_LINE_PATTERNS.has(r.linePattern)
          ? (r.linePattern as MapRouteLinePattern)
          : null,
      animated: Boolean(r.animated),
      label: r.label ?? null,
      curved: r.curved ?? true,
    }));
}

function formatMapCountsSummary(
  pinCount: number,
  territoryCount: number,
  routeCount: number,
): string {
  const parts: string[] = [];
  if (pinCount > 0) parts.push(`${pinCount} địa danh`);
  if (territoryCount > 0) parts.push(`${territoryCount} vùng lãnh thổ`);
  if (routeCount > 0) parts.push(`${routeCount} tuyến`);
  return parts.join(' · ');
}

function useHydratedTerritories(
  mapTerritories: readonly PublicHistoricalMapTerritory[],
): TerritoryOverlayItem[] {
  const [hydratedGeoByKey, setHydratedGeoByKey] = useState<
    Record<string, GeoJsonObjectLike>
  >({});

  useEffect(() => {
    const pending = mapTerritories
      .map((t) => {
        const key = getTerritoryHydrationKey(t);
        const scope = resolveBoundaryScope(t.boundaryScope);
        if (!key || !scope || !t.boundaryIds?.length || hydratedGeoByKey[key]) return null;
        return { key, scope, boundaryIds: [...t.boundaryIds] };
      })
      .filter(
        (entry): entry is { key: string; scope: BoundaryCatalogScope; boundaryIds: string[] } =>
          entry !== null,
      );
    if (pending.length === 0) return undefined;

    let cancelled = false;
    void Promise.all(
      pending.map(async (item) => {
        try {
          const geoJson = await resolveBoundaryIdsToGeoJson(item.scope, item.boundaryIds);
          return geoJson ? ([item.key, geoJson] as const) : null;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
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
    });

    return () => {
      cancelled = true;
    };
  }, [mapTerritories, hydratedGeoByKey]);

  return useMemo(
    () =>
      mapTerritories
        .map((t): TerritoryOverlayItem | null => {
          const key = getTerritoryHydrationKey(t);
          const geoJson = t.geoJson ?? (key ? hydratedGeoByKey[key] ?? null : null);
          if (!geoJson) return null;
          return {
            id: t.id,
            name: t.name,
            subtitle: t.subtitle ?? '',
            strokeColor: t.strokeColor,
            fillColor: t.fillColor,
            fillOpacity: t.fillOpacity,
            dashed: t.dashed,
            labelLat: t.labelLat,
            labelLng: t.labelLng,
            geoJson,
          };
        })
        .filter((item): item is TerritoryOverlayItem => item !== null),
    [mapTerritories, hydratedGeoByKey],
  );
}

function PeriodActivePinCard({ activePin }: { activePin: PublicHistoricalMapPin }) {
  const activeKind = mapKindToCanvas(activePin.pinKind);
  const activePinTimeLabel = getPinTimeLabel(activePin);
  return (
    <div className="rounded-xl border border-[#B8893F]/40 bg-[#FFFBF2] p-4">
      <span
        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
        style={{
          color: MAP_PIN_KIND_META[activeKind].color,
          background: MAP_PIN_KIND_META[activeKind].bg,
        }}
      >
        {MAP_PIN_KIND_META[activeKind].label}
      </span>
      <h3 className="m-0 mt-2 font-serif text-lg font-bold text-[#5C191C]">
        {activePin.metadata?.emoji ? `${activePin.metadata.emoji} ` : ''}
        {activePin.title}
      </h3>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6E5846]">
        {activePinTimeLabel && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#B8893F]/15 px-2 py-0.5 font-semibold text-[#6B4C1F]">
            <Clock size={11} /> {activePinTimeLabel}
          </span>
        )}
        <span className="font-mono">
          {formatCoordinatesLabel(activePin.latitude, activePin.longitude)}
        </span>
      </div>
      {activePin.summary && (
        <p className="m-0 mt-2.5 text-sm leading-relaxed text-[#4F3B2C]">
          {activePin.summary}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {activePin.articleSlug && (
          <Link
            href={PUBLIC_ROUTES.ARTICLE(activePin.articleSlug)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8d2f2c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#7A1F24]"
          >
            <BookOpen size={13} /> Đọc bài viết
          </Link>
        )}
        <Link
          href={`${PUBLIC_ROUTES.HISTORICAL_MAP}?pin=${encodeURIComponent(activePin.slug)}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#B8893F]/50 bg-white px-3 py-1.5 text-xs font-bold text-[#5C191C] hover:bg-[#F3E7CC]"
        >
          <MapPin size={13} /> Mở trên Atlas lớn
        </Link>
      </div>
    </div>
  );
}

export function PeriodMapSection({
  periodTitle,
  mapPins,
  mapTerritories = [],
  mapRoutes = [],
}: {
  periodTitle: string;
  mapPins: readonly PublicHistoricalMapPin[];
  mapTerritories?: readonly PublicHistoricalMapTerritory[];
  mapRoutes?: readonly PublicHistoricalMapRoute[];
}) {
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(MapTilePreset.ANTIQUE_TERRAIN);
  const [showRoute, setShowRoute] = useState(mapRoutes.length > 0 || mapPins.length >= 2);
  const [activePinId, setActivePinId] = useState<string>(mapPins[0]?.slug ?? '');

  const territoryOverlays = useHydratedTerritories(mapTerritories);
  const canvasRouteEdges = useMemo(() => buildCanvasRouteEdges(mapRoutes), [mapRoutes]);

  const center = useMemo(() => {
    if (mapPins.length > 0) {
      const lat = mapPins.reduce((s, p) => s + p.latitude, 0) / mapPins.length;
      const lng = mapPins.reduce((s, p) => s + p.longitude, 0) / mapPins.length;
      return {
        lat: Number(lat.toFixed(4)),
        lng: Number(lng.toFixed(4)),
        zoom: mapPins.length === 1 ? 9 : 6,
      };
    }
    const firstWithCenter = mapTerritories.find(
      (t) => typeof t.labelLat === 'number' && typeof t.labelLng === 'number',
    );
    if (firstWithCenter) {
      return {
        lat: firstWithCenter.labelLat as number,
        lng: firstWithCenter.labelLng as number,
        zoom: 6,
      };
    }
    return { lat: 16.05, lng: 106.8, zoom: 6 };
  }, [mapPins, mapTerritories]);

  const activePin = useMemo(
    () => mapPins.find((p) => p.slug === activePinId) ?? mapPins[0] ?? null,
    [mapPins, activePinId],
  );

  const canvasPins: MapPinItem[] = useMemo(
    () =>
      mapPins.map((pin) => ({
        id: pin.slug,
        label: pin.title,
        yearText: getPinTimeLabel(pin) ?? undefined,
        kind: mapKindToCanvas(pin.pinKind),
        emoji: pin.metadata?.emoji?.trim() || null,
        lat: pin.latitude,
        lng: pin.longitude,
        description: pin.summary ?? undefined,
      })),
    [mapPins],
  );

  const focusBounds = useMemo(() => {
    const boxes: GeoJsonBounds[] = [];
    const pinBounds = computePointsBounds(
      mapPins.map((p) => ({ lat: p.latitude, lng: p.longitude })),
    );
    if (pinBounds) boxes.push(pinBounds);
    for (const overlay of territoryOverlays) {
      const tBounds = computeGeoJsonBounds(overlay.geoJson);
      if (tBounds) boxes.push(tBounds);
    }
    return mergeBounds(boxes);
  }, [mapPins, territoryOverlays]);

  if (mapPins.length === 0 && mapTerritories.length === 0 && mapRoutes.length === 0) {
    return null;
  }

  const countsSummary = formatMapCountsSummary(
    mapPins.length,
    mapTerritories.length,
    canvasRouteEdges.length,
  );
  const canToggleRoute = mapPins.length >= 2 || canvasRouteEdges.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-[#5f6a65]">
          <Compass size={14} className="text-[#8d2f2c]" />
          Không gian địa lý gắn với <strong className="text-[#18231f]">{periodTitle}</strong>
          {countsSummary ? ` (${countsSummary})` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setTilePreset((prev) =>
                prev === MapTilePreset.ANTIQUE_TERRAIN
                  ? MapTilePreset.ANTIQUE_LABELS
                  : MapTilePreset.ANTIQUE_TERRAIN,
              )
            }
            className="cursor-pointer rounded-full border border-[#B8893F]/45 bg-white px-3 py-1 text-xs font-semibold text-[#6B4C1F] hover:bg-[#F3E7CC]"
          >
            Nền: {MAP_TILE_CONFIGS[tilePreset].label}
          </button>
          {canToggleRoute && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#B8893F]/45 bg-white px-3 py-1 text-xs font-semibold text-[#5C4432]">
              <input
                type="checkbox"
                checked={showRoute}
                onChange={(e) => setShowRoute(e.target.checked)}
              />
              <Route size={13} className="text-[#8d2f2c]" /> Nối hành trình
            </label>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#B8893F]/40 bg-[#FFFBF2] p-2 lg:col-span-8">
          <AntiqueLeafletCanvas
            centerLat={center.lat}
            centerLng={center.lng}
            zoom={center.zoom}
            tilePreset={tilePreset}
            pins={canvasPins}
            territories={territoryOverlays}
            routeEdges={showRoute ? canvasRouteEdges : []}
            routeStyle={canvasRouteEdges.length > 0 ? MapRouteStyle.NONE : undefined}
            activePinId={activePin?.slug ?? null}
            showRoute={showRoute}
            focusBounds={focusBounds}
            focusTrigger={territoryOverlays.length}
            flyToMinZoom={7}
            scrollWheelZoom={false}
            heightClass="h-[420px]"
            onSelectPin={(id) => setActivePinId(id)}
          />
        </div>

        <aside className="flex flex-col gap-3 lg:col-span-4">
          {activePin && <PeriodActivePinCard activePin={activePin} />}

          {mapPins.length > 0 && (
            <div className="rounded-xl border border-[#B8893F]/35 bg-white p-3">
              <h4 className="m-0 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#7A1F24]">
                Chọn nhanh địa danh ({mapPins.length})
              </h4>
              <div className="max-h-[200px] space-y-1 overflow-y-auto pr-1">
                {mapPins.map((pin, idx) => {
                  const isActive = pin.slug === activePin?.slug;
                  const pinTimeLabel = getPinTimeLabel(pin);
                  return (
                    <button
                      key={pin.slug}
                      type="button"
                      onClick={() => setActivePinId(pin.slug)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        isActive
                          ? 'bg-[#8d2f2c] font-bold text-white'
                          : 'text-[#3D2B1F] hover:bg-[#F3E7CC]'
                      }`}
                    >
                      <span className="truncate">
                        {idx + 1}. {pin.metadata?.emoji ? `${pin.metadata.emoji} ` : ''}
                        {pin.title}
                      </span>
                      {pinTimeLabel && (
                        <span
                          className={`shrink-0 text-[10.5px] ${
                            isActive ? 'text-[#FFE7B3]' : 'text-[#8A6D4F]'
                          }`}
                        >
                          {pinTimeLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mapTerritories.length > 0 && (
            <div className="rounded-xl border border-[#B8893F]/35 bg-white p-3">
              <h4 className="m-0 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#7A1F24]">
                Ranh giới lãnh thổ ({mapTerritories.length})
              </h4>
              <ul className="m-0 list-none space-y-1.5 p-0 text-xs text-[#3D2B1F]">
                {mapTerritories.map((territory) => (
                  <li key={territory.id} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1 inline-block size-2.5 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: territory.fillColor,
                        borderColor: territory.strokeColor,
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{territory.name}</span>
                      {territory.subtitle && (
                        <span className="block text-[11px] text-[#6E5846]">
                          {territory.subtitle}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
