import {
  EXISTING_WORLD_TIMELINE_UPDATES,
  NEW_WORLD_TIMELINE_SPECS,
  WORLD_PARENT_ERA_UPDATES,
  resolveRelocationTargetSlug,
} from './world-structure-58.config';

describe('world-structure-58.config', () => {
  it('defines 4 parent eras, 20 existing timelines, and 33 new timelines totaling 1,325 target nodes without duplicate slugs or displayOrders', () => {
    expect(WORLD_PARENT_ERA_UPDATES).toHaveLength(4);
    expect(EXISTING_WORLD_TIMELINE_UPDATES).toHaveLength(20);
    expect(NEW_WORLD_TIMELINE_SPECS).toHaveLength(33);

    const allContent = [
      ...EXISTING_WORLD_TIMELINE_UPDATES,
      ...NEW_WORLD_TIMELINE_SPECS,
    ];
    expect(allContent).toHaveLength(53);

    const slugs = new Set(allContent.map((t) => t.slug));
    const orders = new Set(allContent.map((t) => t.displayOrder));
    expect(slugs.size).toBe(53);
    expect(orders.size).toBe(53);

    const totalTarget = allContent.reduce((sum, t) => sum + t.targetNodes, 0);
    expect(totalTarget).toBe(1325);
  });

  it('relocates out-of-scope milestones from narrowed existing timelines to the right new timelines', () => {
    expect(
      resolveRelocationTargetSlug('van-minh-trung-hoa-co-trung-dai', {
        title: 'Nhà Đường thành lập năm 618',
        year: 618,
      }),
    ).toBe('trung-quoc-trung-dai');

    expect(
      resolveRelocationTargetSlug('van-minh-an-do-co-trung-dai', {
        title: 'Vương quốc Hồi giáo Delhi',
        year: 1206,
      }),
    ).toBe('an-do-trung-dai');

    expect(
      resolveRelocationTargetSlug('the-chien-thu-nhat-giua-hai-cuoc-chien', {
        title: 'Cách mạng tháng Mười Nga',
        year: 1917,
      }),
    ).toBe('cach-mang-nga-hinh-thanh-lien-xo');

    expect(
      resolveRelocationTargetSlug('the-chien-thu-nhat-giua-hai-cuoc-chien', {
        title: 'Đại suy thoái kinh tế thế giới',
        year: 1929,
      }),
    ).toBe('the-gioi-giua-hai-cuoc-chien-1919-1939');

    expect(
      resolveRelocationTargetSlug('van-minh-luong-ha-can-dong', {
        title: 'Cyrus Đại đế và đế chế Ba Tư',
        year: -539,
      }),
    ).toBe('can-dong-ba-tu-co-dai');

    expect(
      resolveRelocationTargetSlug('giao-luu-dong-tay-a-au-trung-dai', {
        title: 'Thành Cát Tư Hãn thống nhất Mông Cổ',
        year: 1206,
      }),
    ).toBe('de-quoc-mong-co-han-quoc');

    expect(
      resolveRelocationTargetSlug('chien-tranh-lanh-phi-thuc-dan-hoa', {
        title: 'Sứ mệnh Apollo 11 đặt chân lên Mặt Trăng',
        year: 1969,
      }),
    ).toBe('chinh-phuc-vu-tru-khong-gian');

    expect(
      resolveRelocationTargetSlug('van-minh-trung-hoa-co-trung-dai', {
        title: 'Nhà Tần thống nhất Trung Hoa',
        year: -221,
      }),
    ).toBeNull();
  });

  it('keeps #160 and #161 regexes tight so generic history articles do not false-match', () => {
    const intlSpec = NEW_WORLD_TIMELINE_SPECS.find(
      (s) => s.slug === 'lien-hop-quoc-to-chuc-quoc-te',
    );
    const digitalSpec = NEW_WORLD_TIMELINE_SPECS.find(
      (s) => s.slug === 'cach-mang-khkt-ky-nguyen-so',
    );

    expect(intlSpec?.matchPattern.test('Quan hệ ngoại giao quốc tế thời xưa')).toBe(
      false,
    );
    expect(intlSpec?.matchPattern.test('Thành lập Liên Hợp Quốc năm 1945')).toBe(
      true,
    );

    expect(digitalSpec?.matchPattern.test('Hội nghị văn hóa thế kỷ XX')).toBe(
      false,
    );
    expect(
      digitalSpec?.matchPattern.test('Sự bùng nổ của Internet và World Wide Web'),
    ).toBe(true);
  });
});
