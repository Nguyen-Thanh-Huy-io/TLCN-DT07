export interface TimelineValidationNodeInput {
  readonly key: string;
  readonly title: string;
  readonly dateText?: string | null;
  readonly year: number | null;
  readonly month: number | null;
  readonly day: number | null;
  readonly endYear: number | null;
  readonly imageUrl: string | null;
}

export interface TimelineNodeFieldErrors {
  title?: string;
  year?: string;
  endYear?: string;
  month?: string;
  day?: string;
  imageUrl?: string;
}

export interface TimelineNodeValidation {
  readonly errors: TimelineNodeFieldErrors;
  readonly publishDateError: string | null;
  readonly warnings: string[];
  readonly hasErrors: boolean;
  readonly hasOrderWarning: boolean;
}

export interface TimelineEditorValidationInput {
  readonly title: string;
  readonly slug: string;
  readonly topic: { id: string; name: string } | null;
  readonly nodes: readonly TimelineValidationNodeInput[];
}

export interface TimelineEditorValidationResult {
  readonly titleError: string | null;
  readonly slugError: string | null;
  readonly publishTopicError: string | null;
  readonly publishNodeDateErrors: string[];
  readonly nodesByKey: Record<string, TimelineNodeValidation>;
  readonly blockingErrors: string[];
  readonly blockingNodeErrorsCount: number;
  readonly warningsCount: number;
  readonly hasBlockingErrors: boolean;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_URL_PATTERN = /^(https?:\/\/|\/)/i;
const DAYS_IN_MONTH: readonly number[] = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

export const TIMELINE_VALIDATION_MESSAGES = {
  TITLE_REQUIRED: 'Dòng thời gian cần có tiêu đề.',
  SLUG_INVALID: 'Đường dẫn chỉ gồm chữ thường, số và dấu gạch ngang.',
  PUBLISH_TOPIC_REQUIRED:
    'Cần gắn Chủ đề / Thời kỳ lịch sử trước khi xuất bản.',
  PUBLISH_NODE_DATE_REQUIRED:
    'Mốc cần có ít nhất Năm hoặc Nhãn niên đại trước khi gửi duyệt.',
  NODE_TITLE_REQUIRED: 'Mốc chưa có tiêu đề.',
  YEAR_ZERO: 'Quy ước TCN/SCN không có năm 0.',
  END_YEAR_REQUIRES_START_YEAR:
    "Cần nhập 'Năm' bắt đầu khi đã nhập 'Đến năm'.",
  MONTH_INVALID: 'Tháng phải là số nguyên từ 1 đến 12.',
  DAY_INVALID: 'Ngày phải là số nguyên từ 1 đến 31.',
  DATE_PART_REQUIRES_YEAR: 'Cần nhập Năm trước khi nhập Tháng/Ngày.',
  DAY_REQUIRES_MONTH: 'Cần nhập Tháng trước khi nhập Ngày.',
  IMAGE_URL_INVALID:
    'URL ảnh minh họa không hợp lệ (cần bắt đầu bằng https:// hoặc /).',
} as const;

export function formatTimelineYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} TCN` : String(year);
}

function isLeapYear(year: number | null): boolean {
  if (year === null || year <= 0) return true;
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getMaxDaysInMonth(month: number, year: number | null): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH[month - 1] ?? 31;
}

function formatYearSpan(year: number, endYear: number | null): string {
  if (endYear === null || endYear === year) {
    return formatTimelineYear(year);
  }
  return `${formatTimelineYear(year)} – ${formatTimelineYear(endYear)}`;
}

function compareDateTuple(
  a: TimelineValidationNodeInput,
  b: TimelineValidationNodeInput,
): number {
  const yearDiff = (a.year ?? 0) - (b.year ?? 0);
  if (yearDiff !== 0) return yearDiff;
  const monthDiff = (a.month ?? 0) - (b.month ?? 0);
  if (monthDiff !== 0) return monthDiff;
  return (a.day ?? 0) - (b.day ?? 0);
}

function validateNodeYears(
  year: number | null,
  endYear: number | null,
  errors: TimelineNodeFieldErrors,
): void {
  if (year === 0) {
    errors.year = TIMELINE_VALIDATION_MESSAGES.YEAR_ZERO;
  }

  if (endYear === 0) {
    errors.endYear = TIMELINE_VALIDATION_MESSAGES.YEAR_ZERO;
  } else if (endYear !== null && year === null) {
    errors.endYear = TIMELINE_VALIDATION_MESSAGES.END_YEAR_REQUIRES_START_YEAR;
  } else if (year !== null && endYear !== null && year !== 0 && endYear < year) {
    errors.endYear = `Năm kết thúc (${formatTimelineYear(endYear)}) không được nhỏ hơn năm bắt đầu (${formatTimelineYear(year)}).`;
  }
}

function validateNodeMonthDay(
  year: number | null,
  month: number | null,
  day: number | null,
  errors: TimelineNodeFieldErrors,
): void {
  const hasValidMonthRange =
    month !== null && Number.isInteger(month) && month >= 1 && month <= 12;
  const hasValidDayRange =
    day !== null && Number.isInteger(day) && day >= 1 && day <= 31;

  if (month !== null && !hasValidMonthRange) {
    errors.month = TIMELINE_VALIDATION_MESSAGES.MONTH_INVALID;
  }
  if (day !== null && !hasValidDayRange) {
    errors.day = TIMELINE_VALIDATION_MESSAGES.DAY_INVALID;
  }
  if ((month !== null || day !== null) && year === null) {
    errors.year = errors.year ?? TIMELINE_VALIDATION_MESSAGES.DATE_PART_REQUIRES_YEAR;
  }
  if (day !== null && month === null) {
    errors.day = errors.day ?? TIMELINE_VALIDATION_MESSAGES.DAY_REQUIRES_MONTH;
    return;
  }
  if (hasValidMonthRange && hasValidDayRange && month !== null && day !== null) {
    const maxDays = getMaxDaysInMonth(month, year);
    if (day > maxDays) {
      errors.day = `Tháng ${month} không có ngày ${day}.`;
    }
  }
}

function validateSingleNode(
  node: TimelineValidationNodeInput,
): TimelineNodeFieldErrors {
  const errors: TimelineNodeFieldErrors = {};
  const year = node.year ?? null;
  const endYear = node.endYear ?? null;
  const month = node.month ?? null;
  const day = node.day ?? null;

  if (!node.title.trim()) {
    errors.title = TIMELINE_VALIDATION_MESSAGES.NODE_TITLE_REQUIRED;
  }

  validateNodeYears(year, endYear, errors);
  validateNodeMonthDay(year, month, day, errors);

  const trimmedImageUrl = node.imageUrl?.trim() ?? '';
  if (trimmedImageUrl && !IMAGE_URL_PATTERN.test(trimmedImageUrl)) {
    errors.imageUrl = TIMELINE_VALIDATION_MESSAGES.IMAGE_URL_INVALID;
  }

  return errors;
}

function hasDistinctMonthOrDay(
  a: TimelineValidationNodeInput,
  b: TimelineValidationNodeInput,
): boolean {
  const aMonth = a.month ?? null;
  const bMonth = b.month ?? null;
  if (aMonth === null || bMonth === null) return false;
  if (aMonth !== bMonth) return true;
  const aDay = a.day ?? null;
  const bDay = b.day ?? null;
  return aDay !== null && bDay !== null && aDay !== bDay;
}

function addWarning(
  warningsByKey: Map<string, string[]>,
  key: string,
  message: string,
): void {
  const list = warningsByKey.get(key);
  if (list) list.push(message);
  else warningsByKey.set(key, [message]);
}

interface SameYearGroup {
  readonly yearLabel: string;
  readonly peerIndices: number[];
}

interface OverlapPeer {
  readonly index: number;
  readonly label: string;
}

function recordSameYearPeer(
  map: Map<string, SameYearGroup>,
  key: string,
  yearLabel: string,
  peerIndex: number,
): void {
  const existing = map.get(key);
  if (existing) {
    existing.peerIndices.push(peerIndex);
  } else {
    map.set(key, { yearLabel, peerIndices: [peerIndex] });
  }
}

function recordOverlapPeer(
  map: Map<string, OverlapPeer[]>,
  key: string,
  peer: OverlapPeer,
): void {
  const existing = map.get(key);
  if (existing) {
    existing.push(peer);
  } else {
    map.set(key, [peer]);
  }
}

function formatPeerList(indices: readonly number[]): string {
  const preview = indices
    .slice(0, 3)
    .map((idx) => `#${idx + 1}`)
    .join(', ');
  const extraCount = indices.length - 3;
  return extraCount > 0 ? `${preview} và ${extraCount} mốc khác` : preview;
}

