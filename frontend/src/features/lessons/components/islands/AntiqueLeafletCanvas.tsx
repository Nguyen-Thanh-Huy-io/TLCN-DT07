'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPinKind,
  MapTilePreset,
  type MapPinItem,
} from '../../types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  MAP_TILE_CONFIGS,
  VIETNAM_SOVEREIGNTY_LABELS,
  isValidGeoCoord,
} from '../../utils/antique-map.strategy';

export interface AntiqueLeafletCanvasProps {
  centerLat: number;
  centerLng: number;
  zoom: number;
  tilePreset: MapTilePreset;
  pins: readonly MapPinItem[];
  activePinId: string | null;
  showRoute: boolean;
  editable?: boolean;
  heightClass?: string;
  onSelectPin?: (pinId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  onViewportChange?: (lat: number, lng: number, zoom: number) => void;
}

function escapeMarkerText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function AntiqueLeafletCanvas({
  centerLat,
  centerLng,
  zoom,
  tilePreset,
  pins,
  activePinId,
  showRoute,
  editable = false,
  heightClass = 'h-[340px] sm:h-[380px]',
  onSelectPin,
  onMapClick,
  onViewportChange,
}: AntiqueLeafletCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const callbacksRef = useRef({ onSelectPin, onMapClick, onViewportChange });
  const prevPresetRef = useRef<MapTilePreset>(tilePreset);
  const prevViewKeyRef = useRef<string>(`${centerLat.toFixed(4)},${centerLng.toFixed(4)},${zoom}`);

  useEffect(() => {
    callbacksRef.current = { onSelectPin, onMapClick, onViewportChange };
  }, [onSelectPin, onMapClick, onViewportChange]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;

    const map = L.map(hostRef.current, {
      center: [centerLat, centerLng],
      zoom,
      minZoom: 2,
      maxZoom: 18,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    const cfg = MAP_TILE_CONFIGS[tilePreset];
    const tileLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    const overlayGroup = L.layerGroup().addTo(map);

    // Fixed Vietnamese sovereignty labels for East Sea
    for (const s of VIETNAM_SOVEREIGNTY_LABELS) {
      L.marker([s.lat, s.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: 'hisgo-sovereignty-label',
          html: `<span class="hisgo-sovereignty-text">${escapeMarkerText(s.text)}</span>`,
          iconSize: [160, 20],
          iconAnchor: [80, 10],
        }),
      }).addTo(map);
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      callbacksRef.current.onMapClick?.(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5)),
      );
    });

    map.on('moveend zoomend', () => {
      const c = map.getCenter();
      callbacksRef.current.onViewportChange?.(
        Number(c.lat.toFixed(5)),
        Number(c.lng.toFixed(5)),
        map.getZoom(),
      );
    });

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    overlayLayerRef.current = overlayGroup;
    prevPresetRef.current = tilePreset;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile preset smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevPresetRef.current === tilePreset) return;
    const cfg = MAP_TILE_CONFIGS[tilePreset];
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    prevPresetRef.current = tilePreset;
  }, [tilePreset]);

  // Sync external center/zoom reset or preset jump
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextKey = `${centerLat.toFixed(4)},${centerLng.toFixed(4)},${zoom}`;
    if (nextKey === prevViewKeyRef.current) return;
    const currentCenter = map.getCenter();
    const dist = Math.hypot(currentCenter.lat - centerLat, currentCenter.lng - centerLng);
    if (dist > 0.002 || map.getZoom() !== zoom) {
      map.setView([centerLat, centerLng], zoom, { animate: true });
    }
    prevViewKeyRef.current = nextKey;
  }, [centerLat, centerLng, zoom]);

  // Render pins & optional route polyline
  useEffect(() => {
    const group = overlayLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const geoPins = pins.filter((p) => isValidGeoCoord(p.lat, p.lng));

    if (showRoute && geoPins.length >= 2) {
      const latlngs: L.LatLngExpression[] = geoPins.map((p) => [p.lat as number, p.lng as number]);
      L.polyline(latlngs, {
        color: '#7A1F24',
        weight: 3,
        opacity: 0.85,
        dashArray: '8 6',
      }).addTo(group);
    }

    geoPins.forEach((pin, idx) => {
      const kind = pin.kind && MAP_PIN_KIND_META[pin.kind] ? pin.kind : MapPinKind.LANDMARK;
      const meta = MAP_PIN_KIND_META[kind];
      const isActive = pin.id === activePinId;
      const marker = L.marker([pin.lat as number, pin.lng as number], {
        icon: L.divIcon({
          className: 'hisgo-map-pin-marker',
          html: `<div class="hisgo-map-pin-dot ${isActive ? 'hisgo-map-pin-dot--active' : ''}" style="background:${meta.color}">${idx + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        title: pin.label,
      });

      marker.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onSelectPin?.(pin.id);
      });

      const safeTitle = escapeMarkerText(pin.label || `Điểm ${idx + 1}`);
      const safeYear = pin.yearText ? ` · ${escapeMarkerText(pin.yearText)}` : '';
      marker.bindTooltip(`${idx + 1}. ${safeTitle}${safeYear}`, {
        direction: 'top',
        offset: [0, -14],
      });

      marker.addTo(group);
    });
  }, [pins, activePinId, showRoute]);

  // Smooth flyTo when user picks a pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activePinId || editable) return;
    const target = pins.find((p) => p.id === activePinId && isValidGeoCoord(p.lat, p.lng));
    if (!target) return;
    map.flyTo([target.lat as number, target.lng as number], Math.max(map.getZoom(), 11), {
      duration: 0.6,
    });
  }, [activePinId, pins, editable]);

  const tileCfg = MAP_TILE_CONFIGS[tilePreset];

  return (
    <div
      ref={hostRef}
      className={`w-full overflow-hidden rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2] ${tileCfg.filterClass} ${heightClass} ${editable ? 'cursor-crosshair' : ''}`}
      data-testid="antique-leaflet-canvas"
    />
  );
}
