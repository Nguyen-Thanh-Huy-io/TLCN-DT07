import {
  extractHeadingsFromBlocks,
  extractPlainTextFromBlocks,
} from '../../ai-sources/ai-source-text.util';
import { QUERY_REWRITE_LIMITS } from '../../ai-sources/rag-query-rewrite';
import { GenerateMindmapDto, MindmapDetailLevel } from '../dto/mindmap.dto';
import {
  MINDMAP_LIMITS,
  MindmapAiEngine,
  MindmapStructure,
} from '../mindmap.constant';
import { formatArticleIndexCode } from './mindmap-ai-grounding.helper';
import {
  isolateBranchContext,
  type ExistingCanvasContext,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
} from './mindmap-ai-merge.helper';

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
   - DẪN CHỨNG & GẮN NGUỒN CHỈ MỤC: Các bài viết tham khảo trong hệ thống được đánh mã [A1], [A2], ... Ở MỖI node, nếu nội dung nhánh đó lấy căn cứ trực tiếp từ bài viết nào, hãy khai báo trường "sourceIndices": ["A1"] (chọn tối đa 1–2 mã CÓ THẬT trong danh sách [BÀI VIẾT THAM KHẢO TRONG HỆ THỐNG]; tuyệt đối không tự bịa mã không tồn tại, để [] nếu không có bài viết phù hợp).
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
      "color": "CRIMSON|GOLD|TEAL|INDIGO|STONE",
      "sourceIndices": ["A1"]
    }
  ],
  "edges": [
    { "id": "e-1", "fromId": "n-root", "toId": "n-1", "label": "..." }
  ]
}`;
}

export function buildMindmapPromptContext(
  prompt: string | undefined,
  canvas: ExistingCanvasContext,
  notes: SourceNoteItem[],
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
  expandSelected: boolean,
): string {
  const canvasCtx = expandSelected ? isolateBranchContext(canvas) : canvas;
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
            entityLabel: n.entityLabel,
            dateLabel: n.dateLabel,
            note: expandSelected
              ? n.note?.slice(
                  0,
                  n.id === canvasCtx.focusNodeId
                    ? QUERY_REWRITE_LIMITS.NOTE_CHARS
                    : MINDMAP_LIMITS.MAX_PARENT_CONTEXT,
                )
              : n.note,
            color: n.color,
          })),
        )}`,
        `Các Edges hiện có: ${JSON.stringify(
          canvasCtx.edges.map((e) => ({
            id: e.id,
            fromId: e.fromId,
            toId: e.toId,
            label: e.label,
            relationLabel: e.relationLabel,
            relationNote: e.relationNote,
          })),
        )}`,
      ].join('\n')
    : '';

  const noteLines = notes.map(
    (n, i) =>
      `[Ghi chú #${i + 1}] ${n.title || ''} | ${n.highlightText || ''} | ${n.content}`,
  );
  const articleLines = articles.map((a, i) => {
    const code = formatArticleIndexCode(i);
    const headings = extractHeadingsFromBlocks(a.contentBlocks, 5).join('; ');
    const excerpt = extractPlainTextFromBlocks(a.contentBlocks, 1200);
    return `[${code}] ${a.title} (${a.dateText || ''}) — ${a.summary || ''} — Các mục: ${headings}${excerpt ? ` — Nội dung: ${excerpt}` : ''}`;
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

export function addBranchInstruction(
  prompt: string,
  canvas: ExistingCanvasContext,
  dto?: GenerateMindmapDto,
): string {
  if (!dto?.applyMode && dto?.maxBranches === undefined) return prompt;
  const limit = dto?.maxBranches ?? MINDMAP_LIMITS.DEFAULT_AI_BRANCHES;
  const instruction = canvas.isBlankDefault
    ? `Tối đa ${limit} nhánh chính dưới gốc, mỗi nhánh chính tối đa ${MINDMAP_LIMITS.MAX_AI_CHILDREN_PER_BRANCH} nhánh con. Không sinh tầng thứ ba.`
    : `Tối đa ${limit} nhánh con trực tiếp dưới nút đã chọn. Không sinh thêm tầng và không sửa các nút hiện có.`;
  return `${prompt}\n${instruction}`;
}

export interface MindmapPipelineStepInput {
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
  if (input.isBranchExpansion) {
    return `Bổ sung ${input.nodeCount} nút con và ${input.edgeCount} đường nối vào nút đang chọn.`;
  }
  const structureLabel = input.autoDetectStructure
    ? `tự động chọn ${input.structure}`
    : input.structure;
  const webPart =
    input.webSourceCount > 0 ? ` và ${input.webSourceCount} nguồn web` : '';
  return `Cấu trúc hóa sơ đồ ${structureLabel} (${input.nodeCount} nút, ${input.edgeCount} liên kết), gắn ${input.citationCount} nguồn nội bộ${webPart}.`;
}

export function buildMindmapPipelineSteps(
  input: MindmapPipelineStepInput,
): string[] {
  return [
    buildInputPipelineStep(input),
    buildGroundingPipelineStep(input),
    buildStructurePipelineStep(input),
  ];
}
