import { BadRequestException } from '@nestjs/common';
import { normalizeArticleMetadata } from './article-metadata';

describe('normalizeArticleMetadata', () => {
  it('trả null khi không có dữ liệu hoặc toàn giá trị rỗng', () => {
    expect(normalizeArticleMetadata(undefined)).toBeNull();
    expect(normalizeArticleMetadata(null)).toBeNull();
    expect(normalizeArticleMetadata({})).toBeNull();
    expect(
      normalizeArticleMetadata({
        aliases: ['  '],
        sources: [''],
      }),
    ).toBeNull();
  });

  it('cắt khoảng trắng, bỏ trùng, bỏ giá trị rỗng cho aliases và sources', () => {
    expect(
      normalizeArticleMetadata({
        aliases: [' Trần Quốc Tuấn ', 'Trần Quốc Tuấn', ''],
        sources: [' Đại Việt sử ký toàn thư ', 'Đại Việt sử ký toàn thư', ' '],
        unknownField: ' bị bỏ qua ',
      }),
    ).toEqual({
      aliases: ['Trần Quốc Tuấn'],
      sources: ['Đại Việt sử ký toàn thư'],
    });
  });

  it('bỏ các nhánh cũ đã gỡ khỏi hồ sơ (person, site, event, era, region)', () => {
    expect(
      normalizeArticleMetadata({
        era: 'MEDIEVAL',
        region: 'VIETNAM',
        person: { roles: ['Tướng lĩnh'], hometown: 'Nam Định' },
        site: { siteType: 'BATTLEFIELD', preservation: 'ARCHAEOLOGICAL_RUIN' },
        event: { dateNote: 'x', cause: 'y' },
      }),
    ).toBeNull();
  });

  it('từ chối khi metadata không phải object', () => {
    expect(() => normalizeArticleMetadata('invalid')).toThrow(
      BadRequestException,
    );
    expect(() => normalizeArticleMetadata(['a'])).toThrow(BadRequestException);
  });
});
