import { ClassConstructor, plainToInstance } from 'class-transformer';
import { IsOptional, validate } from 'class-validator';
import { UpdateMyProfileDto } from '../../auth/dto/account.dto';
import { CreateArticleDto } from '../../article/dto/article.dto';
import {
  CreateBlogPostDto,
  UpdateBlogPostDto,
} from '../../blog/dto/blog-post.dto';
import { UpdateCommunityProfileDto } from '../../blog/dto/interact.dto';
import { CreateLearningPathDto } from '../../learning-path/dto/create-learning-path.dto';
import { CreateLessonDto } from '../../lesson/dto/create-lesson.dto';
import { TimelineMapPinMetadataDto } from '../../timeline/dto/timeline-map-pin.dto';
import {
  CreateTimelineDto,
  TimelineNodeInputDto,
} from '../../timeline/dto/timeline.dto';
import { CreateTopicDto } from '../../topic/dto/create-topic.dto';
import { UpdateUserDto } from '../../user/dto/update-user.dto';
import { IsSafeUrl, isSafeUrlValue } from './is-safe-url.validator';

const buildUrl = (scheme: 'http' | 'https', host: string, path: string) =>
  [`${scheme}:/`, host, path].join('/');

const VALID_HTTPS_URL = buildUrl('https', 'example.com', 'images/cover.jpg');
const VALID_HTTP_URL = buildUrl('http', 'example.com', 'uploads/avatar.png');
const VALID_LOCAL_PATH = '/avatars/avt-01.svg';

const INVALID_URLS = [
  'javascript:alert(1)',
  'JAVASCRIPT:alert(1)',
  'data:image/svg+xml,<svg onload=alert(1)>',
  'vbscript:msgbox(1)',
  ['ftp:/', 'example.com', 'file.png'].join('/'),
  ['file://', '', 'etc/passwd'].join('/'),
  '//evil.com/payload.png',
  '///evil.com/payload.png',
  '/\\evil.com/payload.png',
  '\\evil.com/payload.png',
  'relative/path/image.png',
  `${VALID_HTTPS_URL}\n`,
  `java\tscript:alert(1)`,
  `\u0000${VALID_LOCAL_PATH}`,
  `${VALID_LOCAL_PATH}\u007f`,
];

class StrictUrlDto {
  @IsSafeUrl()
  url!: string;
}

class OptionalUrlDto {
  @IsOptional()
  @IsSafeUrl({ allowEmpty: true })
  url?: string | null;
}

describe('isSafeUrlValue', () => {
  it.each([VALID_HTTPS_URL, VALID_HTTP_URL, VALID_LOCAL_PATH, '/'])(
    'chấp nhận URL hợp lệ: %s',
    (url) => {
      expect(isSafeUrlValue(url)).toBe(true);
    },
  );

  it.each([...INVALID_URLS, '', '   ', null, undefined, 123, {}])(
    'từ chối giá trị không an toàn: %p',
    (value) => {
      expect(isSafeUrlValue(value)).toBe(false);
    },
  );
});

describe('@IsSafeUrl decorator', () => {
  it('chấp nhận https, http và relative path hợp lệ', async () => {
    for (const url of [VALID_HTTPS_URL, VALID_HTTP_URL, VALID_LOCAL_PATH]) {
      const errors = await validate(plainToInstance(StrictUrlDto, { url }));
      expect(errors).toHaveLength(0);
    }
  });

  it('từ chối mọi scheme nguy hiểm, protocol-relative, backslash và control char', async () => {
    for (const url of INVALID_URLS) {
      const errors = await validate(plainToInstance(StrictUrlDto, { url }));
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].constraints?.isSafeUrl).toBeDefined();
    }
  });

  it('từ chối chuỗi rỗng khi allowEmpty mặc định là false', async () => {
    const errors = await validate(plainToInstance(StrictUrlDto, { url: '' }));
    expect(errors.length).toBeGreaterThan(0);
  });

  it('cho phép chuỗi rỗng, undefined và null khi dùng @IsOptional + allowEmpty', async () => {
    for (const url of ['', '   ', undefined, null]) {
      const errors = await validate(plainToInstance(OptionalUrlDto, { url }));
      expect(errors).toHaveLength(0);
    }
  });

  it('từ chối control char ngay cả khi allowEmpty = true', async () => {
    const errors = await validate(
      plainToInstance(OptionalUrlDto, { url: '\n' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  const dtoCases: [
    string,
    ClassConstructor<object>,
    string,
    Record<string, unknown>,
  ][] = [
    [
      'UpdateCommunityProfileDto.avatarUrl',
      UpdateCommunityProfileDto,
      'avatarUrl',
      {},
    ],
    [
      'CreateBlogPostDto.coverImageUrl',
      CreateBlogPostDto,
      'coverImageUrl',
      { title: 'Tiêu đề' },
    ],
    ['UpdateBlogPostDto.coverImageUrl', UpdateBlogPostDto, 'coverImageUrl', {}],
    [
      'CreateArticleDto.coverImageUrl',
      CreateArticleDto,
      'coverImageUrl',
      { title: 'Tiêu đề' },
    ],
    [
      'CreateTopicDto.coverImageUrl',
      CreateTopicDto,
      'coverImageUrl',
      { name: 'Chủ đề' },
    ],
    [
      'TimelineNodeInputDto.imageUrl',
      TimelineNodeInputDto,
      'imageUrl',
      { title: 'Mốc' },
    ],
    [
      'CreateTimelineDto.coverImageUrl',
      CreateTimelineDto,
      'coverImageUrl',
      { title: 'Dòng thời gian' },
    ],
    [
      'TimelineMapPinMetadataDto.sourceUrl',
      TimelineMapPinMetadataDto,
      'sourceUrl',
      {},
    ],
    [
      'CreateLessonDto.thumbnailUrl',
      CreateLessonDto,
      'thumbnailUrl',
      { title: 'Bài học', topicId: '123e4567-e89b-42d3-a456-426614174000' },
    ],
    [
      'CreateLearningPathDto.coverImageUrl',
      CreateLearningPathDto,
      'coverImageUrl',
      { title: 'Lộ trình' },
    ],
    ['UpdateUserDto.avatarUrl', UpdateUserDto, 'avatarUrl', {}],
    ['UpdateMyProfileDto.avatarUrl', UpdateMyProfileDto, 'avatarUrl', {}],
  ];

  it.each(dtoCases)(
    '%s chặn javascript: và chấp nhận path nội bộ + rỗng',
    async (_label, DtoClass, field, base) => {
      const unsafeErrors = await validate(
        plainToInstance(DtoClass, { ...base, [field]: 'javascript:alert(1)' }),
      );
      expect(unsafeErrors.some((e) => e.property === field)).toBe(true);

      const safePathErrors = await validate(
        plainToInstance(DtoClass, { ...base, [field]: VALID_LOCAL_PATH }),
      );
      expect(safePathErrors.some((e) => e.property === field)).toBe(false);

      const clearErrors = await validate(
        plainToInstance(DtoClass, { ...base, [field]: '' }),
      );
      expect(clearErrors.some((e) => e.property === field)).toBe(false);
    },
  );
});
