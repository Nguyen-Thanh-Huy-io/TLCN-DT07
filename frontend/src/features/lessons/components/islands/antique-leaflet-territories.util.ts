import L from 'leaflet';
import type { MapPinItem } from '../../types/block-builder.types';
import {
  VIETNAM_SOVEREIGNTY_LABELS,
  isValidGeoCoord,
} from '../../utils/antique-map.strategy';
import {
  TERRITORIES_PANE_NAME,
  escapeMarkerText,
  type SelectableProvinceOverlay,
  type TerritoryOverlayItem,
} from './antique-leaflet-pins.util';

const DEFAULT_TERRITORY_FILL_OPACITY = 0.22;
const MAX_TERRITORY_FILL_OPACITY = 0.24;
const TERRITORY_STROKE_WEIGHT = 1.5;
const TERRITORY_LABEL_MIN_BOX_W = 68;
const TERRITORY_LABEL_MIN_BOX_H = 34;
const TERRITORY_LABEL_FONT_MIN_PX = 10;
const TERRITORY_LABEL_FONT_MAX_PX = 16;
const TERRITORY_LABEL_MAX_WIDTH_MIN_PX = 88;
const TERRITORY_LABEL_MAX_WIDTH_MAX_PX = 190;
const TERRITORY_LABEL_NUDGE_CLEARANCE_PX = 52;
const TERRITORY_LABEL_HARD_COLLISION_PX = 36;
const TERRITORY_LABEL_PEER_CLEARANCE_PX = 108;
const TERRITORY_LABEL_OVERVIEW_MAX_ZOOM = 5;
const TERRITORY_LABEL_OVERVIEW_MIN_BOX_W = 150;
const TERRITORY_LABEL_OVERVIEW_MAX_CHARS = 22;
const TERRITORY_LABEL_BOX_PAD_PX = 16;
const TERRITORY_LABEL_NUDGE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, -38],
  [0, 38],
  [-48, 0],
  [48, 0],
];

function computeTerritoryBounds(t: TerritoryOverlayItem): L.LatLngBounds | null {
  if (t.geoJson && typeof t.geoJson === 'object') {
    const bounds = L.geoJSON(t.geoJson as Parameters<typeof L.geoJSON>[0]).getBounds();
    if (bounds.isValid()) return bounds;
  }
  if (t.polygon && t.polygon.length >= 3) {
    const latLngs: L.LatLngExpression[] = t.polygon.map(([lat, lng]) => [lat, lng]);
    const bounds = L.polygon(latLngs).getBounds();
    if (bounds.isValid()) return bounds;
  }
  return null;
}

function computeAutoFitLabelMetrics(
  name: string,
  boxWidthPx: number,
  boxHeightPx: number,
): { fontSizePx: number; maxWidthPx: number } {
  const usableWidth = boxWidthPx * 0.62;
  const estimatedCharsPerLine = Math.min(name.length, Math.max(8, Math.ceil(name.length / 2)));
  const byWidth = usableWidth / Math.max(5, estimatedCharsPerLine * 0.65);
  const byHeight = boxHeightPx * 0.14;
  const fontSizePx = Math.round(
    Math.min(
      TERRITORY_LABEL_FONT_MAX_PX,
      Math.max(TERRITORY_LABEL_FONT_MIN_PX, Math.min(byWidth, byHeight)),
    ),
  );
  const maxWidthPx = Math.round(
    Math.min(
      TERRITORY_LABEL_MAX_WIDTH_MAX_PX,
      Math.max(TERRITORY_LABEL_MAX_WIDTH_MIN_PX, boxWidthPx * 0.8),
    ),
  );
  return { fontSizePx, maxWidthPx };
}

