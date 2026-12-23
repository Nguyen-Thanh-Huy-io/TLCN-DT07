import { normalizeTimelineNodeSchedule } from './timeline-date-normalizer.util';

describe('timeline-date-normalizer.util', () => {
  it('clears redundant endYear when equal to year', () => {
    const result = normalizeTimelineNodeSchedule({
      year: 1805,
      endYear: 1805,
      month: null,
      day: null,
      dateText: null,
    });
    expect(result.endYear).toBeNull();
    expect(result.changed).toBe(true);
  });

  it('clears redundant ASCII-dash dateText matching year/endYear and upgrades rich labels to en-dash', () => {
    expect(
      normalizeTimelineNodeSchedule({
        year: 1624,
        endYear: 1660,
        month: null,
        day: null,
        dateText: '1624 - 1660',
      }),
    ).toEqual({ year: 1624, endYear: 1660, dateText: null, changed: true });

    expect(
      normalizeTimelineNodeSchedule({
        year: 42,
        endYear: 43,
        month: null,
        day: null,
        dateText: 'Năm 42 - 43 SCN',
      }),
    ).toEqual({ year: 42, endYear: 43, dateText: null, changed: true });

    expect(
      normalizeTimelineNodeSchedule({
        year: 1287,
        endYear: 1288,
        month: null,
        day: null,
        dateText: 'Đông 1287 - Xuân 1288',
      }),
    ).toEqual({
      year: 1287,
      endYear: 1288,
      dateText: 'Đông 1287 – Xuân 1288',
      changed: true,
    });
  });

  it('clears generic non-numeric labels when numeric year exists', () => {
    for (const label of [
      'Cổ đại',
      'Thời kỳ nguyên thủy',
      'Trước thời Hammurabi',
      'Thời Tần - Hán',
    ]) {
      const result = normalizeTimelineNodeSchedule({
        year: -2000,
        endYear: null,
        month: null,
        day: null,
        dateText: label,
      });
      expect(result.dateText).toBeNull();
    }
  });

  it('shortens long "Khoảng ... năm trước" labels and clears other overly long labels', () => {
    expect(
      normalizeTimelineNodeSchedule({
        year: -500000,
        endYear: -400000,
        month: null,
        day: null,
        dateText: 'Khoảng 500.000 – 400.000 năm trước',
      }).dateText,
    ).toBe('~500.000 – 400.000 năm trước');

    expect(
      normalizeTimelineNodeSchedule({
        year: -1000000,
        endYear: -125000,
        month: null,
        day: null,
        dateText: 'khoảng 1.000.000 đến 125.000 trước Công nguyên',
      }).dateText,
    ).toBeNull();
  });

  it('preserves concise meaningful date labels', () => {
    expect(
      normalizeTimelineNodeSchedule({
        year: 1945,
        endYear: null,
        month: 8,
        day: null,
        dateText: 'Tháng 8/1945',
      }),
    ).toEqual({
      year: 1945,
      endYear: null,
      dateText: 'Tháng 8/1945',
      changed: false,
    });

    expect(
      normalizeTimelineNodeSchedule({
        year: -700,
        endYear: -258,
        month: null,
        day: null,
        dateText: 'Thế kỷ VII – III TCN',
      }),
    ).toEqual({
      year: -700,
      endYear: -258,
      dateText: 'Thế kỷ VII – III TCN',
      changed: false,
    });
  });

  it('is idempotent on a second pass', () => {
    const first = normalizeTimelineNodeSchedule({
      year: 1945,
      endYear: 1945,
      month: null,
      day: null,
      dateText: '1945',
    });
    const second = normalizeTimelineNodeSchedule({
      year: first.year,
      endYear: first.endYear,
      month: null,
      day: null,
      dateText: first.dateText,
    });
    expect(second.changed).toBe(false);
  });
});
