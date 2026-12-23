export enum PeriodStreamTab {
  MILESTONES = 'moc-bien-nien',
  ARCHIVE = 'kho-tu-lieu',
}

export enum EventStreamViewMode {
  LIST = 'list',
  CARDS = 'cards',
}

export const PERIOD_ARCHIVE_HASH = '#kho-tu-lieu';

const CHRONOLOGICAL_SEGMENT_RE = /(\d{2,}|TCN|thế\s*kỷ|năm)/i;
const VOLUME_PREFIX_ONLY_RE = /^(?:Tập|Phần|Chương|Mục)\s+[\dIVXLCDM]+$/i;
const LEADING_VOLUME_PREFIX_RE = /^(?:Tập|Phần|Chương|Mục)\s+[\dIVXLCDM]+\s*[·•:\-–]\s*/i;

/** Bỏ tiền tố "Tập X · " / "Phần Y -" để tiêu đề Thời kỳ song song gọn và rõ niên đại. */
export function extractConcurrentYearsLabel(timeLabel: string): string {
  const trimmed = timeLabel.trim();
  if (!trimmed) return '';

  if (/[·•]/.test(trimmed)) {
    const segments = trimmed
      .split(/[·•]/)
      .map((part) => part.trim())
      .filter(Boolean);
    const yearSegment = segments.find(
      (part) =>
        CHRONOLOGICAL_SEGMENT_RE.test(part) && !VOLUME_PREFIX_ONLY_RE.test(part),
    );
    if (yearSegment) return yearSegment;
  }

  return trimmed.replace(LEADING_VOLUME_PREFIX_RE, '').trim();
}

/** Xác định tab mặc định (an toàn SSR khi không truyền `hash`). */
export function resolveInitialPeriodStreamTab(
  curatedCount: number,
  archiveCount: number,
  hash?: string,
): PeriodStreamTab {
  if (curatedCount === 0 && archiveCount > 0) {
    return PeriodStreamTab.ARCHIVE;
  }
  if (hash === PERIOD_ARCHIVE_HASH && archiveCount > 0) {
    return PeriodStreamTab.ARCHIVE;
  }
  return PeriodStreamTab.MILESTONES;
}