function formatSameYearWarning(group: SameYearGroup): string {
  if (group.peerIndices.length === 1) {
    return `Cùng mốc năm (${group.yearLabel}) với Mốc #${group.peerIndices[0] + 1} — bạn có thể gắn nhiều bài viết vào cùng một mốc hoặc giữ tách 2 mốc riêng nếu cần.`;
  }
  return `Cùng mốc năm (${group.yearLabel}) với ${group.peerIndices.length} mốc khác (${formatPeerList(group.peerIndices)}) — hãy điền thêm Tháng/Ngày để phân biệt hoặc gộp bài viết vào chung mốc.`;
}

function formatOverlapWarning(peers: readonly OverlapPeer[]): string {
  if (peers.length === 1) {
    return `Khoảng thời gian giao nhau với Mốc #${peers[0].index + 1} (${peers[0].label}). Nếu đây là 2 sự kiện diễn ra song song trong lịch sử, bạn vẫn có thể lưu bình thường.`;
  }
  const peerIndices = peers.map((p) => p.index);
  return `Khoảng thời gian giao nhau với ${peers.length} mốc (${formatPeerList(peerIndices)}). Nếu đây là các sự kiện diễn ra song song trong lịch sử, bạn vẫn có thể lưu bình thường.`;
}

function evaluateNodePair(
  a: TimelineValidationNodeInput,
  i: number,
  b: TimelineValidationNodeInput,
  j: number,
  sameYearMap: Map<string, SameYearGroup>,
  overlapMap: Map<string, OverlapPeer[]>,
): void {
  const aYear = a.year ?? null;
  const bYear = b.year ?? null;
  if (aYear === null || bYear === null) return;

  const aEndYear = a.endYear ?? null;
  const bEndYear = b.endYear ?? null;

  if (aEndYear === null && bEndYear === null) {
    if (aYear === bYear && !hasDistinctMonthOrDay(a, b)) {
      const yearLabel = formatTimelineYear(aYear);
      recordSameYearPeer(sameYearMap, a.key, yearLabel, j);
      recordSameYearPeer(sameYearMap, b.key, yearLabel, i);
    }
    return;
  }

  const spanAEnd = aEndYear ?? aYear;
  const spanBEnd = bEndYear ?? bYear;
  if (aYear <= spanBEnd && bYear <= spanAEnd) {
    const labelA = formatYearSpan(aYear, aEndYear);
    const labelB = formatYearSpan(bYear, bEndYear);
    recordOverlapPeer(overlapMap, a.key, { index: j, label: labelB });
    recordOverlapPeer(overlapMap, b.key, { index: i, label: labelA });
  }
}