function minDistanceToPins(pt: L.Point, pinPoints: readonly L.Point[]): number {
  if (pinPoints.length === 0) return Infinity;
  let minDist = Infinity;
  for (const pinPt of pinPoints) {
    const d = pt.distanceTo(pinPt);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function resolveLabelLatLngAvoidingPins(
  map: L.Map,
  baseLatLng: [number, number],
  boxNw: L.Point,
  boxSe: L.Point,
  pinPoints: readonly L.Point[],
): [number, number] | null {
  const basePt = map.latLngToContainerPoint(baseLatLng);
  let bestPt = basePt;
  let bestDist = minDistanceToPins(basePt, pinPoints);
  if (bestDist >= TERRITORY_LABEL_NUDGE_CLEARANCE_PX) {
    return baseLatLng;
  }

  const minX = Math.min(boxNw.x, boxSe.x) + TERRITORY_LABEL_BOX_PAD_PX;
  const maxX = Math.max(boxNw.x, boxSe.x) - TERRITORY_LABEL_BOX_PAD_PX;
  const minY = Math.min(boxNw.y, boxSe.y) + TERRITORY_LABEL_BOX_PAD_PX;
  const maxY = Math.max(boxNw.y, boxSe.y) - TERRITORY_LABEL_BOX_PAD_PX;

  for (const [dx, dy] of TERRITORY_LABEL_NUDGE_OFFSETS) {
    const cx = minX <= maxX ? Math.min(maxX, Math.max(minX, basePt.x + dx)) : basePt.x;
    const cy = minY <= maxY ? Math.min(maxY, Math.max(minY, basePt.y + dy)) : basePt.y;
    const candidate = L.point(cx, cy);
    const dist = minDistanceToPins(candidate, pinPoints);
    if (dist > bestDist) {
      bestDist = dist;
      bestPt = candidate;
    }
  }

  if (bestDist < TERRITORY_LABEL_HARD_COLLISION_PX) {
    return null;
  }
  const ll = map.containerPointToLatLng(bestPt);
  return [ll.lat, ll.lng];
}

function shouldSkipOverviewTerritoryLabel(
  name: string,
  boxWidthPx: number,
  hideOverlapping: boolean,
  territoryCount: number,
  zoom: number,
): boolean {
  if (!hideOverlapping || territoryCount <= 1 || zoom > TERRITORY_LABEL_OVERVIEW_MAX_ZOOM) {
    return false;
  }
  return (
    boxWidthPx < TERRITORY_LABEL_OVERVIEW_MIN_BOX_W ||
    name.length > TERRITORY_LABEL_OVERVIEW_MAX_CHARS
  );
}

export function renderTerritoryLabels(
  map: L.Map,
  labelGroup: L.LayerGroup,
  territories: readonly TerritoryOverlayItem[],
  pins: readonly MapPinItem[],
  hideOverlappingTerritoryLabels = false,
): void {
  labelGroup.clearLayers();
  if (territories.length === 0) return;

  const pinPoints = pins
    .filter((p) => isValidGeoCoord(p.lat, p.lng))
    .map((p) => map.latLngToContainerPoint([p.lat as number, p.lng as number]));
  const sovereigntyPoints = VIETNAM_SOVEREIGNTY_LABELS.map((s) =>
    map.latLngToContainerPoint([s.lat, s.lng]),
  );
  const obstaclePoints = [...pinPoints, ...sovereigntyPoints];
  const placedTerritoryPoints: L.Point[] = [];
  const currentZoom = map.getZoom();

  for (const t of territories) {
    const bounds = computeTerritoryBounds(t);
    if (!bounds) continue;
    const nw = map.latLngToContainerPoint(bounds.getNorthWest());
    const se = map.latLngToContainerPoint(bounds.getSouthEast());
    const boxWidthPx = Math.abs(se.x - nw.x);
    const boxHeightPx = Math.abs(se.y - nw.y);
    if (boxWidthPx < TERRITORY_LABEL_MIN_BOX_W || boxHeightPx < TERRITORY_LABEL_MIN_BOX_H) {
      continue;
    }
    if (
      shouldSkipOverviewTerritoryLabel(
        t.name,
        boxWidthPx,
        hideOverlappingTerritoryLabels,
        territories.length,
        currentZoom,
      )
    ) {
      continue;
    }

    const baseCoords: [number, number] = isValidGeoCoord(t.labelLat, t.labelLng)
      ? [t.labelLat as number, t.labelLng as number]
      : [bounds.getCenter().lat, bounds.getCenter().lng];
    const resolvedCoords = resolveLabelLatLngAvoidingPins(map, baseCoords, nw, se, obstaclePoints);
    if (!resolvedCoords) continue;

    const resolvedPt = map.latLngToContainerPoint(resolvedCoords);
    if (
      placedTerritoryPoints.some(
        (other) => resolvedPt.distanceTo(other) < TERRITORY_LABEL_PEER_CLEARANCE_PX,
      )
    ) {
      continue;
    }
    placedTerritoryPoints.push(resolvedPt);

    const { fontSizePx, maxWidthPx } = computeAutoFitLabelMetrics(t.name, boxWidthPx, boxHeightPx);
    const safeName = escapeMarkerText(t.name);
    L.marker(resolvedCoords, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'hisgo-territory-label',
        html: `<span class="hisgo-territory-text" style="font-size:${fontSizePx}px;max-width:${maxWidthPx}px;">${safeName}</span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    }).addTo(labelGroup);
  }
}

export function applyCompareClip(
  map: L.Map,
  leftPane: HTMLElement,
  rightPane: HTMLElement,
  splitPercent: number,
): void {
  const size = map.getSize();
  const nw = map.containerPointToLayerPoint([0, 0]);
  const se = map.containerPointToLayerPoint(size);
  const clamped = Math.min(100, Math.max(0, splitPercent));
  const clipX = nw.x + (size.x * clamped) / 100;
  leftPane.style.clip = `rect(${nw.y}px, ${clipX}px, ${se.y}px, ${nw.x}px)`;
  rightPane.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
}

export function addTerritoryToGroup(
  group: L.LayerGroup,
  t: TerritoryOverlayItem,
  paneName: string = TERRITORIES_PANE_NAME,
): void {
  const rawFillOpacity = t.fillOpacity ?? DEFAULT_TERRITORY_FILL_OPACITY;
  const styleOptions: L.PathOptions = {
    pane: paneName,
    color: t.strokeColor,
    weight: TERRITORY_STROKE_WEIGHT,
    opacity: 0.9,
    fillColor: t.fillColor,
    fillOpacity: Math.min(rawFillOpacity, MAX_TERRITORY_FILL_OPACITY),
    dashArray: t.dashed ? '6 5' : undefined,
  };
  const safeName = escapeMarkerText(t.name);
  const safeSubtitle = t.subtitle ? escapeMarkerText(t.subtitle) : '';
  const tooltipText = safeSubtitle ? `${safeName} (${safeSubtitle})` : safeName;

  if (t.geoJson && typeof t.geoJson === 'object') {
    const geoLayer = L.geoJSON(t.geoJson as Parameters<typeof L.geoJSON>[0], {
      pane: paneName,
      style: () => styleOptions,
    });
    geoLayer.bindTooltip(tooltipText, { sticky: true });
    geoLayer.addTo(group);
  } else if (t.polygon && t.polygon.length >= 3) {
    const latlngs: L.LatLngExpression[] = t.polygon.map(([lat, lng]) => [lat, lng]);
    L.polygon(latlngs, styleOptions).bindTooltip(tooltipText, { sticky: true }).addTo(group);
  }
}

export function renderSelectableProvinces(
  group: L.LayerGroup,
  selectableProvinces: readonly SelectableProvinceOverlay[],
  selectedProvinceIds: ReadonlySet<string> | undefined,
  onToggleProvince: (provinceId: string) => void,
): void {
  group.clearLayers();
  if (selectableProvinces.length === 0) return;

  for (const prov of selectableProvinces) {
    if (!prov.feature || typeof prov.feature !== 'object') continue;
    const isSelected = Boolean(selectedProvinceIds?.has(prov.id));
    const baseStyle: L.PathOptions = {
      pane: TERRITORIES_PANE_NAME,
      color: isSelected ? '#7A1F24' : '#94A3B8',
      weight: isSelected ? 1.8 : 0.9,
      opacity: isSelected ? 0.95 : 0.65,
      fillColor: isSelected ? '#E89B73' : '#CBD5E1',
      fillOpacity: isSelected ? 0.55 : 0.08,
    };
    const layer = L.geoJSON(prov.feature as Parameters<typeof L.geoJSON>[0], {
      pane: TERRITORIES_PANE_NAME,
      style: () => baseStyle,
    });
    layer.bindTooltip(escapeMarkerText(prov.name), { sticky: true });
    layer.on('mouseover', () => {
      layer.setStyle({
        fillOpacity: isSelected ? 0.68 : 0.25,
        weight: isSelected ? 2.2 : 1.5,
      });
    });
    layer.on('mouseout', () => {
      layer.setStyle(baseStyle);
    });
    layer.on('click', (e: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e);
      onToggleProvince(prov.id);
    });
    layer.addTo(group);
  }
}
