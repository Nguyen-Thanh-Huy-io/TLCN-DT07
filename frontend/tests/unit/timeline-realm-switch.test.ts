import { describe, expect, it } from 'vitest';
import {
  formatRealmSwitchLabel,
  isLocalHistoryRealm,
  resolveInitialRealmId,
} from '@/components/timeline/TimelineRealmSwitch';
import type { Era } from '@/components/timeline/sk-adapter';

function makeEra(id: string, slug: string, title: string): Era {
  return {
    id,
    slug,
    title,
    periodLabel: '',
    overview: '',
    subEras: [],
  };
}

describe('TimelineRealmSwitch labels & scope aliases', () => {
  const vnEra = makeEra('era-vn', 'lich-su-viet-nam', 'Lịch sử Việt Nam');
  const worldEra = makeEra(
    'era-world',
    'lich-su-the-gioi',
    'Lịch sử & Văn minh Thế giới',
  );
  const localEra = makeEra(
    'era-local',
    'lich-su-dia-phuong',
    'Lịch sử Địa phương Việt Nam',
  );
  const militaryEra = makeEra(
    'era-mil',
    'lich-su-quan-su-viet-nam',
    'Lịch sử Quân sự Việt Nam',
  );

  it('distinguishes Vietnam, World, Local and arbitrary future roots without forcing Vietnam label', () => {
    expect(isLocalHistoryRealm(localEra)).toBe(true);
    expect(isLocalHistoryRealm(vnEra)).toBe(false);
    expect(formatRealmSwitchLabel(vnEra)).toBe('Lịch sử Việt Nam');
    expect(formatRealmSwitchLabel(worldEra)).toBe('Lịch sử Thế giới');
    expect(formatRealmSwitchLabel(localEra)).toBe('Lịch sử Địa phương');
    expect(formatRealmSwitchLabel(militaryEra)).toBe('Lịch sử Quân sự Việt Nam');
  });

  it('resolves scope aliases accurately across 3 realms', () => {
    const realms = [vnEra, worldEra, localEra];
    expect(resolveInitialRealmId(realms, 'viet-nam', null)).toBe('era-vn');
    expect(resolveInitialRealmId(realms, 'the-gioi', null)).toBe('era-world');
    expect(resolveInitialRealmId(realms, 'dia-phuong', null)).toBe('era-local');
    expect(resolveInitialRealmId(realms, 'local', null)).toBe('era-local');
  });
});
