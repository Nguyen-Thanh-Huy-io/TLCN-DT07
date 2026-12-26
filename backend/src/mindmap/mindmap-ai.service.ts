import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { extractRagCandidateArticleSlugs } from '../ai-assistant/ai-assistant.rag';
import {
  type AiProvenanceSummary,
  AiSourceKind,
  type ResolvedSourceArticle,
  type ResolvedSourceLesson,
  type ResolvedSourceNote,
} from '../ai-sources/ai-source.constant';
import { AiSourceResolverService } from '../ai-sources/ai-source-resolver.service';
import {
  extractHeadingsFromBlocks,
  extractPlainTextFromBlocks,
} from '../ai-sources/ai-source-text.util';
import appConfig from '../common/config/app.config';
import {
  GoogleAiService,
  RagGroundingChunk,
} from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import {
  extractCanvasWebSources,
  type SpatialWebSource,
} from './concept-canvas.service';
import { GenerateMindmapDto, MindmapDetailLevel } from './dto/mindmap.dto';
import {
  MINDMAP_LIMITS,
  MINDMAP_MESSAGES,
  MINDMAP_STRICT_SOURCE_DIRECTIVE,
  MindmapAiEngine,
  MindmapApplyMode,
  MindmapBranchColor,
  MindmapBranchSide,
  MindmapMapTheme,
  MindmapStructure,
  MindmapTemplateType,
} from './mindmap.constant';
import {
  MindmapArticleRef,
  MindmapEdgeData,
  MindmapGraphData,
  MindmapNodeData,
} from './mindmap-template.strategy';

export interface GeneratedMindmapPreview {
  title: string;
  periodLabel?: string;
  template: MindmapTemplateType;
  structure?: MindmapStructure;
  graph: MindmapGraphData;
  engine: MindmapAiEngine;
  noteCount: number;
  articleCount: number;
  lessonCount: number;
  usedGoogleSearch: boolean;
  webSources: SpatialWebSource[];
  webSearchQueries: string[];
  pipelineSteps: string[];
  provenance: AiProvenanceSummary;
}

type SourceNoteItem = Omit<ResolvedSourceNote, 'kind'> & { kind?: string };
type SourceArticleItem = ResolvedSourceArticle;
type SourceLessonItem = ResolvedSourceLesson;

interface RawGeminiNode {
  id?: unknown;
  x?: unknown;
  y?: unknown;
  title?: unknown;
  badge?: unknown;
  dateLabel?: unknown;
  note?: unknown;
  side?: unknown;
  color?: unknown;
  imageUrl?: unknown;
  externalUrl?: unknown;
}

interface RawGeminiEdge {
  id?: unknown;
  fromId?: unknown;
  toId?: unknown;
  label?: unknown;
}

interface ExistingCanvasContext {
  isBlankDefault: boolean;
  nodes: MindmapNodeData[];
  edges: MindmapEdgeData[];
  rootId: string;
  focusNodeId: string;
  focusNodeTitle: string;
}

const DEFAULT_PLACEHOLDER_TITLES = new Set([
  'chủ đề mới',
  'chủ đề chính',
  'chủ đề trung tâm',
  'ý tưởng mới',
  'ghi chú nhanh',
]);

const BRANCH_COLORS: readonly MindmapBranchColor[] = [
  MindmapBranchColor.GOLD,
  MindmapBranchColor.TEAL,
  MindmapBranchColor.INDIGO,
  MindmapBranchColor.STONE,
];

const STRUCTURE_DETECTION_RULES: ReadonlyArray<{
  structure: MindmapStructure;
  keywords: readonly string[];
}> = [
  {
    structure: MindmapStructure.BUBBLE_MAP,
    keywords: ['bong bóng', 'bubble', 'đặc điểm nổi bật', 'đặc trưng'],
  },
  {
    structure: MindmapStructure.TREE_CHART,
    keywords: ['sơ đồ cây', 'tree chart', 'phân loại'],
  },
  {
    structure: MindmapStructure.FISHBONE,
    keywords: [
      'nguyên nhân',
      'hậu quả',
      'thất bại',
      'thành công',
      'thắng lợi',
      'tại sao',
      'bài học',
      'xương cá',
    ],
  },
  {
    structure: MindmapStructure.ORG_CHART,
    keywords: [
      'bộ máy',
      'tổ chức',
      'chính quyền',
      'triều đình',
      'cơ cấu',
      'lục bộ',
      'phân cấp',
    ],
  },
  {
    structure: MindmapStructure.TIMELINE,
    keywords: [
      'giai đoạn',
      'tiến trình',
      'thời gian',
      'niên đại',
      'các mốc',
      'năm 1',
      'thế kỷ',
      'dòng thời gian',
    ],
  },
  {
    structure: MindmapStructure.LOGIC_CHART,
    keywords: ['diễn biến', 'đợt 1', 'chiến dịch', 'bước'],
  },
];

export function detectHeuristicStructure(prompt?: string): MindmapStructure {
  if (!prompt) return MindmapStructure.MIND_MAP;
  const p = prompt.toLowerCase();
  const matched = STRUCTURE_DETECTION_RULES.find((rule) =>
    rule.keywords.some((kw) => p.includes(kw)),
  );
  return matched ? matched.structure : MindmapStructure.MIND_MAP;
}

const STRUCTURE_PROMPT_INSTRUCTIONS: Partial<Record<MindmapStructure, string>> =
  {
    [MindmapStructure.TIMELINE]: `CẤU TRÚC BẮT BUỘC [TIMELINE - DÒNG THỜI GIAN]:
- Node trung tâm (id: "n-root", color: "CRIMSON"): Chủ đề tổng thể hoặc tên cuộc kháng chiến/triều đại/giai đoạn.
- CÁC NHÁNH CON TRỰC TIẾP TỪ n-root: Bắt buộc là các mốc thời gian hoặc giai đoạn lịch sử được SẮP XẾP THEO THỨ TỰ TĂNG DẦN (VD: 1954-1960, 1961-1965, 1965-1968, 1969-1973, 1973-1975).
- Mỗi mốc thời gian BẮT BUỘC phải có "dateLabel" chuẩn xác (năm hoặc ngày/tháng/năm).
- "title" của mỗi nhánh con là tên sự kiện then chốt của mốc đó, "note" tóm tắt diễn biến và kết quả.`,
    [MindmapStructure.TREE_CHART]: `CẤU TRÚC BẮT BUỘC [TREE_CHART - SƠ ĐỒ CÂY PHÂN LOẠI]:
- Node trung tâm (id: "n-root", color: "CRIMSON") đặt ở đỉnh trên cùng.
- CÁC NHÁNH CHÍNH xếp dọc theo trục nhánh cây phân loại rõ ràng từng mảng nội dung (Chính trị, Quân sự, Kinh tế, Văn hoá hoặc các nhóm phân loại chính).
- Mỗi nhánh chính có 2-3 nhánh con thụt lề chi tiết kèm mốc năm và ghi chú ngắn gọn.`,
    [MindmapStructure.FISHBONE]: `CẤU TRÚC BẮT BUỘC [FISHBONE - SƠ ĐỒ XƯƠNG CÁ (NGUYÊN NHÂN - KẾT QUẢ)]:
- Node trung tâm (id: "n-root", color: "CRIMSON"): Đại diện cho ĐẦU CÁ (Kết quả/Sự kiện lớn cần phân tích nguyên nhân, VD: "Thắng lợi Khởi nghĩa Lam Sơn").
- CÁC NHÁNH CHÍNH (Xương lớn): Phân loại các nhóm nguyên nhân cốt lõi (VD: Đường lối quân sự, Nghệ thuật tác chiến, Lòng dân hậu phương, Tinh thần chỉ huy).
- Các nhánh con (Xương nhỏ): Đi sâu vào các minh chứng, sự kiện cụ thể của nhóm nguyên nhân đó.`,
    [MindmapStructure.BUBBLE_MAP]: `CẤU TRÚC BẮT BUỘC [BUBBLE_MAP - SƠ ĐỒ TƯ DUY BONG BÓNG]:
- Node trung tâm (id: "n-root", color: "CRIMSON"): Hình tròn lớn ở trung tâm thể hiện chủ đề chính / nhân vật / triều đại.
- CÁC BONG BÓNG XUNG QUANH (4-6 nhánh trực tiếp từ n-root): Các đặc điểm nổi bật, khía cạnh, tính chất cốt lõi bao quanh chủ đề chính.
- Tiêu đề mỗi bong bóng nên súc tích (3-7 từ) để hiển thị đẹp trong hình tròn, chi tiết ghi trong "note".`,
    [MindmapStructure.ORG_CHART]: `CẤU TRÚC BẮT BUỘC [ORG_CHART - SƠ ĐỒ TỔ CHỨC / PHÂN CẤP]:
- Node trung tâm (id: "n-root", color: "CRIMSON"): Cơ quan lãnh đạo tối cao hoặc người đứng đầu (VD: Hoàng đế / Trung ương).
- CÁC NHÁNH CHÍNH: Các cấp cơ quan thừa hành, giám sát trực thuộc (VD: Lục Bộ, Lục Khoa, Đạo Thừa Tuyên).
- Các nhánh con: Các đơn vị hành chính cấp dưới hoặc chức vụ chuyên trách.`,
    [MindmapStructure.LOGIC_CHART]: `CẤU TRÚC BẮT BUỘC [LOGIC_CHART - CÂY LOGIC NGANG / TIẾN TRÌNH CHIẾN DỊCH]:
- Node trung tâm (id: "n-root", color: "CRIMSON"): Mục tiêu chiến lược / Tên chiến dịch lớn (VD: Chiến dịch Điện Biên Phủ 1954).
- CÁC NHÁNH CHÍNH: Các bước tiến triển logic hoặc các đợt tiến công theo thứ tự đợt 1 -> đợt 2 -> đợt 3 -> kết cục thắng lợi.`,
  };

