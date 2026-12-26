import L from 'leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { MapTilePreset } from '../types/block-builder.types';
import { MAP_TILE_CONFIGS } from './antique-map.strategy';

const MAPLIBRE_WORKER_URL = '/maplibre-gl-worker.mjs';
const VECTOR_LAND_COLOR = '#F5F1E6';
const VECTOR_WATER_COLOR = '#A7D8EE';
const VECTOR_BOUNDARY_COLOR = '#B8B0A2';
const LAYER_TYPE_SYMBOL = 'symbol';
const LAYER_TYPE_BACKGROUND = 'background';
const LAYER_TYPE_FILL = 'fill';
const LAYER_TYPE_LINE = 'line';
const LAYER_ID_WATER = 'water';
const LAYER_ID_BOUNDARY = 'boundary';
const PAINT_BACKGROUND_COLOR = 'background-color';
const PAINT_FILL_COLOR = 'fill-color';
const PAINT_LINE_COLOR = 'line-color';
const RASTER_MAX_ZOOM = 18;

interface VectorStyleLayerLike {
  readonly id: string;
  readonly type: string;
  readonly paint?: Readonly<Record<string, unknown>>;
}

interface MaplibreMapLike {
  getStyle(): { layers?: readonly VectorStyleLayerLike[] } | undefined;
  getLayer(id: string): unknown;
  removeLayer(id: string): void;
  setPaintProperty(layerId: string, name: string, value: string): void;
  on(event: string, listener: () => void): void;
}

function isWebGLSupported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl2') || canvas.getContext('webgl'),
    );
  } catch {
    return false;
  }
}

function setPaintColorIfDifferent(
  glMap: MaplibreMapLike,
  layer: VectorStyleLayerLike,
  property: string,
  color: string,
): void {
  if (layer.paint?.[property] === color) return;
  try {
    glMap.setPaintProperty(layer.id, property, color);
  } catch {
    // Bỏ qua nếu style layer không hỗ trợ thuộc tính sơn tương ứng.
  }
}

function removeSymbolLayerSafely(
  glMap: MaplibreMapLike,
  layerId: string,
): void {
  if (!glMap.getLayer(layerId)) return;
  try {
    glMap.removeLayer(layerId);
  } catch {
    // Bỏ qua nếu layer đã bị gỡ trong lượt cập nhật trước.
  }
}

function styleSingleVectorLayer(
  glMap: MaplibreMapLike,
  layer: VectorStyleLayerLike,
): void {
  if (layer.type === LAYER_TYPE_SYMBOL) {
    removeSymbolLayerSafely(glMap, layer.id);
    return;
  }
  if (layer.type === LAYER_TYPE_BACKGROUND) {
    setPaintColorIfDifferent(glMap, layer, PAINT_BACKGROUND_COLOR, VECTOR_LAND_COLOR);
    return;
  }
  if (layer.type === LAYER_TYPE_FILL && layer.id.includes(LAYER_ID_WATER)) {
    setPaintColorIfDifferent(glMap, layer, PAINT_FILL_COLOR, VECTOR_WATER_COLOR);
    return;
  }
  if (layer.type === LAYER_TYPE_LINE && layer.id.includes(LAYER_ID_BOUNDARY)) {
    setPaintColorIfDifferent(glMap, layer, PAINT_LINE_COLOR, VECTOR_BOUNDARY_COLOR);
  }
}

function applyHistoricalVectorStyle(glMap: MaplibreMapLike): void {
  const layers = glMap.getStyle()?.layers;
  if (!Array.isArray(layers)) return;
  for (const layer of layers) {
    styleSingleVectorLayer(glMap, layer);
  }
}

/**
 * Tạo và gắn lớp nền vào bản đồ Leaflet:
 * - Ưu tiên OpenFreeMap Vector (MapLibre GL) khi preset có `vectorStyleUrl` và trình duyệt hỗ trợ WebGL.
 * - Tự động loại bỏ nhãn địa danh hiện đại và phối màu nền lịch sử (đất kem, biển xanh nhạt, biên giới mảnh).
 * - Tự lùi về `L.tileLayer` raster khi không có WebGL hoặc với preset OSM/Topo.
 */
export function createAndAttachBaseMapLayer(
  preset: MapTilePreset,
  map: L.Map,
): L.Layer {
  const cfg = MAP_TILE_CONFIGS[preset];

  if (cfg.vectorStyleUrl && isWebGLSupported()) {
    setWorkerUrl(MAPLIBRE_WORKER_URL);
    const glLayer = maplibreGL({
      style: cfg.vectorStyleUrl,
      attributionControl: false,
      interactive: false,
    });
    glLayer.getAttribution = () => cfg.attribution;
    glLayer.addTo(map);

    const glMap = glLayer.getMaplibreMap() as unknown as MaplibreMapLike | undefined;
    if (glMap) {
      let applyingStyle = false;
      const syncStyle = () => {
        if (applyingStyle) return;
        applyingStyle = true;
        try {
          applyHistoricalVectorStyle(glMap);
        } finally {
          applyingStyle = false;
        }
      };
      glMap.on('styledata', syncStyle);
      syncStyle();
    }

    return glLayer;
  }

  return L.tileLayer(cfg.url, {
    attribution: cfg.attribution,
    maxZoom: RASTER_MAX_ZOOM,
    maxNativeZoom: cfg.maxZoom,
    noWrap: true,
  }).addTo(map);
}
