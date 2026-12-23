export const MAX_NORMALIZED_DATE_TEXT_LENGTH = 32;

export interface TimelineNodeScheduleInput {
  readonly year: number | null;
  readonly endYear: number | null;
  readonly month: number | null;
  readonly day: number | null;
  readonly dateText: string | null;
}

export interface NormalizedScheduleResult {
  readonly year: number | null;
  readonly endYear: number | null;
  readonly dateText: string | null;
  readonly changed: boolean;
}

const ROMAN_CENTURY_OR_MILLENNIUM_RE =
  /thế\s*k[ỷỉ]\s+[IVXLCDM]+|thiên\s*(?:niên\s*)?k[ỷỉ]\s+[IVXLCDM]+/i;

const SINGLE_YEAR_TEXT_RE =
  /^(?:Năm\s+)?(\d[\d.]*)(?:\s*(TCN|SCN))?$/i;

const RANGE_YEAR_TEXT_RE =
  /^(?:Năm\s+)?(\d[\d.]*)(?:\s*(TCN|SCN))?\s*–\s*(\d[\d.]*)(?:\s*(TCN|SCN))?$/i;

const LEADING_APPROX_YEARS_AGO_RE =
  /^Khoảng\s+(\d[\d.]*\s*–\s*\d[\d.]*\s+năm\s+trước)$/i;

function parseEraSignedYear(digits: string, eraSuffix?: string): number | null {
  const num = Number.parseInt(digits.replace(/\./g, ''), 10);
  if (!Number.isFinite(num)) return null;
  if (eraSuffix && eraSuffix.toUpperCase() === 'TCN') {
    return -num;
  }
  return num;
}

function isRedundantWithNumericFields(
  text: string,
  year: number,
  endYear: number | null,
): boolean {
  const singleMatch = text.match(SINGLE_YEAR_TEXT_RE);
  if (singleMatch && endYear === null) {
    const parsed = parseEraSignedYear(singleMatch[1], singleMatch[2]);
    return parsed === year;
  }

  const rangeMatch = text.match(RANGE_YEAR_TEXT_RE);
  if (rangeMatch && endYear !== null) {
    const sharedSuffix = rangeMatch[2] ?? rangeMatch[4];
    const startParsed = parseEraSignedYear(rangeMatch[1], sharedSuffix);
    const endParsed = parseEraSignedYear(rangeMatch[3], rangeMatch[4]);
    return startParsed === year && endParsed === endYear;
  }

  return false;
}

export function normalizeTimelineDateText(
  rawDateText: string | null | undefined,
  year: number | null,
  endYear: number | null,
  month: number | null,
  day: number | null,
): string | null {
  if (!rawDateText) return null;

  let text = rawDateText
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s+-\s+/g, ' – ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 – $2');

  if (!text) return null;

  const hasDigits = /\d/.test(text);
  const hasRomanEpoch = ROMAN_CENTURY_OR_MILLENNIUM_RE.test(text);
  if (!hasDigits && !hasRomanEpoch && year !== null) {
    return null;
  }

  if (month === null && day === null && year !== null) {
    if (isRedundantWithNumericFields(text, year, endYear)) {
      return null;
    }
  }

  if (text.length > MAX_NORMALIZED_DATE_TEXT_LENGTH) {
    const approxMatch = text.match(LEADING_APPROX_YEARS_AGO_RE);
    if (approxMatch) {
      const shortened = `~${approxMatch[1]}`;
      if (shortened.length <= MAX_NORMALIZED_DATE_TEXT_LENGTH) {
        text = shortened;
      }
    }
    if (text.length > MAX_NORMALIZED_DATE_TEXT_LENGTH && year !== null) {
      return null;
    }
  }

  return text;
}

export function normalizeTimelineNodeSchedule(
  input: TimelineNodeScheduleInput,
): NormalizedScheduleResult {
  const nextEndYear =
    input.year !== null &&
    input.endYear !== null &&
    input.endYear === input.year
      ? null
      : input.endYear;

  const nextDateText = normalizeTimelineDateText(
    input.dateText,
    input.year,
    nextEndYear,
    input.month,
    input.day,
  );

  const originalDateText = input.dateText ?? null;
  const changed =
    nextEndYear !== input.endYear || nextDateText !== originalDateText;

  return {
    year: input.year,
    endYear: nextEndYear,
    dateText: nextDateText,
    changed,
  };
}