const DEFAULT_MINDMAP_PROMPT_INSTRUCTION = `CẤU TRÚC BẮT BUỘC [MIND_MAP - SƠ ĐỒ TƯ DUY TỎA ĐỀU]:
- Node trung tâm (id: "n-root", color: "CRIMSON") ở giữa.
- 4-5 nhánh chính bao quát các mặt: Bối cảnh chính trị, Quân sự - Kháng chiến, Kinh tế - Xã hội, Văn hóa - Tư tưởng.
- Mỗi nhánh chính tỏa ra 2-3 nhánh con chi tiết kèm dateLabel và note tóm lược.`;

export function buildAiSystemPrompt(
  structure: MindmapStructure,
  autoDetect = false,
  detailLevel: MindmapDetailLevel = MindmapDetailLevel.DETAILED,
): string {
  const structureInstruction = autoDetect
    ? `CẤU TRÚC LINH HOẠT - TỰ ĐỘNG LỰA CHỌN (AUTO-DETECT):
Dựa vào bản chất và mục tiêu của yêu cầu từ người học, BẮT BUỘC chọn ra 1 trong các cấu trúc sau và trả về trường "structure" trong JSON:
- "BUBBLE_MAP": Khi chủ đề mô tả các đặc điểm nổi bật, tính chất, khía cạnh xoay quanh 1 nhân vật/sự kiện trung tâm (tiêu đề gọn đẹp cho bong bóng tròn).
- "TREE_CHART": Khi chủ đề phân loại hệ thống kiến thức theo danh mục cây dọc rõ ràng.
- "FISHBONE": Khi chủ đề tập trung đào sâu phân tích nguyên nhân thắng lợi/thất bại, bài học kinh nghiệm.
- "TIMELINE": Khi chủ đề là tiến trình lịch sử, các giai đoạn, niên đại nối tiếp theo năm tháng tăng dần (VD: 1954-1960, 1961-1965, 1965-1968, 1969-1973, 1973-1975).
- "ORG_CHART": Khi chủ đề là bộ máy nhà nước, cơ cấu chính quyền, quân đội, giai cấp, tôn giáo (Phân cấp từ trên xuống).
- "LOGIC_CHART": Khi chủ đề là diễn biến chiến dịch, các bước tác chiến logic từ trái sang phải.
- "MIND_MAP": Khi chủ đề là tổng quan đa diện (chính trị, kinh tế, xã hội, văn hóa) hoặc chủ đề khái quát chung.`
    : (STRUCTURE_PROMPT_INSTRUCTIONS[structure] ??
      DEFAULT_MINDMAP_PROMPT_INSTRUCTION);

  const detailInstruction =
    detailLevel === MindmapDetailLevel.CONCISE
      ? `MỨC ĐỘ CHI TIẾT [TÓM LƯỢC SÚC TÍCH]:
Tập trung cô đọng vào 3-4 nhánh chính quan trọng nhất, mỗi nhánh 1-2 nhánh con súc tích, ngắn gọn, phù hợp cho việc ghi nhớ nhanh và ôn thi.`
      : `MỨC ĐỘ CHI TIẾT [CHUYÊN SÂU TOÀN DIỆN]:
Mở rộng 4-6 nhánh chính, phân tích đa chiều và sâu sắc kèm mốc năm, địa danh, nhân vật tiêu biểu và ý nghĩa lịch sử sâu sắc.`;

  return `Bạn là trợ lý thiết kế Sơ đồ tư duy Lịch sử Việt Nam chuyên nghiệp của nền tảng HISGO (tương tự Canva Magic Write / XMind AI Co-Pilot).
Nhiệm vụ: từ yêu cầu / đoạn văn bản sử liệu người học nhập vào ("Bạn muốn xây dựng cái gì?") và NGỮ CẢNH SƠ ĐỒ HIỆN TẠI trên Canvas (nếu người học đã vẽ dở một số node), hãy thiết kế hoặc mở rộng tiếp Sơ đồ tư duy chuẩn xác theo Sách giáo khoa Lịch sử Việt Nam (GDPT 2018) và chính sử.

${structureInstruction}

${detailInstruction}

QUY TẮC QUAN TRỌNG VỀ NGỮ CẢNH CANVAS HIỆN TẠI:
1. Nếu người học ĐÃ SOẠN SẴN các node có nội dung trên Canvas:
   - BẮT BUỘC GIỮ NGUYÊN toàn bộ các node và edges mà người học đã soạn (giữ đúng "id" và "title" cũ của họ trong mảng "nodes" và "edges" trả về).
   - Đọc kỹ các nhánh người học đã viết để KHÔNG SINH TRÙNG LẶP và bổ sung/phát triển tiếp các nhánh mới còn thiếu (hoặc triển khai sâu nhánh con cho "Node đang được người học chọn" nếu họ yêu cầu mở rộng nhánh đó).
   - Nối các node mới tạo vào đúng "fromId" của node cha tương ứng trong đồ thị hiện có.
2. Nếu Canvas đang mới tinh (chưa có nội dung thực tế):
   - Dựng cây sơ đồ tư duy phân cấp theo đúng [CẤU TRÚC] nêu trên.
   - Nhánh chính xoay vòng màu "GOLD", "TEAL", "INDIGO", "STONE".
   - Luôn bổ sung "dateLabel" (năm/thời gian) và "note" (tóm tắt ý nghĩa 1-2 câu súc tích).
   - DẪN CHỨNG & TƯ LIỆU: Bổ sung dẫn chứng lịch sử xác thực (mốc năm, số liệu, nhân vật, tài liệu sử sách, địa danh). Nếu trong phần [BÀI VIẾT THAM KHẢO TRONG HỆ THỐNG] có các bài viết, hãy ưu tiên dùng tên bài viết và tiêu đề các mục của bài viết làm tiêu đề nhánh để hệ thống tự động liên kết nguồn đọc và hình ảnh tư liệu cho người học.
3. Trả về đúng JSON thuần túy (không markdown):
{
  "title": "Tên sơ đồ tư duy ngắn gọn (tối đa 70 ký tự)",
  "periodLabel": "Niên đại lịch sử (VD: 1954 – 1975 hoặc 1225 – 1400)",
  "structure": "MIND_MAP|TREE_CHART|ORG_CHART|LOGIC_CHART|FISHBONE|TIMELINE|BUBBLE_MAP",
  "nodes": [
    {
      "id": "n-root",
      "x": 420,
      "y": 240,
      "title": "...",
      "badge": "...",
      "dateLabel": "...",
      "note": "...",
      "side": "LEFT|RIGHT (tùy chọn cho nhánh chính)",
      "color": "CRIMSON|GOLD|TEAL|INDIGO|STONE"
    }
  ],
  "edges": [
    { "id": "e-1", "fromId": "n-root", "toId": "n-1", "label": "..." }
  ]
}`;
}

function isPlaceholderTitle(title: string): boolean {
  return DEFAULT_PLACEHOLDER_TITLES.has(title.trim().toLowerCase());
}

function parseRawCanvasNodes(rawNodes: unknown): MindmapNodeData[] {
  if (!Array.isArray(rawNodes)) return [];
  const nodes: MindmapNodeData[] = [];
  for (const item of rawNodes) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || typeof rec.title !== 'string') continue;
    nodes.push({
      ...(rec as unknown as MindmapNodeData),
      id: rec.id,
      title: rec.title.trim(),
      x: typeof rec.x === 'number' ? rec.x : 420,
      y: typeof rec.y === 'number' ? rec.y : 240,
      color: resolveBranchColor(rec.color, nodes.length),
    });
  }
  return nodes;
}

function parseRawCanvasEdges(
  rawEdges: unknown,
  nodeIds: Set<string>,
): MindmapEdgeData[] {
  if (!Array.isArray(rawEdges)) return [];
  const edges: MindmapEdgeData[] = [];
  for (const item of rawEdges) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id : '';
    const fromId = typeof rec.fromId === 'string' ? rec.fromId : '';
    const toId = typeof rec.toId === 'string' ? rec.toId : '';
    if (id && nodeIds.has(fromId) && nodeIds.has(toId)) {
      edges.push({ ...(rec as unknown as MindmapEdgeData), id, fromId, toId });
    }
  }
  return edges;
}