function flushCollapsedDateWarnings(
  nodes: readonly TimelineValidationNodeInput[],
  validRangeIndices: readonly number[],
  sameYearMap: Map<string, SameYearGroup>,
  overlapMap: Map<string, OverlapPeer[]>,
  warningsByKey: Map<string, string[]>,
): void {
  for (const idx of validRangeIndices) {
    const key = nodes[idx].key;
    const sameYearGroup = sameYearMap.get(key);
    const overlapPeers = overlapMap.get(key);
    if (sameYearGroup) {
      addWarning(warningsByKey, key, formatSameYearWarning(sameYearGroup));
    } else if (overlapPeers && overlapPeers.length > 0) {
      addWarning(warningsByKey, key, formatOverlapWarning(overlapPeers));
    }
  }
}

function collectRangeWarnings(
  nodes: readonly TimelineValidationNodeInput[],
  validRangeIndices: readonly number[],
  warningsByKey: Map<string, string[]>,
  orderWarningKeys: Set<string>,
): void {
  const sameYearMap = new Map<string, SameYearGroup>();
  const overlapMap = new Map<string, OverlapPeer[]>();

  for (let p = 0; p < validRangeIndices.length; p++) {
    const i = validRangeIndices[p];
    for (let q = p + 1; q < validRangeIndices.length; q++) {
      const j = validRangeIndices[q];
      evaluateNodePair(nodes[i], i, nodes[j], j, sameYearMap, overlapMap);
    }
  }

  flushCollapsedDateWarnings(
    nodes,
    validRangeIndices,
    sameYearMap,
    overlapMap,
    warningsByKey,
  );

  let prevIdx: number | null = null;
  for (const idx of validRangeIndices) {
    const current = nodes[idx];
    if (prevIdx !== null && compareDateTuple(current, nodes[prevIdx]) < 0) {
      orderWarningKeys.add(current.key);
      addWarning(
        warningsByKey,
        current.key,
        `Thời điểm sớm hơn Mốc #${prevIdx + 1} đứng trước — có thể bấm 'Sắp theo năm' để xếp lại đúng trình tự.`,
      );
    }
    prevIdx = idx;
  }
}

