import { describe, expect, it } from 'vitest';
import {
  BlockWidthType,
  MapDisplayMode,
  MapPinKind,
  MapRouteStyle,
  MapTilePreset,
  type MapBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  HISTORICAL_MAP_PRESETS,
  INTERACTIVE_MAP_PLACEHOLDER_ATTR,
  MAP_PIN_KIND_META,
  MAP_ROUTE_STYLE_META,
  MAP_TILE_CONFIGS,
  VIETNAM_SOVEREIGNTY_LABELS,
  buildContinuousRouteSegments,
  buildCurvedRoutePoints,
  computeBearingDeg,
  computeRouteAnimationDepths,
  formatCoordinatesLabel,
  getMapPinInnerIconSvg,
  hasInteractiveMapGeometry,
  normalizeMapBlock,
  slicePolylineByProgress,
  splitAntimeridianSegment,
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
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TERRAIN].url).toContain('World_Light_Gray_Base');
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_LABELS].url).toContain('openstreetmap.org');
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TOPO]).toMatchObject({
      id: MapTilePreset.ANTIQUE_TOPO,
      label: 'Địa hình có màu',
      maxZoom: 17,
      filterClass: 'hisgo-leaflet-topo',
    });
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TOPO].url).toContain('World_Topo_Map');
    expect(MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TOPO].attribution).toContain('Esri');
    expect(VIETNAM_SOVEREIGNTY_LABELS).toHaveLength(2);
    expect(HISTORICAL_MAP_PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it('normalizeMapBlock giữ nguyên tilePreset ANTIQUE_TOPO', () => {
    const topoBlock: MapBlockData = {
      id: 'map-topo',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: 'Bắc Bộ',
      description: 'Bản đồ địa hình có màu.',
      tilePreset: MapTilePreset.ANTIQUE_TOPO,
    };

    expect(normalizeMapBlock(topoBlock).tilePreset).toBe(MapTilePreset.ANTIQUE_TOPO);
  });

  it('collectInteractiveBlocks thu thập cả LessonBlockType.MAP và block mặc định để trống', () => {
    const created = LessonBlockRegistry.createDefaultBlock(LessonBlockType.MAP) as MapBlockData;
    expect(created.mode).toBe(MapDisplayMode.GEO_MAP);
    expect(created.locationName).toBe('');
    expect(created.eraText).toBe('');
    expect(created.coordinatesText).toBe('');
    expect(created.description).toBe('');
    expect(created.showRoute).toBe(false);
    expect(created.pins).toEqual([]);
    const norm = normalizeMapBlock(created);
    expect(norm.centerLat).toBeNull();
    expect(norm.centerLng).toBeNull();
    expect(hasInteractiveMapGeometry(created)).toBe(false);

    const collected = collectInteractiveBlocks([created]);
    expect(collected).toHaveLength(1);
    expect(collected[0].type).toBe(LessonBlockType.MAP);
  });

  it('splitAntimeridianSegment tách tuyến Sydney -> Los Angeles qua kinh tuyến ±180°', () => {
    const sydney: [number, number] = [-33.8688, 151.2093];
    const losAngeles: [number, number] = [34.0522, -118.2437];

    const forward = splitAntimeridianSegment(sydney, losAngeles);
    expect(forward).toHaveLength(2);
    expect(forward[0][0]).toEqual(sydney);
    expect(forward[0][1][1]).toBe(180);
    expect(forward[1][0][1]).toBe(-180);
    expect(forward[1][1]).toEqual(losAngeles);
    expect(forward[0][1][0]).toBeCloseTo(forward[1][0][0], 5);

    const reverse = splitAntimeridianSegment(losAngeles, sydney);
    expect(reverse).toHaveLength(2);
    expect(reverse[0][1][1]).toBe(-180);
    expect(reverse[1][0][1]).toBe(180);
    expect(reverse[0][1][0]).toBeCloseTo(forward[0][1][0], 5);

    const hanoi: [number, number] = [21.0285, 105.8542];
    const saigon: [number, number] = [10.7769, 106.7009];
    expect(splitAntimeridianSegment(hanoi, saigon)).toEqual([[hanoi, saigon]]);
  });

  it('buildContinuousRouteSegments nối liên tục tuyến xuyên Thái Bình Dương và tạo bản sao ±360°', () => {
    const hanoi: [number, number] = [21.0285, 105.8542];
    const sydney: [number, number] = [-33.8688, 151.2093];
    const losAngeles: [number, number] = [34.0522, -118.2437];

    expect(buildContinuousRouteSegments([])).toEqual([]);
    expect(buildContinuousRouteSegments([hanoi])).toEqual([]);
    expect(buildContinuousRouteSegments([hanoi, sydney])).toEqual([[hanoi, sydney]]);

    const eastbound = buildContinuousRouteSegments([sydney, losAngeles]);
    expect(eastbound).toHaveLength(2);
    expect(eastbound[0][0]).toEqual(sydney);
    expect(eastbound[0][1][0]).toBeCloseTo(losAngeles[0], 5);
    expect(eastbound[0][1][1]).toBeCloseTo(losAngeles[1] + 360, 5);
    expect(eastbound[1][0][0]).toBeCloseTo(sydney[0], 5);
    expect(eastbound[1][0][1]).toBeCloseTo(sydney[1] - 360, 5);
    expect(eastbound[1][1]).toEqual(losAngeles);
    expect(computeBearingDeg(eastbound[0][0], eastbound[0][1])).toBeCloseTo(
      computeBearingDeg(eastbound[1][0], eastbound[1][1]),
      5,
    );

    const westbound = buildContinuousRouteSegments([losAngeles, sydney]);
    expect(westbound).toHaveLength(2);
    expect(westbound[0][0]).toEqual(losAngeles);
    expect(westbound[0][1][1]).toBeCloseTo(sydney[1] - 360, 5);
    expect(westbound[1][0][1]).toBeCloseTo(losAngeles[1] + 360, 5);
    expect(westbound[1][1]).toEqual(sydney);

    const multiLeg = buildContinuousRouteSegments([hanoi, sydney, losAngeles]);
    expect(multiLeg).toHaveLength(3);
    expect(multiLeg[0]).toEqual([hanoi, sydney]);
  });

  it('computeBearingDeg tính đúng góc xoay hướng Mercator và qua đường đổi ngày', () => {
    expect(computeBearingDeg([0, 0], [10, 0])).toBeCloseTo(0, 1);
    expect(computeBearingDeg([0, 0], [0, 10])).toBeCloseTo(90, 1);
    expect(computeBearingDeg([10, 0], [0, 0])).toBeCloseTo(180, 1);
    expect(computeBearingDeg([0, 10], [0, 0])).toBeCloseTo(270, 1);

    const pacificBearing = computeBearingDeg([-33.8688, 151.2093], [34.0522, -118.2437]);
    expect(pacificBearing).toBeGreaterThan(20);
    expect(pacificBearing).toBeLessThan(80);
  });

  it('MAP_PIN_KIND_META[PROVINCE] và MAP_ROUTE_STYLE_META khớp contract', () => {
    const provinceMeta = MAP_PIN_KIND_META[MapPinKind.PROVINCE];
    expect(provinceMeta).toEqual({
      label: 'Tỉnh / Địa bàn',
      color: '#DB2777',
      bg: '#FCE7F3',
    });
    expect(getMapPinInnerIconSvg(MapPinKind.PROVINCE)).toContain('<circle');
    expect(getMapPinInnerIconSvg(MapPinKind.PROVINCE)).not.toEqual(
      getMapPinInnerIconSvg(MapPinKind.HERITAGE),
    );

    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.NONE].arrowHead).toBe(false);
    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.SEQUENCE]).toMatchObject({
      color: '#7A1F24',
      weight: 2.8,
      dashArray: '8 6',
      arrowHead: true,
    });
    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.ADVANCE]).toMatchObject({
      color: '#B91C2E',
      weight: 3.6,
      arrowHead: true,
    });
    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.ADVANCE].dashArray).toBeUndefined();
    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.TRADE]).toMatchObject({
      color: '#B45309',
      weight: 2.8,
      dashArray: '10 5 2 5',
      arrowHead: true,
      bidirectional: true,
    });
    expect(MAP_ROUTE_STYLE_META[MapRouteStyle.MIGRATION]).toMatchObject({
      color: '#0F766E',
      weight: 3,
      dashArray: '2 8',
      arrowHead: true,
    });
  });

  it('buildCurvedRoutePoints tạo cung Bézier bậc hai mượt, bắt đầu ở a, kết thúc ở b và cong lệch khỏi đoạn thẳng', () => {
    const a: [number, number] = [21.0285, 105.8542];
    const b: [number, number] = [10.7769, 106.7009];

    const defaultCurve = buildCurvedRoutePoints(a, b);
    expect(defaultCurve).toHaveLength(19);
    expect(defaultCurve[0]).toEqual(a);
    expect(defaultCurve[defaultCurve.length - 1]).toEqual(b);

    const straightMidLat = (a[0] + b[0]) / 2;
    const straightMidLng = (a[1] + b[1]) / 2;
    const curvedMid = defaultCurve[9];
    const offsetDist = Math.hypot(curvedMid[0] - straightMidLat, curvedMid[1] - straightMidLng);
    const segmentLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    expect(offsetDist).toBeGreaterThan(0);
    expect(offsetDist).toBeCloseTo(segmentLen * 0.08, 4);

    const reverseCurve = buildCurvedRoutePoints(b, a, 10);
    expect(reverseCurve).toHaveLength(11);
    expect(reverseCurve[0]).toEqual(b);
    expect(reverseCurve[reverseCurve.length - 1]).toEqual(a);
    const reverseMid = reverseCurve[5];
    expect((curvedMid[0] - straightMidLat) * (reverseMid[0] - straightMidLat)).toBeLessThan(0);
    expect((curvedMid[1] - straightMidLng) * (reverseMid[1] - straightMidLng)).toBeLessThan(0);

    const samePointCurve = buildCurvedRoutePoints(a, a, 4);
    expect(samePointCurve).toHaveLength(5);
    expect(samePointCurve.every((pt) => pt[0] === a[0] && pt[1] === a[1])).toBe(true);
  });

  it('slicePolylineByProgress cắt chính xác tại 0, 0.5, 1 và đường nhiều đoạn', () => {
    const line: [number, number][] = [
      [0, 0],
      [0, 10],
      [10, 10],
    ];

    const atStart = slicePolylineByProgress(line, 0);
    expect(atStart.points).toEqual([[0, 0]]);
    expect(atStart.tip).toEqual([0, 0]);
    expect(atStart.angleDeg).toBeCloseTo(90, 1);

    const atHalf = slicePolylineByProgress(line, 0.5);
    expect(atHalf.tip[0]).toBeCloseTo(0, 5);
    expect(atHalf.tip[1]).toBeCloseTo(10, 5);

    const atThreeQuarter = slicePolylineByProgress(line, 0.75);
    expect(atThreeQuarter.points).toHaveLength(3);
    expect(atThreeQuarter.tip[0]).toBeCloseTo(5, 5);
    expect(atThreeQuarter.tip[1]).toBeCloseTo(10, 5);
    expect(atThreeQuarter.angleDeg).toBeCloseTo(0, 1);

    const atEnd = slicePolylineByProgress(line, 1);
    expect(atEnd.points).toEqual(line);
    expect(atEnd.tip).toEqual([10, 10]);

    expect(slicePolylineByProgress(line, -0.5).tip).toEqual([0, 0]);
    expect(slicePolylineByProgress(line, 1.5).tip).toEqual([10, 10]);
  });

  it('computeRouteAnimationDepths phân biệt chuỗi tuyến tính, nhánh song song, cặp độc lập và chu trình', () => {
    const linear = computeRouteAnimationDepths([
      { id: 'e1', fromPinId: 'A', toPinId: 'B' },
      { id: 'e2', fromPinId: 'B', toPinId: 'C' },
      { id: 'e3', fromPinId: 'C', toPinId: 'D' },
    ]);
    expect(linear.get('e1')).toBe(0);
    expect(linear.get('e2')).toBe(1);
    expect(linear.get('e3')).toBe(2);

    const branched = computeRouteAnimationDepths([
      { id: 'b1', fromPinId: 'A', toPinId: 'B' },
      { id: 'b2', fromPinId: 'A', toPinId: 'C' },
      { id: 'b3', fromPinId: 'B', toPinId: 'D' },
    ]);
    expect(branched.get('b1')).toBe(0);
    expect(branched.get('b2')).toBe(0);
    expect(branched.get('b3')).toBe(1);

    const independent = computeRouteAnimationDepths([
      { id: 'i1', fromPinId: 'A', toPinId: 'B' },
      { id: 'i2', fromPinId: 'C', toPinId: 'D' },
    ]);
    expect(independent.get('i1')).toBe(0);
    expect(independent.get('i2')).toBe(0);

    const cyclic = computeRouteAnimationDepths([
      { id: 'c1', fromPinId: 'A', toPinId: 'B' },
      { id: 'c2', fromPinId: 'B', toPinId: 'A' },
    ]);
    expect(Number.isFinite(cyclic.get('c1'))).toBe(true);
    expect(Number.isFinite(cyclic.get('c2'))).toBe(true);
  });

  it('normalizeMapBlock giữ nguyên routeEdges, territories và fallback label từ field cũ title', () => {
    const richBlock = {
      id: 'map-rich',
      type: LessonBlockType.MAP,
      width: BlockWidthType.FULL,
      locationName: 'Trận Bạch Đằng',
      description: 'Thế trận thủy chiến năm 938.',
      pins: [
        { id: 'p1', lat: 20.928, lng: 106.712, title: 'Thành Vành Kiệu' },
        { id: 'p2', lat: 20.905, lng: 106.774, label: 'Bãi cọc ngầm' },
      ],
      routeEdges: [
        {
          id: 'e1',
          fromPinId: 'p1',
          toPinId: 'p2',
          style: MapRouteStyle.ADVANCE,
          curved: true,
          animated: true,
          label: 'Mũi nhử địch',
        },
      ],
      territories: [
        {
          id: 't1',
          name: 'Bờ bắc Bạch Đằng',
          strokeColor: '#2B1B17',
          fillColor: '#E89B73',
          boundaryIds: ['31'],
        },
      ],
    } as unknown as MapBlockData;

    const norm = normalizeMapBlock(richBlock);
    expect(norm.pins[0].label).toBe('Thành Vành Kiệu');
    expect(norm.pins[1].label).toBe('Bãi cọc ngầm');
    expect(norm.routeEdges).toHaveLength(1);
    expect(norm.routeEdges[0].id).toBe('e1');
    expect(norm.territories).toHaveLength(1);
    expect(norm.territories[0].boundaryIds).toEqual(['31']);
  });
});