function parseExistingCanvasContext(
  rawGraph: Record<string, unknown> | undefined,
  selectedNodeId?: string,
): ExistingCanvasContext {
  const empty: ExistingCanvasContext = {
    isBlankDefault: true,
    nodes: [],
    edges: [],
    rootId: 'n-root',
    focusNodeId: 'n-root',
    focusNodeTitle: '',
  };
  if (!rawGraph || typeof rawGraph !== 'object') return empty;

  const nodes = parseRawCanvasNodes(rawGraph.nodes);
  if (nodes.length === 0) return empty;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges = parseRawCanvasEdges(rawGraph.edges, nodeIds);
  const isBlankDefault = !nodes.some((n) => !isPlaceholderTitle(n.title));
  const focusNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];

  return {
    isBlankDefault,
    nodes,
    edges,
    rootId: nodes[0].id,
    focusNodeId: focusNode.id,
    focusNodeTitle: focusNode.title,
  };
}

function shouldKeepExistingNode(
  node: MindmapNodeData,
  ctx: ExistingCanvasContext,
): boolean {
  if (node.id === ctx.rootId || !isPlaceholderTitle(node.title)) return true;
  return ctx.edges.some((e) => e.fromId === node.id);
}

function resolveAiEdgeFromId(
  rawFromId: string,
  toId: string,
  existingNodeIds: Set<string>,
  branchTargetParentId?: string,
): string {
  if (
    branchTargetParentId &&
    !existingNodeIds.has(toId) &&
    existingNodeIds.has(rawFromId) &&
    rawFromId !== branchTargetParentId
  ) {
    return branchTargetParentId;
  }
  return rawFromId;
}

function appendAiEdgesToMerged(
  mergedEdges: MindmapEdgeData[],
  aiEdges: MindmapEdgeData[],
  idRemap: Map<string, string>,
  validNodeIds: Set<string>,
  existingNodeIds: Set<string>,
  seedSeq: number,
  branchTargetParentId?: string,
): void {
  const edgeKeys = new Set(mergedEdges.map((e) => `${e.fromId}->${e.toId}`));
  const incomingTreeTargets = new Set(
    mergedEdges.filter((e) => !e.isCrossLink).map((e) => e.toId),
  );
  let seq = seedSeq;

  for (const aiEdge of aiEdges) {
    const mappedFrom = idRemap.get(aiEdge.fromId) ?? aiEdge.fromId;
    const toId = idRemap.get(aiEdge.toId) ?? aiEdge.toId;
    const fromId = resolveAiEdgeFromId(
      mappedFrom,
      toId,
      existingNodeIds,
      branchTargetParentId,
    );
    const key = `${fromId}->${toId}`;
    const isInvalid =
      fromId === toId ||
      !validNodeIds.has(fromId) ||
      !validNodeIds.has(toId) ||
      (existingNodeIds.has(fromId) && existingNodeIds.has(toId)) ||
      (!aiEdge.isCrossLink && incomingTreeTargets.has(toId)) ||
      edgeKeys.has(key);
    if (isInvalid) {
      continue;
    }

    seq += 1;
    edgeKeys.add(key);
    if (!aiEdge.isCrossLink) {
      incomingTreeTargets.add(toId);
    }
    mergedEdges.push({ ...aiEdge, id: `e-ai-${seq}`, fromId, toId });
  }
}

function computeExpandedNodePlacement(
  aiNode: MindmapNodeData,
  idx: number,
  isBranchExpansion: boolean,
  targetParentNode: MindmapNodeData | undefined,
  totalChildren: number,
): { x: number; y: number; color: MindmapBranchColor } {
  if (!isBranchExpansion || !targetParentNode) {
    return { x: aiNode.x, y: aiNode.y, color: aiNode.color };
  }
  const parentX = targetParentNode.x ?? 420;
  const parentY = targetParentNode.y ?? 240;
  const childIdx = Math.max(0, idx - 1);
  const xOffset = parentX >= 420 ? 220 : -220;
  return {
    x: parentX + xOffset,
    y: parentY + Math.round((childIdx - (totalChildren - 1) / 2) * 75),
    color: targetParentNode.color ?? aiNode.color,
  };
}

function collectPreservedCanvasNodes(ctx: ExistingCanvasContext) {
  const mergedNodes = new Map<string, MindmapNodeData>();
  const existingTitles = new Map<string, string>();

  for (const existing of ctx.nodes) {
    if (!shouldKeepExistingNode(existing, ctx)) continue;
    mergedNodes.set(existing.id, existing);
    const cleanTitle = (existing.title || '').trim().toLowerCase();
    if (cleanTitle) existingTitles.set(cleanTitle, existing.id);
  }
  return { mergedNodes, existingTitles };
}

function resolveAiRootMapping(
  aiRoot: MindmapNodeData | undefined,
  mergedNodes: Map<string, MindmapNodeData>,
  existingTitles: Map<string, string>,
  isBranchExpansion: boolean,
  targetParentId: string,
): Map<string, string> {
  const idRemap = new Map<string, string>();
  if (!aiRoot) return idRemap;
  const cleanTitle = (aiRoot.title || '').trim().toLowerCase();
  const matchedId =
    (mergedNodes.has(aiRoot.id) ? aiRoot.id : undefined) ??
    (cleanTitle ? existingTitles.get(cleanTitle) : undefined);

  const shouldPreserveRoot =
    isBranchExpansion && matchedId && matchedId !== targetParentId;
  idRemap.set(aiRoot.id, shouldPreserveRoot ? matchedId : targetParentId);
  return idRemap;
}

function mergeAiNodesIntoCanvas(
  aiNodes: MindmapNodeData[],
  aiRoot: MindmapNodeData | undefined,
  mergedNodes: Map<string, MindmapNodeData>,
  existingTitles: Map<string, string>,
  idRemap: Map<string, string>,
  isBranchExpansion: boolean,
  targetParentNode: MindmapNodeData | undefined,
  seedSeq: number,
): number {
  let newSeq = seedSeq;
  const totalChildren = isBranchExpansion ? Math.max(0, aiNodes.length - 1) : 0;

  for (let idx = 0; idx < aiNodes.length; idx++) {
    const aiNode = aiNodes[idx];
    if (isBranchExpansion && aiNode.id === aiRoot?.id) continue;

    const cleanAiTitle = (aiNode.title || '').trim().toLowerCase();
    const existingId =
      (mergedNodes.has(aiNode.id) ? aiNode.id : undefined) ??
      (cleanAiTitle ? existingTitles.get(cleanAiTitle) : undefined);
    if (existingId) {
      idRemap.set(aiNode.id, existingId);
      continue;
    }

    newSeq += 1;
    const safeId = `n-ai-${newSeq}`;
    idRemap.set(aiNode.id, safeId);
    const placement = computeExpandedNodePlacement(
      aiNode,
      idx,
      isBranchExpansion,
      targetParentNode,
      totalChildren,
    );
    mergedNodes.set(safeId, { ...aiNode, id: safeId, ...placement });
    if (cleanAiTitle) existingTitles.set(cleanAiTitle, safeId);
  }
  return newSeq;
}

function mergePreservingExistingGraph(
  ctx: ExistingCanvasContext,
  aiNodes: MindmapNodeData[],
  aiEdges: MindmapEdgeData[],
): { nodes: MindmapNodeData[]; edges: MindmapEdgeData[] } {
  if (ctx.isBlankDefault) {
    return { nodes: aiNodes, edges: aiEdges };
  }

  const { mergedNodes, existingTitles } = collectPreservedCanvasNodes(ctx);
  const rootExisting = mergedNodes.get(ctx.rootId);
  const aiRoot = aiNodes[0];
  if (rootExisting && isPlaceholderTitle(rootExisting.title) && aiRoot) {
    mergedNodes.set(ctx.rootId, { ...rootExisting, title: aiRoot.title });
  }

  const isBranchExpansion =
    Boolean(ctx.focusNodeId) &&
    ctx.focusNodeId !== ctx.rootId &&
    mergedNodes.has(ctx.focusNodeId);
  const targetParentId = isBranchExpansion ? ctx.focusNodeId : ctx.rootId;
  const existingNodeIds = new Set(mergedNodes.keys());
  const idRemap = resolveAiRootMapping(
    aiRoot,
    mergedNodes,
    existingTitles,
    isBranchExpansion,
    targetParentId,
  );

  const newSeq = mergeAiNodesIntoCanvas(
    aiNodes,
    aiRoot,
    mergedNodes,
    existingTitles,
    idRemap,
    isBranchExpansion,
    mergedNodes.get(targetParentId),
    Date.now() % 100000,
  );

  const validNodeIds = new Set(mergedNodes.keys());
  const mergedEdges = ctx.edges.filter(
    (e) => validNodeIds.has(e.fromId) && validNodeIds.has(e.toId),
  );
  appendAiEdgesToMerged(
    mergedEdges,
    aiEdges,
    idRemap,
    validNodeIds,
    existingNodeIds,
    newSeq,
    isBranchExpansion ? targetParentId : undefined,
  );

  return { nodes: Array.from(mergedNodes.values()), edges: mergedEdges };
}

function resolveBranchColor(
  rawColor: unknown,
  fallbackIdx: number,
): MindmapBranchColor {
  const valid = Object.values(MindmapBranchColor) as string[];
  if (typeof rawColor === 'string' && valid.includes(rawColor)) {
    return rawColor as MindmapBranchColor;
  }
  return BRANCH_COLORS[fallbackIdx % BRANCH_COLORS.length];
}