/**
 * Kiểm tra toàn bộ dữ liệu Timeline Editor theo thời gian thực:
 * - Lỗi nghiêm trọng (errors): chặn Lưu / Gửi duyệt / Xuất bản.
 * - Cảnh báo mềm (warnings): giao khoảng năm hoặc ngược thứ tự, vẫn cho lưu.
 */
export function validateTimelineEditor(
  input: TimelineEditorValidationInput,
): TimelineEditorValidationResult {
  const titleError = input.title.trim()
    ? null
    : TIMELINE_VALIDATION_MESSAGES.TITLE_REQUIRED;
  const trimmedSlug = input.slug.trim();
  const slugError =
    trimmedSlug && !SLUG_PATTERN.test(trimmedSlug)
      ? TIMELINE_VALIDATION_MESSAGES.SLUG_INVALID
      : null;
  const publishTopicError = input.topic
    ? null
    : TIMELINE_VALIDATION_MESSAGES.PUBLISH_TOPIC_REQUIRED;

  const nodeErrorsByKey = new Map<string, TimelineNodeFieldErrors>();
  const validRangeIndices: number[] = [];

  input.nodes.forEach((node, index) => {
    const errors = validateSingleNode(node);
    nodeErrorsByKey.set(node.key, errors);
    if ((node.year ?? null) !== null && !errors.year && !errors.endYear) {
      validRangeIndices.push(index);
    }
  });

  const warningsByKey = new Map<string, string[]>();
  const orderWarningKeys = new Set<string>();
  collectRangeWarnings(
    input.nodes,
    validRangeIndices,
    warningsByKey,
    orderWarningKeys,
  );

  const nodesByKey: Record<string, TimelineNodeValidation> = {};
  const blockingErrors: string[] = [];
  const publishNodeDateErrors: string[] = [];
  if (titleError) blockingErrors.push(titleError);
  if (slugError) blockingErrors.push(slugError);

  let warningsCount = 0;
  let blockingNodeErrorsCount = 0;
  input.nodes.forEach((node, index) => {
    const errors = nodeErrorsByKey.get(node.key) ?? {};
    const warnings = warningsByKey.get(node.key) ?? [];
    const errorMessages = Object.values(errors).filter(
      (msg): msg is string => Boolean(msg),
    );
    const hasDateIdentity =
      (node.year !== null && node.year !== undefined && node.year !== 0) ||
      Boolean(node.dateText?.trim());
    const publishDateError = hasDateIdentity
      ? null
      : TIMELINE_VALIDATION_MESSAGES.PUBLISH_NODE_DATE_REQUIRED;
    if (publishDateError) {
      publishNodeDateErrors.push(`Mốc #${index + 1}: ${publishDateError}`);
    }
    warningsCount += warnings.length;
    blockingNodeErrorsCount += errorMessages.length;
    nodesByKey[node.key] = {
      errors,
      publishDateError,
      warnings,
      hasErrors: errorMessages.length > 0,
      hasOrderWarning: orderWarningKeys.has(node.key),
    };
    for (const message of errorMessages) {
      blockingErrors.push(`Mốc #${index + 1}: ${message}`);
    }
  });

  return {
    titleError,
    slugError,
    publishTopicError,
    publishNodeDateErrors,
    nodesByKey,
    blockingErrors,
    blockingNodeErrorsCount,
    warningsCount,
    hasBlockingErrors: blockingErrors.length > 0,
  };
}
