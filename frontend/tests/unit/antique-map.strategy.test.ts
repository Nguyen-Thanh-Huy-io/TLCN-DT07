import { describe, expect, it } from 'vitest';
import {
  BlockWidthType,
  MapDisplayMode,
  MapPinKind,
  MapTilePreset,
  type MapBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  HISTORICAL_MAP_PRESETS,
  INTERACTIVE_MAP_PLACEHOLDER_ATTR,
  MAP_TILE_CONFIGS,
  VIETNAM_SOVEREIGNTY_LABELS,
  formatCoordinatesLabel,
  hasInteractiveMapGeometry,
  normalizeMapBlock,
} from '@/features/lessons/utils/antique-map.strategy';
import { LessonBlockRegistry } from '@/features/lessons/plugins/block-plugin.registry';
import { collectInteractiveBlocks } from '@/features/lessons/utils/interactive-media.strategy';

describe('antique-map.strategy & mapBlockPlugin', () => {
  it('tương thích ngược với MapBlock cũ chỉ có locationName và description', () => {
    const legacy: MapBlockData = {
      id: 'map-legacy',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: 'Ải Chi Lăng',
      description: 'Cửa ải hiểm yếu phía bắc.',
    };

    const norm = normalizeMapBlock(legacy);
    expect(norm.mode).toBe(MapDisplayMode.GEO_MAP);
    expect(norm.tilePreset).toBe(MapTilePreset.ANTIQUE_TERRAIN);
    expect(norm.centerLat).toBeNull();
    expect(norm.centerLng).toBeNull();
    expect(norm.pins).toHaveLength(0);
    expect(hasInteractiveMapGeometry(legacy)).toBe(false);
  });

  it('chuẩn hóa đúng MapBlock có ghim tọa độ và suy ra center từ ghim đầu tiên', () => {
    const geoBlock: MapBlockData = {
      id: 'map-geo',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: 'Sông Bạch Đằng',
      description: 'Trận địa cọc ngầm năm 1288.',
      showRoute: true,
      pins: [
        { id: 'p1', label: 'Cao Quỳ', lat: 20.996, lng: 106.706, kind: MapPinKind.HERITAGE },
        { id: 'p2', label: 'Yên Giang', lat: 20.935, lng: 106.803, kind: MapPinKind.BATTLE },
      ],
    };

    const norm = normalizeMapBlock(geoBlock);
    expect(norm.centerLat).toBeCloseTo(20.996, 3);
    expect(norm.centerLng).toBeCloseTo(106.706, 3);
    expect(norm.showRoute).toBe(true);
    expect(hasInteractiveMapGeometry(geoBlock)).toBe(true);
    expect(formatCoordinatesLabel(21.386, 103.016)).toBe('21.39°B – 103.02°Đ');
  });

  it('nhận diện chế độ IMAGE_MAP khi có mapImageUrl', () => {
    const imgBlock: MapBlockData = {
      id: 'map-img',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: 'Lược đồ Điện Biên Phủ',
      description: 'Sơ đồ tiến công.',
      mode: MapDisplayMode.IMAGE_MAP,
      mapImageUrl: 'https://example.com/map.jpg',
    };

    expect(hasInteractiveMapGeometry(imgBlock)).toBe(true);
    expect(hasInteractiveMapGeometry({ ...imgBlock, mapImageUrl: '   ' })).toBe(false);
  });

  it('toHtml xuất đúng placeholder island và escape XSS', () => {
    const block: MapBlockData = {
      id: 'map-xss',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: '<script>alert(1)</script>Điện Biên',
      eraText: '<b>1954</b>',
      coordinatesText: '"><img src=x onerror=alert(2)>',
      description: 'Vị trí chiến lược.',
      pins: [{ id: 'p1', label: '<svg onload=alert(3)>Đồi A1', lat: 21.38, lng: 103.02 }],
    };

    const html = LessonBlockRegistry.blockToHtml(block);
    expect(html).toContain(`${INTERACTIVE_MAP_PLACEHOLDER_ATTR}="map-xss"`);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>1954</b>');
    expect(html).not.toContain('<svg onload');
    expect(html).not.toContain('<img src=x');
  });

  it('đủ cấu hình tile, nhãn chủ quyền Việt Nam và preset lịch sử', () => {
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TERRAIN].url).toContain('World_Shaded_Relief');
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_LABELS].url).toContain('cartocdn');
    expect(VIETNAM_SOVEREIGNTY_LABELS).toHaveLength(2);
    expect(HISTORICAL_MAP_PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it('collectInteractiveBlocks thu thập cả LessonBlockType.MAP', () => {
    const created = LessonBlockRegistry.createDefaultBlock(LessonBlockType.MAP);
    const collected = collectInteractiveBlocks([created]);
    expect(collected).toHaveLength(1);
    expect(collected[0].type).toBe(LessonBlockType.MAP);
  });
});