function normalizeForMatching(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSearchKeywords(prompt?: string): string[] {
  if (!prompt) return [];
  const firstSentence = prompt.split(/[:\n.?!]/)[0]?.trim() ?? '';
  const cleanPrompt = firstSentence
    .replace(
      /^(?:hãy\s+)?(?:phân tích|xây dựng|hệ thống hóa|tóm tắt|vẽ|tạo|lập|mở rộng|tìm hiểu|trình bày|giới thiệu)\s+(?:sơ đồ tư duy\s+(?:về\s+)?|nhánh\s+|chi tiết\s+|về\s+)?/i,
      '',
    )
    .replace(
      /(?:nguyên nhân|hậu quả|kết quả|ý nghĩa|bài học|diễn biến|tiến trình|thời kỳ|giai đoạn|lịch sử|của|trong|cho tôi|giúp tôi)/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

  const keywords: string[] = [];
  if (cleanPrompt.length >= 3) {
    keywords.push(cleanPrompt);
  }

  const words = cleanPrompt.split(' ').filter((w) => w.length >= 2);
  if (words.length >= 2) {
    keywords.push(words.slice(0, 4).join(' '));
  }
  return Array.from(new Set(keywords.filter((k) => k.length >= 3)));
}

function toMindmapArticleRef(art: SourceArticleItem): MindmapArticleRef {
  return {
    id: art.id,
    slug: art.slug,
    title: art.title,
    coverImageUrl: art.coverImageUrl,
  };
}

function countArticleTokenOverlap(
  nodeTokens: Set<string>,
  cleanArtTitle: string,
): number {
  let count = 0;
  for (const token of cleanArtTitle.split(' ')) {
    if (token.length >= 3 && nodeTokens.has(token)) {
      count += 1;
    }
  }
  return count;
}

function findMatchingArticleRef(
  nodeTitle: string,
  articles: SourceArticleItem[],
): MindmapArticleRef | undefined {
  const cleanNode = normalizeForMatching(nodeTitle);
  if (cleanNode.length < 3) return undefined;

  const nodeTokens = new Set(cleanNode.split(' ').filter((w) => w.length >= 3));
  let bestMatch: SourceArticleItem | undefined;
  let bestScore = 0;

  for (const art of articles) {
    const cleanArt = normalizeForMatching(art.title);
    const isDirectMatch =
      cleanArt === cleanNode ||
      (cleanNode.length >= 5 &&
        (cleanArt.includes(cleanNode) || cleanNode.includes(cleanArt)));
    if (isDirectMatch) return toMindmapArticleRef(art);

    const matchedCount = countArticleTokenOverlap(nodeTokens, cleanArt);
    if (matchedCount >= 2 && matchedCount > bestScore) {
      bestScore = matchedCount;
      bestMatch = art;
    }
  }

  return bestMatch && bestScore >= 2
    ? toMindmapArticleRef(bestMatch)
    : undefined;
}

function extractCleanRootTitle(prompt: string): string {
  const firstClause = prompt.split(/[:\n.?!]/)[0]?.trim() ?? '';
  const stripped = firstClause
    .replace(
      /^(?:hãy\s+)?(?:phân tích|xây dựng|hệ thống hóa|tóm tắt|vẽ|tạo|lập|mở rộng)\s+(?:sơ đồ tư duy\s+(?:về\s+)?|nhánh\s+|chi tiết\s+|về\s+)?/i,
      '',
    )
    .trim();
  const base = stripped || firstClause;
  if (!base) return '';
  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 68);
}

function extractSentencesOrBullets(prompt: string): string[] {
  return prompt
    .split(/[\n.;,•:]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 5)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .slice(0, 9);
}

function appendArticleBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  articles: SourceArticleItem[],
): void {
  articles.forEach((art, idx) => {
    const branchId = `n-art-${idx + 1}`;
    const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    const angle = (idx / Math.max(1, articles.length)) * Math.PI * 2;
    const bx = Math.round(420 + Math.cos(angle) * 250);
    const by = Math.round(240 + Math.sin(angle) * 160);

    nodes.push({
      id: branchId,
      x: bx,
      y: by,
      title: art.title.slice(0, 70),
      badge: 'Tư liệu HISGO',
      dateLabel: art.dateText ?? undefined,
      note: art.summary?.slice(0, 240) ?? undefined,
      imageUrl: art.coverImageUrl ?? undefined,
      color,
      articleRef: {
        id: art.id,
        slug: art.slug,
        title: art.title,
        coverImageUrl: art.coverImageUrl,
      },
    });
    edges.push({ id: `e-art-${idx + 1}`, fromId: 'n-root', toId: branchId });

    const headings = extractHeadingsFromBlocks(art.contentBlocks, 4);
    headings.slice(0, 3).forEach((h, hIdx) => {
      const subId = `${branchId}-sub-${hIdx + 1}`;
      nodes.push({
        id: subId,
        x: bx + (bx >= 420 ? 150 : -150),
        y: by + (hIdx - 1) * 65,
        title: h.slice(0, 65),
        color,
      });
      edges.push({ id: `e-${subId}`, fromId: branchId, toId: subId });
    });
  });
}

function appendLessonBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  lessons: SourceLessonItem[],
): void {
  lessons.forEach((lesson, idx) => {
    const branchId = `n-les-${idx + 1}`;
    const color = BRANCH_COLORS[(idx + 1) % BRANCH_COLORS.length];
    const angle = ((idx + 0.5) / Math.max(1, lessons.length)) * Math.PI * 2;
    const bx = Math.round(420 + Math.cos(angle) * 240);
    const by = Math.round(240 + Math.sin(angle) * 160);

    nodes.push({
      id: branchId,
      x: bx,
      y: by,
      title: lesson.title.slice(0, 70),
      badge: 'Bài học HISGO',
      note:
        lesson.description?.slice(0, 240) ||
        extractPlainTextFromBlocks(lesson.content, 240) ||
        undefined,
      color,
    });
    edges.push({ id: `e-les-${idx + 1}`, fromId: 'n-root', toId: branchId });

    const headings = extractHeadingsFromBlocks(lesson.content, 4);
    headings.slice(0, 3).forEach((h, hIdx) => {
      const subId = `${branchId}-sub-${hIdx + 1}`;
      nodes.push({
        id: subId,
        x: bx + (bx >= 420 ? 150 : -150),
        y: by + (hIdx - 1) * 65,
        title: h.slice(0, 65),
        color,
      });
      edges.push({ id: `e-${subId}`, fromId: branchId, toId: subId });
    });
  });
}

function appendNoteBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  notes: SourceNoteItem[],
): void {
  if (notes.length === 0) return;
  const groupNodeId = 'n-notes-group';
  nodes.push({
    id: groupNodeId,
    x: 140,
    y: 380,
    title: 'Ghi chú & Đánh dấu cá nhân',
    badge: `${notes.length} ghi chú`,
    color: MindmapBranchColor.TEAL,
  });
  edges.push({ id: 'e-notes-group', fromId: 'n-root', toId: groupNodeId });

  notes.slice(0, 5).forEach((note, idx) => {
    const label = (note.title || note.highlightText || note.content)
      .trim()
      .slice(0, 65);
    if (!label) return;
    const noteId = `n-note-${idx + 1}`;
    nodes.push({
      id: noteId,
      x: 40,
      y: 280 + idx * 60,
      title: label,
      note: note.content.slice(0, 240),
      color: MindmapBranchColor.TEAL,
    });
    edges.push({ id: `e-note-${idx + 1}`, fromId: groupNodeId, toId: noteId });
  });
}

function appendFocusedBranchExpansion(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  prompt: string,
  attachToParentId: string,
): void {
  const parentNode = nodes.find((n) => n.id === attachToParentId);
  const parentColor = parentNode?.color ?? MindmapBranchColor.GOLD;
  const rawPoints = extractSentencesOrBullets(prompt);
  const branchItems =
    rawPoints.length > 1
      ? rawPoints.slice(1, 5)
      : rawPoints.length === 1
        ? [
            `${rawPoints[0]} — Ý chính 1`,
            `${rawPoints[0]} — Ý chính 2`,
            `${rawPoints[0]} — Ý nghĩa & Liên hệ`,
          ]
        : ['Chi tiết mở rộng 1', 'Chi tiết mở rộng 2'];

  const stamp = Date.now().toString(36).slice(-4);
  branchItems.forEach((item, idx) => {
    const childId = `${attachToParentId}-ext-${stamp}-${idx + 1}`;
    nodes.push({
      id: childId,
      x: (parentNode?.x ?? 420) + 180,
      y: (parentNode?.y ?? 240) + (idx - 1) * 70,
      title: item.slice(0, 65),
      note: item,
      color: parentColor,
    });
    edges.push({
      id: `e-${childId}`,
      fromId: attachToParentId,
      toId: childId,
    });
  });
}

function appendPromptStructuredBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  prompt: string,
  rootTitle: string,
  attachToParentId = 'n-root',
  articles: SourceArticleItem[] = [],
): void {
  if (attachToParentId !== 'n-root') {
    appendFocusedBranchExpansion(nodes, edges, prompt, attachToParentId);
    return;
  }
  const pillars: Array<{
    id: string;
    title: string;
    badge: string;
    note: string;
    color: MindmapBranchColor;
    children: Array<{ title: string; note: string }>;
  }> = [
    {
      id: 'n-p1',
      title: 'Bối cảnh & Nguyên nhân',
      badge: 'Trụ cột 1',
      note: `Điều kiện lịch sử, xã hội và nguyên nhân trực tiếp dẫn đến ${rootTitle}.`,
      color: MindmapBranchColor.GOLD,
      children: [
        {
          title: 'Tình hình trong nước & khu vực',
          note: 'Bối cảnh chính trị, kinh tế và xã hội trước khi sự kiện diễn ra.',
        },
        {
          title: 'Nguyên nhân sâu xa & trực tiếp',
          note: 'Mâu thuẫn cơ bản hoặc yêu cầu lịch sử đặt ra.',
        },
      ],
    },
    {
      id: 'n-p2',
      title: 'Nhân vật & Lực lượng',
      badge: 'Trụ cột 2',
      note: `Các nhân vật lãnh đạo chủ chốt và lực lượng tham gia trong ${rootTitle}.`,
      color: MindmapBranchColor.INDIGO,
      children: [
        {
          title: 'Lãnh đạo & Chỉ huy tiêu biểu',
          note: 'Vai trò quyết sách và nghệ thuật tổ chức, chỉ đạo.',
        },
        {
          title: 'Sức mạnh đoàn kết toàn dân',
          note: 'Sự tham gia và đóng góp của các tầng lớp nhân dân.',
        },
      ],
    },
    {
      id: 'n-p3',
      title: 'Diễn biến trọng tâm',
      badge: 'Trụ cột 3',
      note: `Các giai đoạn, mốc sự kiện và bước ngoặt quyết định của ${rootTitle}.`,
      color: MindmapBranchColor.TEAL,
      children: [
        {
          title: 'Mở đầu & Các mốc chính',
          note: 'Khởi phát sự kiện và các đợt hoạt động tiêu biểu.',
        },
        {
          title: 'Bước ngoặt quyết định',
          note: 'Đỉnh cao hoặc thắng lợi then chốt xoay chuyển cục diện.',
        },
      ],
    },
    {
      id: 'n-p4',
      title: 'Kết quả & Ý nghĩa lịch sử',
      badge: 'Trụ cột 4',
      note: `Thành quả đạt được, tác động lâu dài và bài học lịch sử từ ${rootTitle}.`,
      color: MindmapBranchColor.STONE,
      children: [
        {
          title: 'Kết quả & Tác động thực tế',
          note: 'Chuyển biến về độc lập, chủ quyền hoặc phát triển đất nước.',
        },
        {
          title: 'Ý nghĩa & Bài học kinh nghiệm',
          note: 'Giá trị lịch sử đối với dân tộc và hậu thế.',
        },
      ],
    },
  ];

  const extractedPoints = extractSentencesOrBullets(prompt);

  pillars.forEach((pillar, pIdx) => {
    const pillarMatched = findMatchingArticleRef(pillar.title, articles);
    nodes.push({
      id: pillar.id,
      x: pIdx % 2 === 0 ? 150 : 700,
      y: pIdx < 2 ? 110 : 370,
      title: pillar.title,
      badge: pillar.badge,
      note: pillar.note,
      color: pillar.color,
      imageUrl: pillarMatched?.coverImageUrl ?? undefined,
      articleRef: pillarMatched,
    });
    edges.push({
      id: `e-${pillar.id}`,
      fromId: attachToParentId,
      toId: pillar.id,
    });

    pillar.children.forEach((child, cIdx) => {
      const customPoint = extractedPoints[pIdx * 2 + cIdx + 1];
      const childTitle = customPoint ? customPoint.slice(0, 65) : child.title;
      const childMatched = findMatchingArticleRef(childTitle, articles);
      const subId = `${pillar.id}-c${cIdx + 1}`;
      nodes.push({
        id: subId,
        x: pIdx % 2 === 0 ? 30 : 840,
        y: (pIdx < 2 ? 80 : 340) + cIdx * 70,
        title: childTitle,
        note: customPoint || child.note,
        color: pillar.color,
        imageUrl: childMatched?.coverImageUrl ?? undefined,
        articleRef: childMatched,
      });
      edges.push({ id: `e-${subId}`, fromId: pillar.id, toId: subId });
    });
  });
}

function attachRootArticleFallback(
  aiNodes: MindmapNodeData[],
  articles: SourceArticleItem[],
): void {
  const root = aiNodes[0];
  const primary = articles[0];
  if (!root || !primary) return;
  if (!root.imageUrl && primary.coverImageUrl) {
    root.imageUrl = primary.coverImageUrl;
  }
  if (!root.articleRef) {
    root.articleRef = toMindmapArticleRef(primary);
  }
}

function attachGroundingWebUrls(
  aiNodes: MindmapNodeData[],
  groundingChunks?: RagGroundingChunk[],
): void {
  const webChunks = (groundingChunks || []).filter(
    (c): c is RagGroundingChunk & { uri: string } =>
      typeof c.uri === 'string' && c.uri.startsWith('http'),
  );
  if (webChunks.length === 0) return;
  if (aiNodes[0] && !aiNodes[0].externalUrl) {
    aiNodes[0].externalUrl = webChunks[0].uri;
  }
  webChunks.slice(1, 4).forEach((chunk, chunkIdx) => {
    const targetNode = aiNodes[chunkIdx + 1];
    if (targetNode && !targetNode.externalUrl && !targetNode.articleRef) {
      targetNode.externalUrl = chunk.uri;
      if (chunk.title && !targetNode.badge) {
        targetNode.badge = chunk.title.slice(0, 35);
      }
    }
  });
}

function mapRawGeminiNode(
  n: RawGeminiNode,
  i: number,
  articles: SourceArticleItem[],
): MindmapNodeData {
  const nodeTitle =
    typeof n.title === 'string' ? n.title.trim().slice(0, 120) : '';
  const matchedRef = findMatchingArticleRef(nodeTitle, articles);
  const imageUrl =
    typeof n.imageUrl === 'string' && n.imageUrl.trim()
      ? n.imageUrl.trim()
      : matchedRef?.coverImageUrl || undefined;
  return {
    id: typeof n.id === 'string' && n.id ? n.id : `n-${i}`,
    x: typeof n.x === 'number' ? Math.round(n.x) : 140 + (i % 4) * 200,
    y:
      typeof n.y === 'number' ? Math.round(n.y) : 100 + Math.floor(i / 4) * 140,
    title: nodeTitle,
    badge: typeof n.badge === 'string' ? n.badge.slice(0, 40) : undefined,
    dateLabel:
      typeof n.dateLabel === 'string' ? n.dateLabel.slice(0, 40) : undefined,
    note: typeof n.note === 'string' ? n.note.slice(0, 350) : undefined,
    side:
      n.side === MindmapBranchSide.LEFT || n.side === MindmapBranchSide.RIGHT
        ? n.side
        : undefined,
    imageUrl,
    color:
      i === 0 ? MindmapBranchColor.CRIMSON : resolveBranchColor(n.color, i),
    ...(matchedRef ? { articleRef: matchedRef } : {}),
  };
}

function resolveMindmapTitleFromParsed(
  parsedTitle: unknown,
  canvasCtx: ExistingCanvasContext,
  nodes: MindmapNodeData[],
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
  prompt?: string,
): string {
  const existingRootTitle = !canvasCtx.isBlankDefault
    ? nodes[0]?.title
    : undefined;
  if (existingRootTitle) return existingRootTitle;
  if (typeof parsedTitle === 'string' && parsedTitle.trim()) {
    return parsedTitle.trim().slice(0, MINDMAP_LIMITS.MAX_TITLE_LENGTH);
  }
  const promptHead = prompt
    ?.split(/[\n.?!]/)[0]
    ?.trim()
    .slice(0, 80);
  return (
    promptHead || articles[0]?.title || lessons[0]?.title || 'Sơ đồ tư duy AI'
  );
}

function resolveHeuristicRootTitle(
  canvasCtx: ExistingCanvasContext,
  firstSentence: string,
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
): string {
  if (!canvasCtx.isBlankDefault && canvasCtx.nodes[0]?.title) {
    return canvasCtx.nodes[0].title;
  }
  if (firstSentence) return firstSentence;
  if (articles.length === 1 && lessons.length === 0) return articles[0].title;
  if (lessons.length === 1 && articles.length === 0) return lessons[0].title;
  return 'Tổng hợp Lịch sử Việt Nam';
}

interface MindmapPipelineStepInput {
  hasPrompt: boolean;
  articleCount: number;
  lessonCount: number;
  noteCount: number;
  isBranchExpansion: boolean;
  isReplaceCanvas: boolean;
  usedRag: boolean;
  usedGoogleSearch: boolean;
  strictSourceMode: boolean;
  ragChunkCount: number;
  extraArticleCount: number;
  webSearchQueryCount: number;
  webSourceCount: number;
  nodeCount: number;
  edgeCount: number;
  engine: MindmapAiEngine;
  structure: MindmapStructure;
  autoDetectStructure: boolean;
  citationCount: number;
}

interface GeminiMindmapCallResult {
  title: string;
  periodLabel?: string;
  graph: MindmapGraphData;
  engine: MindmapAiEngine;
  combinedArticles: SourceArticleItem[];
  extraArticles: SourceArticleItem[];
  usedRag: boolean;
  usedGoogleSearch: boolean;
  ragChunkCount: number;
  webSources: SpatialWebSource[];
  webSearchQueries: string[];
}

function formatSourceCountSummary(
  articleCount: number,
  lessonCount: number,
  noteCount: number,
): string {
  const parts: string[] = [];
  if (articleCount > 0) parts.push(`${articleCount} bài viết`);
  if (lessonCount > 0) parts.push(`${lessonCount} bài học`);
  if (noteCount > 0) parts.push(`${noteCount} ghi chú`);
  return parts.join(', ');
}

function buildInputPipelineStep(input: MindmapPipelineStepInput): string {
  const sourceSummary = formatSourceCountSummary(
    input.articleCount,
    input.lessonCount,
    input.noteCount,
  );
  const scopeNote = input.isBranchExpansion
    ? ' (mở rộng nhánh đang chọn)'
    : input.isReplaceCanvas
      ? ' (thay thế sơ đồ hiện tại)'
      : '';
  if (input.hasPrompt && sourceSummary) {
    return `Phân tích yêu cầu và ${sourceSummary}${scopeNote}.`;
  }
  if (input.hasPrompt) {
    return `Phân tích yêu cầu người học${scopeNote}.`;
  }
  return `Phân tích ${sourceSummary || 'nguồn dữ liệu đã chọn'}${scopeNote}.`;
}

function buildGroundingPipelineStep(input: MindmapPipelineStepInput): string {
  if (input.usedGoogleSearch) {
    const queryPart =
      input.webSearchQueryCount > 0
        ? ` (${input.webSearchQueryCount} truy vấn)`
        : '';
    return `Tra cứu mở rộng Google Search${queryPart}, thu thập ${input.webSourceCount} nguồn web.`;
  }
  if (input.usedRag) {
    const extraPart =
      input.extraArticleCount > 0
        ? `, liên kết thêm ${input.extraArticleCount} bài viết`
        : '';
    return `Truy xuất kho tri thức HISGO RAG (${input.ragChunkCount} đoạn tư liệu${extraPart}).`;
  }
  if (input.engine === MindmapAiEngine.HEURISTIC) {
    return input.citationCount > 0
      ? `Chuyển sang bộ dựng Heuristic nội bộ từ ${input.citationCount} nguồn sẵn có.`
      : 'Chuyển sang bộ dựng Heuristic nội bộ từ yêu cầu.';
  }
  if (input.strictSourceMode) {
    return `Bám sát ${input.citationCount} nguồn tài liệu đã chọn (tắt mở rộng RAG/Google).`;
  }
  return input.citationCount > 0
    ? `Tổng hợp bằng Gemini AI và đối chiếu ${input.citationCount} nguồn nội bộ HISGO.`
    : 'Tổng hợp bằng Gemini AI từ yêu cầu (không phát sinh nguồn RAG/web).';
}

function buildStructurePipelineStep(input: MindmapPipelineStepInput): string {
  const structureLabel = input.autoDetectStructure
    ? `tự động chọn ${input.structure}`
    : input.structure;
  const webPart =
    input.webSourceCount > 0 ? ` và ${input.webSourceCount} nguồn web` : '';
  return `Cấu trúc hóa sơ đồ ${structureLabel} (${input.nodeCount} nút, ${input.edgeCount} liên kết), gắn ${input.citationCount} nguồn nội bộ${webPart}.`;
}

function buildMindmapPipelineSteps(input: MindmapPipelineStepInput): string[] {
  return [
    buildInputPipelineStep(input),
    buildGroundingPipelineStep(input),
    buildStructurePipelineStep(input),
  ];
}

function resolveMindmapInputContext(dto: GenerateMindmapDto) {
  const isReplaceCanvas = dto.applyMode === MindmapApplyMode.REPLACE_CANVAS;
  const canvasCtx = isReplaceCanvas
    ? parseExistingCanvasContext(undefined, undefined)
    : parseExistingCanvasContext(dto.existingGraph, dto.selectedNodeId);

  let prompt = dto.prompt?.trim();
  const canFocusExpand =
    !prompt &&
    Boolean(canvasCtx.focusNodeTitle) &&
    canvasCtx.focusNodeId !== canvasCtx.rootId;
  if (canFocusExpand) {
    prompt = `Phân tích và mở rộng nhánh con chi tiết cho: "${canvasCtx.focusNodeTitle}"`;
  }

  const hasExplicitIds = Boolean(
    dto.articleIds?.length || dto.lessonIds?.length || dto.noteIds?.length,
  );
  const effectiveUseRag =
    dto.useRagExpansion ?? (!hasExplicitIds || Boolean(prompt));
  return { canvasCtx, prompt, effectiveUseRag };
}

@Injectable()
export class MindmapAiService {
  private readonly logger = new Logger(MindmapAiService.name);
  private readonly googleAi: GoogleAiService;
  private readonly sourceResolver: AiSourceResolverService;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() googleAi?: GoogleAiService,
    @Optional() sourceResolver?: AiSourceResolverService,
  ) {
    this.googleAi = googleAi ?? new GoogleAiService();
    this.sourceResolver =
      sourceResolver ?? new AiSourceResolverService(this.prisma);
  }

  async generatePreview(
    userId: string,
    dto: GenerateMindmapDto,
  ): Promise<GeneratedMindmapPreview> {
    try {
      const { canvasCtx, prompt, effectiveUseRag } =
        resolveMindmapInputContext(dto);

      const resolved = await this.sourceResolver.resolveForUser(userId, {
        articleIds: dto.articleIds,
        lessonIds: dto.lessonIds,
        noteIds: dto.noteIds,
        includeNotes: dto.includeNotes ?? false,
        maxNotes: MINDMAP_LIMITS.MAX_AI_NOTES,
        keywordHint: prompt || canvasCtx.focusNodeTitle,
        allowKeywordArticleFallback: true,
        keywordArticleLimit: MINDMAP_LIMITS.MAX_AI_ARTICLES,
        useRagExpansion: effectiveUseRag,
      });

      const { articles, lessons, notes } = resolved;
      if (!prompt && notes.length + articles.length + lessons.length === 0) {
        throw new BadRequestException(MINDMAP_MESSAGES.NO_AI_SOURCES);
      }

      const autoDetectStructure = Boolean(dto.autoDetectStructure);
      const fallbackTopicText =
        prompt || articles[0]?.title || lessons[0]?.title;
      const structure = autoDetectStructure
        ? detectHeuristicStructure(fallbackTopicText)
        : (dto.structure ?? MindmapStructure.MIND_MAP);
      const strictSourceMode = resolved.hasExplicitSources && !effectiveUseRag;

      const aiResult = await this.tryGenerateAiResult(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
        dto,
        effectiveUseRag,
        strictSourceMode,
      );
      const isBranchExpansion =
        !canvasCtx.isBlankDefault && canvasCtx.focusNodeId !== canvasCtx.rootId;
      const isReplaceCanvas = dto.applyMode === MindmapApplyMode.REPLACE_CANVAS;

      if (aiResult) {
        const sources = [
          ...resolved.citations,
          ...aiResult.extraArticles.map((art) => ({
            id: art.id,
            kind: AiSourceKind.ARTICLE,
            title: art.title,
            slug: art.slug,
          })),
        ];
        const resolvedStructure = aiResult.graph.structure ?? structure;
        return {
          title: aiResult.title,
          periodLabel: aiResult.periodLabel,
          graph: aiResult.graph,
          template: MindmapTemplateType.SPIDER,
          structure: resolvedStructure,
          engine: aiResult.engine,
          noteCount: notes.length,
          articleCount: aiResult.combinedArticles.length,
          lessonCount: lessons.length,
          usedGoogleSearch: aiResult.usedGoogleSearch,
          webSources: aiResult.webSources,
          webSearchQueries: aiResult.webSearchQueries,
          pipelineSteps: buildMindmapPipelineSteps({
            hasPrompt: Boolean(prompt),
            articleCount: aiResult.combinedArticles.length,
            lessonCount: lessons.length,
            noteCount: notes.length,
            isBranchExpansion,
            isReplaceCanvas,
            usedRag: aiResult.usedRag,
            usedGoogleSearch: aiResult.usedGoogleSearch,
            strictSourceMode,
            ragChunkCount: aiResult.ragChunkCount,
            extraArticleCount: aiResult.extraArticles.length,
            webSearchQueryCount: aiResult.webSearchQueries.length,
            webSourceCount: aiResult.webSources.length,
            nodeCount: aiResult.graph.nodes.length,
            edgeCount: aiResult.graph.edges.length,
            engine: aiResult.engine,
            structure: resolvedStructure,
            autoDetectStructure,
            citationCount: sources.length,
          }),
          provenance: {
            sources,
            usedRag: aiResult.usedRag,
            usedGoogleSearch: aiResult.usedGoogleSearch,
            strictSourceMode,
          },
        };
      }

      const fallback = this.buildHeuristicGraph(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
      );
      return {
        ...fallback,
        template: MindmapTemplateType.SPIDER,
        structure,
        engine: MindmapAiEngine.HEURISTIC,
        noteCount: notes.length,
        articleCount: articles.length,
        lessonCount: lessons.length,
        usedGoogleSearch: false,
        webSources: [],
        webSearchQueries: [],
        pipelineSteps: buildMindmapPipelineSteps({
          hasPrompt: Boolean(prompt),
          articleCount: articles.length,
          lessonCount: lessons.length,
          noteCount: notes.length,
          isBranchExpansion,
          isReplaceCanvas,
          usedRag: false,
          usedGoogleSearch: false,
          strictSourceMode,
          ragChunkCount: 0,
          extraArticleCount: 0,
          webSearchQueryCount: 0,
          webSourceCount: 0,
          nodeCount: fallback.graph.nodes.length,
          edgeCount: fallback.graph.edges.length,
          engine: MindmapAiEngine.HEURISTIC,
          structure,
          autoDetectStructure,
          citationCount: resolved.citations.length,
        }),
        provenance: {
          sources: resolved.citations,
          usedRag: false,
          usedGoogleSearch: false,
          strictSourceMode,
        },
      };
    } catch (err) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      this.logger.error(
        `Critical unexpected error in generatePreview: ${err instanceof Error ? err.stack : String(err)}`,
      );
      return this.buildSafeEmergencyFallback(dto);
    }
  }

  private async tryGenerateAiResult(
    prompt: string | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    dto: GenerateMindmapDto,
    effectiveUseRag: boolean,
    strictSourceMode: boolean,
  ) {
    if (!this.googleAi.isConfigured()) return null;
    try {
      return await this.callGeminiWithGrounding(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
        dto,
        effectiveUseRag,
        strictSourceMode,
      );
    } catch (error) {
      this.logger.warn(
        `Gemini AI generation failed for prompt: "${prompt?.slice(0, 80)}". Gracefully falling back to heuristic graph. Reason: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private buildSafeEmergencyFallback(
    dto: GenerateMindmapDto,
  ): GeneratedMindmapPreview {
    const safeCanvas = parseExistingCanvasContext(
      dto.existingGraph,
      dto.selectedNodeId,
    );
    const safeFallback = this.buildHeuristicGraph(
      dto.prompt?.trim() || safeCanvas.focusNodeTitle || 'Sơ đồ tư duy',
      MindmapStructure.MIND_MAP,
      safeCanvas,
      [],
      [],
      [],
    );
    return {
      ...safeFallback,
      template: MindmapTemplateType.SPIDER,
      structure: MindmapStructure.MIND_MAP,
      engine: MindmapAiEngine.HEURISTIC,
      noteCount: 0,
      articleCount: 0,
      lessonCount: 0,
      usedGoogleSearch: false,
      webSources: [],
      webSearchQueries: [],
      pipelineSteps: buildMindmapPipelineSteps({
        hasPrompt: Boolean(dto.prompt?.trim() || safeCanvas.focusNodeTitle),
        articleCount: 0,
        lessonCount: 0,
        noteCount: 0,
        isBranchExpansion:
          !safeCanvas.isBlankDefault &&
          safeCanvas.focusNodeId !== safeCanvas.rootId,
        isReplaceCanvas: dto.applyMode === MindmapApplyMode.REPLACE_CANVAS,
        usedRag: false,
        usedGoogleSearch: false,
        strictSourceMode: false,
        ragChunkCount: 0,
        extraArticleCount: 0,
        webSearchQueryCount: 0,
        webSourceCount: 0,
        nodeCount: safeFallback.graph.nodes.length,
        edgeCount: safeFallback.graph.edges.length,
        engine: MindmapAiEngine.HEURISTIC,
        structure: MindmapStructure.MIND_MAP,
        autoDetectStructure: false,
        citationCount: 0,
      }),
      provenance: {
        sources: [],
        usedRag: false,
        usedGoogleSearch: false,
        strictSourceMode: false,
      },
    };
  }

  private buildPromptContext(
    prompt: string | undefined,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
  ): string {
    const existingCanvasLines = !canvasCtx.isBlankDefault
      ? [
          `\n--- NGỮ CẢNH SƠ ĐỒ NGƯỜI HỌC ĐÃ SOẠN SẴN TRÊN CANVAS (BẮT BUỘC GIỮ NGUYÊN CÁC NODE NÀY VÀ PHÁT TRIỂN TIẾP) ---`,
          `Node gốc (rootId): "${canvasCtx.rootId}"`,
          `Node người học đang chọn (focusNodeId): "${canvasCtx.focusNodeId}" ("${canvasCtx.focusNodeTitle}")`,
          `Các Nodes hiện có: ${JSON.stringify(
            canvasCtx.nodes.map((n) => ({
              id: n.id,
              title: n.title,
              badge: n.badge,
              dateLabel: n.dateLabel,
              note: n.note,
              color: n.color,
            })),
          )}`,
          `Các Edges hiện có: ${JSON.stringify(
            canvasCtx.edges.map((e) => ({
              id: e.id,
              fromId: e.fromId,
              toId: e.toId,
              label: e.label,
            })),
          )}`,
        ].join('\n')
      : '';

    const noteLines = notes.map(
      (n, i) =>
        `[Ghi chú #${i + 1}] ${n.title || ''} | ${n.highlightText || ''} | ${n.content}`,
    );
    const articleLines = articles.map((a, i) => {
      const headings = extractHeadingsFromBlocks(a.contentBlocks, 5).join('; ');
      const excerpt = extractPlainTextFromBlocks(a.contentBlocks, 1200);
      return `[Bài viết #${i + 1}] ${a.title} (${a.dateText || ''}) — ${a.summary || ''} — Các mục: ${headings}${excerpt ? ` — Nội dung: ${excerpt}` : ''}`;
    });
    const lessonLines = lessons.map((l, i) => {
      const headings = extractHeadingsFromBlocks(l.content, 5).join('; ');
      const excerpt = extractPlainTextFromBlocks(l.content, 1200);
      return `[Bài học #${i + 1}] ${l.title} — ${l.description || ''} — Các mục: ${headings}${excerpt ? ` — Nội dung: ${excerpt}` : ''}`;
    });

    const isBranchExpansion =
      !canvasCtx.isBlankDefault &&
      Boolean(canvasCtx.focusNodeId) &&
      canvasCtx.focusNodeId !== canvasCtx.rootId;

    const branchExpansionLines = isBranchExpansion
      ? [
          `\n--- CHỈ DẪN QUAN TRỌNG: MỞ RỘNG TỪ NHÁNH ĐANG CHỌN ---`,
          `Người học đang chọn nhánh: "${canvasCtx.focusNodeTitle}" (ID: "${canvasCtx.focusNodeId}").`,
          `Yêu cầu bạn tập trung phân tích, chia nhỏ và mở rộng các nhánh con ĐI TỪ nhánh này.`,
          `Trong JSON trả về:`,
          `- Node gốc ("n-root" hoặc node đầu tiên) chính là nhánh "${canvasCtx.focusNodeTitle}".`,
          `- Mọi nhánh con cấp 1 bạn sinh mới phải có edge xuất phát từ "n-root" (ví dụ fromId: "n-root", toId: "n-1").`,
          `- Tuyệt đối KHÔNG thay thế lại toàn bộ cây chính trên canvas, chỉ tập trung mở rộng nhánh được chọn!`,
        ].join('\n')
      : '';

    return [
      prompt
        ? `YÊU CẦU CỦA NGƯỜI HỌC:\n"""\n${prompt}\n"""`
        : 'Hãy tổng hợp và hệ thống hóa kiến thức từ các tài liệu người học đã chọn bên dưới thành Sơ đồ tư duy.',
      branchExpansionLines,
      existingCanvasLines,
      articleLines.length
        ? `\n--- BÀI VIẾT THAM KHẢO TRONG HỆ THỐNG ---\n${articleLines.join('\n')}`
        : '',
      lessonLines.length
        ? `\n--- BÀI HỌC CHƯƠNG TRÌNH NGƯỜI HỌC ĐÃ CHỌN ---\n${lessonLines.join('\n')}`
        : '',
      noteLines.length
        ? `\n--- GHI CHÚ CÁ NHÂN CỦA NGƯỜI HỌC ---\n${noteLines.join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  private async hydrateRagExtraArticles(
    ragChunks: RagGroundingChunk[],
    articles: SourceArticleItem[],
    effectiveUseRag: boolean,
  ): Promise<{
    combinedArticles: SourceArticleItem[];
    extraArticles: SourceArticleItem[];
  }> {
    const extraSlugs = extractRagCandidateArticleSlugs(ragChunks);
    if (
      !effectiveUseRag ||
      extraSlugs.length === 0 ||
      !this.prisma.article?.findMany
    ) {
      return { combinedArticles: articles, extraArticles: [] };
    }
    const fetched = await this.prisma.article.findMany({
      where: { slug: { in: extraSlugs }, status: ContentStatus.PUBLISHED },
      take: 4,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        dateText: true,
        coverImageUrl: true,
        contentBlocks: true,
      },
    });
    const existingIds = new Set(articles.map((a) => a.id));
    const extraArticles = fetched.filter((f) => !existingIds.has(f.id));
    return {
      combinedArticles: [...articles, ...extraArticles],
      extraArticles,
    };
  }

  private async callGeminiWithGrounding(
    prompt: string | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    dto: GenerateMindmapDto | undefined,
    effectiveUseRag: boolean,
    strictSourceMode: boolean,
  ): Promise<GeminiMindmapCallResult | null> {
    const autoDetect = Boolean(dto?.autoDetectStructure);
    const useGoogleSearch = Boolean(dto?.useGoogleSearch);
    const detailLevel = dto?.detailLevel ?? MindmapDetailLevel.DETAILED;
    const ragCorpus = effectiveUseRag
      ? appConfig.google_cloud_rag_corpus?.trim()
      : '';
    const baseSystemPrompt = buildAiSystemPrompt(
      structure,
      autoDetect,
      detailLevel,
    );
    const systemPrompt = strictSourceMode
      ? `${baseSystemPrompt}\n${MINDMAP_STRICT_SOURCE_DIRECTIVE}`
      : baseSystemPrompt;
    const userPrompt = this.buildPromptContext(
      prompt,
      canvasCtx,
      notes,
      articles,
      lessons,
    );

    if (ragCorpus || useGoogleSearch) {
      const groundedResult = await this.googleAi.generateGroundedJson<{
        title?: unknown;
        periodLabel?: unknown;
        structure?: unknown;
        nodes?: RawGeminiNode[];
        edges?: RawGeminiEdge[];
      }>({
        systemPrompt,
        userPrompt,
        ragCorpus: ragCorpus || undefined,
        enableGoogleSearch: useGoogleSearch,
        disableUngroundedFallback: false,
        temperature: 0.35,
        timeoutMs: MINDMAP_LIMITS.AI_TIMEOUT_MS,
        contextLabel: useGoogleSearch ? 'mindmap-google-search' : 'mindmap-rag',
      });

      if (groundedResult?.data) {
        const ragChunks = groundedResult.groundingChunks ?? [];
        const { combinedArticles, extraArticles } =
          await this.hydrateRagExtraArticles(
            ragChunks,
            articles,
            effectiveUseRag,
          );
        const resolvedStructure = this.resolveEffectiveStructure(
          groundedResult.data.structure,
          structure,
          autoDetect,
          prompt,
        );
        const parsed = this.parseGeminiMindmapResponse(
          groundedResult.data,
          resolvedStructure,
          canvasCtx,
          combinedArticles,
          lessons,
          prompt,
          ragChunks,
        );
        if (parsed) {
          const usedGoogle = Boolean(groundedResult.usedGoogleSearch);
          const webSources = extractCanvasWebSources(ragChunks);
          const webSearchQueries = groundedResult.webSearchQueries ?? [];
          const ragChunkCount = ragChunks.filter((c) => !c.isWeb).length;
          return {
            ...parsed,
            engine: MindmapAiEngine.GEMINI_FLASH,
            combinedArticles,
            extraArticles,
            usedRag: Boolean(groundedResult.usedRag),
            usedGoogleSearch: usedGoogle,
            ragChunkCount,
            webSources,
            webSearchQueries,
          };
        }
      }
    }

    const directResult = await this.googleAi.generateJson<{
      title?: unknown;
      periodLabel?: unknown;
      structure?: unknown;
      nodes?: RawGeminiNode[];
      edges?: RawGeminiEdge[];
    }>({
      systemPrompt,
      userPrompt,
      temperature: 0.35,
      timeoutMs: MINDMAP_LIMITS.AI_TIMEOUT_MS,
      contextLabel: strictSourceMode
        ? 'mindmap-strict-source'
        : 'mindmap-direct',
    });

    if (!directResult) return null;
    const resolvedStructure = this.resolveEffectiveStructure(
      directResult.structure,
      structure,
      autoDetect,
      prompt,
    );
    const parsed = this.parseGeminiMindmapResponse(
      directResult,
      resolvedStructure,
      canvasCtx,
      articles,
      lessons,
      prompt,
    );
    return parsed
      ? {
          ...parsed,
          engine: MindmapAiEngine.GEMINI_FLASH,
          combinedArticles: articles,
          extraArticles: [],
          usedRag: false,
          usedGoogleSearch: false,
          ragChunkCount: 0,
          webSources: [],
          webSearchQueries: [],
        }
      : null;
  }

  private resolveEffectiveStructure(
    rawStructure: unknown,
    fallback: MindmapStructure,
    autoDetect: boolean,
    prompt?: string,
  ): MindmapStructure {
    if (!autoDetect) return fallback;
    const valid = Object.values(MindmapStructure) as string[];
    if (typeof rawStructure === 'string' && valid.includes(rawStructure)) {
      return rawStructure as MindmapStructure;
    }
    return detectHeuristicStructure(prompt);
  }

  private parseGeminiMindmapResponse(
    parsed:
      | {
          title?: unknown;
          periodLabel?: unknown;
          nodes?: RawGeminiNode[];
          edges?: RawGeminiEdge[];
        }
      | null
      | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    prompt?: string,
    groundingChunks?: RagGroundingChunk[],
  ): {
    title: string;
    periodLabel?: string;
    graph: MindmapGraphData;
  } | null {
    if (!parsed || typeof parsed !== 'object') return null;
    const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    const aiNodes: MindmapNodeData[] = rawNodes
      .map((n, i) => mapRawGeminiNode(n, i, articles))
      .filter((n) => n.title.length > 0);
    if (aiNodes.length === 0) return null;

    attachRootArticleFallback(aiNodes, articles);
    attachGroundingWebUrls(aiNodes, groundingChunks);

    const aiNodeIds = new Set(aiNodes.map((n) => n.id));
    const aiEdges: MindmapEdgeData[] = (
      Array.isArray(parsed.edges) ? parsed.edges : []
    )
      .map((e, i) => ({
        id: typeof e.id === 'string' && e.id ? e.id : `e-${i}`,
        fromId: typeof e.fromId === 'string' ? e.fromId : '',
        toId: typeof e.toId === 'string' ? e.toId : '',
        label: typeof e.label === 'string' ? e.label.slice(0, 40) : undefined,
      }))
      .filter((e) => aiNodeIds.has(e.fromId) && aiNodeIds.has(e.toId));

    const { nodes, edges } = mergePreservingExistingGraph(
      canvasCtx,
      aiNodes,
      aiEdges,
    );
    const title = resolveMindmapTitleFromParsed(
      parsed.title,
      canvasCtx,
      nodes,
      articles,
      lessons,
      prompt,
    );
    const periodLabel =
      typeof parsed.periodLabel === 'string' && parsed.periodLabel.trim()
        ? parsed.periodLabel.trim().slice(0, MINDMAP_LIMITS.MAX_PERIOD_LENGTH)
        : undefined;

    return {
      title,
      periodLabel,
      graph: {
        nodes,
        edges,
        structure,
        mapTheme: MindmapMapTheme.HISGO_HERITAGE,
        balancedBranches: true,
      },
    };
  }

  private buildHeuristicGraph(
    prompt: string | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[] = [],
  ): {
    title: string;
    periodLabel?: string;
    graph: MindmapGraphData;
  } {
    const firstSentence = prompt ? extractCleanRootTitle(prompt) : '';
    const rootTitle = resolveHeuristicRootTitle(
      canvasCtx,
      firstSentence,
      articles,
      lessons,
    );
    const periodLabel = articles[0]?.dateText ?? undefined;
    const primaryArticle = articles[0];
    const aiNodes: MindmapNodeData[] = [
      {
        id: 'n-root',
        x: 420,
        y: 240,
        title: rootTitle,
        badge: periodLabel || 'Chủ đề trung tâm',
        dateLabel: periodLabel,
        note: prompt ? prompt.slice(0, 280) : undefined,
        color: MindmapBranchColor.CRIMSON,
        imageUrl: primaryArticle?.coverImageUrl ?? undefined,
        articleRef: primaryArticle
          ? toMindmapArticleRef(primaryArticle)
          : undefined,
      },
    ];
    const aiEdges: MindmapEdgeData[] = [];

    const isExpandedChild =
      !canvasCtx.isBlankDefault && canvasCtx.focusNodeId !== canvasCtx.rootId;
    const attachParentId = isExpandedChild ? canvasCtx.focusNodeId : 'n-root';
    const focusNode = isExpandedChild
      ? canvasCtx.nodes.find((n) => n.id === attachParentId)
      : undefined;
    if (focusNode) aiNodes.push(focusNode);

    if (prompt) {
      appendPromptStructuredBranches(
        aiNodes,
        aiEdges,
        prompt,
        firstSentence || rootTitle,
        attachParentId,
        articles,
      );
    }
    if (articles.length > 0) appendArticleBranches(aiNodes, aiEdges, articles);
    if (lessons.length > 0) appendLessonBranches(aiNodes, aiEdges, lessons);
    if (notes.length > 0) {
      appendNoteBranches(aiNodes, aiEdges, notes);
    }

    const { nodes, edges } = mergePreservingExistingGraph(
      canvasCtx,
      aiNodes,
      aiEdges,
    );

    return {
      title: rootTitle.slice(0, MINDMAP_LIMITS.MAX_TITLE_LENGTH),
      periodLabel,
      graph: {
        nodes,
        edges,
        structure,
        mapTheme: MindmapMapTheme.HISGO_HERITAGE,
        balancedBranches: true,
      },
    };
  }
}
