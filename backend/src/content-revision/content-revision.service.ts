import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentRevision, Prisma } from '@prisma/client';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentReviewedPayload,
} from '../common/constants/content-review-events.constant';
import { PrismaService } from '../common/services/prisma.service';
import {
  REVISION_CONTENT_TYPES,
  REVISION_FIELDS,
  REVISION_KIND,
  REVISION_MESSAGES,
  REVISION_STATUS,
  RevisionContentType,
} from './content-revision.constant';
import { RevisionTargets, pickFields } from './revision-targets';

type Payload = Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/** So sánh giá trị theo nội dung (thứ tự khóa không quan trọng; object rỗng quy về 'null'). */
function stable(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'null';
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isPlainObject(value)) {
    const entries = Object.keys(value)
      .sort()
      .map((k) => [k, stable(value[k])] as const)
      .filter(([, v]) => v !== 'null' && v !== '[]');
    if (entries.length === 0) return 'null';
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export interface RevisionChange {
  key: string;
  label: string;
  kind: string;
  ref?: string;
  before: unknown;
  after: unknown;
}

/**
 * Các trường bản đồ mới thêm sau này — các ảnh chụp (SNAPSHOT) cũ chưa có các khóa này
 * thì không tính là xóa bản đồ khi so sánh hay hiển thị lịch sử.
 */
const LEGACY_OPTIONAL_SNAPSHOT_KEYS: ReadonlySet<string> = new Set([
  'mapPins',
  'territories',
  'routes',
]);

/** Chỉ các trường khác nhau giữa hai payload — màn hình duyệt chỉ hiện phần thay đổi. */
export function diffPayloads(
  type: RevisionContentType,
  before: Payload,
  after: Payload,
): RevisionChange[] {
  return REVISION_FIELDS[type]
    .filter((f) => f.key in after || f.key in before)
    .filter((f) => stable(before[f.key]) !== stable(after[f.key]))
    .map((f) => ({
      ...f,
      before: before[f.key] ?? null,
      after: after[f.key] ?? null,
    }));
}

/** So sánh bản chụp lịch sử (SNAPSHOT) với payload đích, bỏ qua khóa bản đồ không tồn tại trong snapshot cũ. */
function diffSnapshotPayloads(
  type: RevisionContentType,
  before: Payload,
  after: Payload,
  snapshotPayload: Payload,
): RevisionChange[] {
  return diffPayloads(type, before, after).filter(
    (c) =>
      !LEGACY_OPTIONAL_SNAPSHOT_KEYS.has(c.key) || c.key in snapshotPayload,
  );
}

/**
 * Trường biên tập viên thật sự đổi trong bản sửa (so với nội dung lúc bắt đầu sửa); null nếu bản sửa
 * cũ chưa lưu bản gốc — khi đó coi mọi trường là của bản sửa.
 */
function editedKeys(
  type: RevisionContentType,
  revision: ContentRevision,
): string[] | null {
  const base = revision.basePayload as Payload | null;
  if (!base) return null;
  const payload = revision.payload as Payload;
  return REVISION_FIELDS[type]
    .map((f) => f.key)
    .filter((key) => stable(base[key]) !== stable(payload[key]));
}

@Injectable()
export class ContentRevisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly targets: RevisionTargets,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  assertType(type: string): RevisionContentType {
    if (
      !Object.values(REVISION_CONTENT_TYPES).includes(
        type as RevisionContentType,
      )
    ) {
      throw new NotFoundException(REVISION_MESSAGES.UNKNOWN_TYPE(type));
    }
    return type as RevisionContentType;
  }

  /** Phiên bản hiện hành = số ảnh chụp đã có + 1 (bản đầu tiên là v1). Ghi chú dùng để biết bài đã đổi. */
  async liveVersion(
    type: RevisionContentType,
    contentId: string,
  ): Promise<number> {
    const snapshots = await this.prisma.contentRevision.count({
      where: { contentType: type, contentId, kind: REVISION_KIND.SNAPSHOT },
    });
    return snapshots + 1;
  }

  private findPending(type: RevisionContentType, contentId: string) {
    return this.prisma.contentRevision.findFirst({
      where: {
        contentType: type,
        contentId,
        kind: REVISION_KIND.PROPOSAL,
        status: REVISION_STATUS.PENDING,
      },
    });
  }

  /**
   * Biên tập viên lưu nội dung đang xuất bản: thay đổi thành bản sửa chờ duyệt (bản công khai giữ
   * nguyên). Đã có bản chờ thì ghi đè — mỗi nội dung tối đa một bản sửa đang mở.
   */
  async propose(
    type: RevisionContentType,
    contentId: string,
    body: Payload,
    authorId: string,
  ) {
    const target = this.targets.get(type);
    const detail = await target.load(contentId);
    // Bản sửa = (bản sửa đang chờ nếu có, không thì nội dung hiện tại) + phần gửi lên,
    // để nhiều lần lưu từng tab (vd. nội dung rồi bản đồ) gộp chung vào một bản sửa duy nhất.
    const live = target.toPayload(detail);
    const existing = await this.findPending(type, contentId);
    const previousPayload =
      existing?.payload && isPlainObject(existing.payload)
        ? existing.payload
        : live;
    const payload = { ...previousPayload, ...pickFields(type, body) };
    const data = {
      title: String(
        payload.title ?? payload.name ?? target.title(detail) ?? '',
      ).slice(0, 255),
      payload: payload as Prisma.InputJsonValue,
      authorId,
    };
    const revision = existing
      ? await this.prisma.contentRevision.update({
          where: { id: existing.id },
          data,
        })
      : await this.prisma.contentRevision.create({
          data: {
            ...data,
            contentType: type,
            contentId,
            kind: REVISION_KIND.PROPOSAL,
            status: REVISION_STATUS.PENDING,
            version: (await this.liveVersion(type, contentId)) + 1,
            // Bản gốc giữ nguyên khi ghi đè bản sửa: luôn là nội dung lúc bắt đầu sửa.
            basePayload: live as Prisma.InputJsonValue,
          },
        });
    return {
      revisionPending: true,
      message: REVISION_MESSAGES.PROPOSED,
      revision,
    };
  }

  /** Chụp nội dung hiện tại vào lịch sử trước khi một thay đổi được áp dụng. */
  async snapshot(
    type: RevisionContentType,
    contentId: string,
    actorId: string | null,
  ) {
    const target = this.targets.get(type);
    const detail = await target.load(contentId);
    return this.prisma.contentRevision.create({
      data: {
        contentType: type,
        contentId,
        kind: REVISION_KIND.SNAPSHOT,
        status: REVISION_STATUS.ARCHIVED,
        version: await this.liveVersion(type, contentId),
        title: String(target.title(detail) ?? '').slice(0, 255),
        payload: target.toPayload(detail) as Prisma.InputJsonValue,
        authorId: actorId,
      },
    });
  }

  private async findRevision(id: string) {
    const revision = await this.prisma.contentRevision.findUnique({
      where: { id },
    });
    if (!revision) throw new NotFoundException(REVISION_MESSAGES.NOT_FOUND);
    return revision;
  }

  async approve(id: string, reviewerId: string, note?: string) {
    const revision = await this.findRevision(id);
    if (
      revision.kind !== REVISION_KIND.PROPOSAL ||
      revision.status !== REVISION_STATUS.PENDING
    ) {
      throw new BadRequestException(REVISION_MESSAGES.NOT_PENDING);
    }
    if (revision.authorId === reviewerId) {
      throw new ForbiddenException(REVISION_MESSAGES.CANNOT_REVIEW_OWN);
    }
    const type = this.assertType(revision.contentType);
    // Chỉ áp dụng trường biên tập viên đã đổi — không ghi đè thay đổi người duyệt làm trong lúc chờ.
    const keys = editedKeys(type, revision);
    const payload = revision.payload as Payload;
    const toApply = keys
      ? Object.fromEntries(keys.map((k) => [k, payload[k]]))
      : payload;
    await this.snapshot(type, revision.contentId, reviewerId);
    await this.targets.get(type).apply(revision.contentId, toApply);
    const updated = await this.prisma.contentRevision.update({
      where: { id },
      data: {
        status: REVISION_STATUS.APPROVED,
        reviewerId,
        reviewNote: note?.trim() || null,
        reviewedAt: new Date(),
        version: await this.liveVersion(type, revision.contentId),
      },
    });
    this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
      kind: ReviewedContentKind.REVISION,
      decision: ReviewDecision.APPROVED,
      contentId: revision.contentId,
      title: revision.title,
      authorId: revision.authorId,
      reviewerId,
      reason: updated.reviewNote,
      linkUrl: '/review',
    } satisfies ContentReviewedPayload);
    return updated;
  }

  async reject(id: string, reviewerId: string, note: string) {
    const revision = await this.findRevision(id);
    if (
      revision.kind !== REVISION_KIND.PROPOSAL ||
      revision.status !== REVISION_STATUS.PENDING
    ) {
      throw new BadRequestException(REVISION_MESSAGES.NOT_PENDING);
    }
    if (!note?.trim())
      throw new BadRequestException(REVISION_MESSAGES.REJECT_NOTE_REQUIRED);
    const updated = await this.prisma.contentRevision.update({
      where: { id },
      data: {
        status: REVISION_STATUS.REJECTED,
        reviewerId,
        reviewNote: note.trim(),
        reviewedAt: new Date(),
      },
    });
    this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
      kind: ReviewedContentKind.REVISION,
      decision: ReviewDecision.REJECTED,
      contentId: revision.contentId,
      title: revision.title,
      authorId: revision.authorId,
      reviewerId,
      reason: updated.reviewNote,
      linkUrl: '/review',
    } satisfies ContentReviewedPayload);
    return updated;
  }

  /** Khôi phục một phiên bản trong lịch sử (bản hiện tại cũng được chụp lại trước). */
  async restore(id: string, reviewerId: string) {
    const revision = await this.findRevision(id);
    if (revision.kind !== REVISION_KIND.SNAPSHOT) {
      throw new BadRequestException(REVISION_MESSAGES.NOT_SNAPSHOT);
    }
    const type = this.assertType(revision.contentType);
    await this.snapshot(type, revision.contentId, reviewerId);
    await this.targets
      .get(type)
      .apply(revision.contentId, revision.payload as Payload);
    return { restoredVersion: revision.version };
  }

  /** Chi tiết một phiên bản + các trường khác với nội dung hiện tại. */
  async detail(id: string) {
    const revision = await this.findRevision(id);
    const type = this.assertType(revision.contentType);
    const target = this.targets.get(type);
    const loaded = await target.load(revision.contentId);
    const current = target.toPayload(loaded);
    const payload = revision.payload as Payload;
    // before = nội dung đang hiện, after = bản sửa (hoặc phiên bản cũ: thấy khôi phục sẽ đổi gì).
    // Bản sửa có bản gốc: chỉ hiện trường biên tập viên đã đổi (đúng phần sẽ được áp dụng).
    const changes =
      this.proposalChanges(type, revision, current) ??
      diffSnapshotPayloads(type, current, payload, payload);
    const labelPayloads: Payload[] = [current, payload];
    if (
      type === REVISION_CONTENT_TYPES.CHAPTER &&
      typeof loaded.learningPathId === 'string' &&
      loaded.learningPathId
    ) {
      labelPayloads.push({ learningPathId: loaded.learningPathId });
    }
    return {
      revision: await this.withPeople(revision),
      currentPayload: current,
      changes,
      labels: await this.resolveLabels(changes, type, labelPayloads),
    };
  }

  private addSideValuesToSet(set: Set<string>, side: unknown) {
    const values = Array.isArray(side) ? side : [side];
    for (const v of values) {
      if (typeof v === 'string' && v) {
        set.add(v);
      }
    }
  }

  private collectTimelineNodeArticleIds(set: Set<string>, nodes: unknown) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const rec = node as Record<string, unknown>;
      this.addSideValuesToSet(set, rec.articleIds);
      this.addSideValuesToSet(set, rec.articleId);
    }
  }

  private isBasicRefKey(
    ref: string | undefined,
  ): ref is 'topic' | 'category' | 'tag' {
    return ref === 'topic' || ref === 'category' || ref === 'tag';
  }

  private collectPayloadFieldRefIds(
    ids: Record<'topic' | 'category' | 'tag', Set<string>>,
    type: RevisionContentType,
    payloads: Payload[],
  ) {
    for (const field of REVISION_FIELDS[type]) {
      if (
        (field.kind !== 'ref' && field.kind !== 'refs') ||
        !this.isBasicRefKey(field.ref)
      ) {
        continue;
      }
      const refSet = ids[field.ref];
      for (const p of payloads) {
        this.addSideValuesToSet(refSet, p[field.key]);
      }
    }
  }

  private collectRefIds(
    changes: RevisionChange[],
    type: RevisionContentType,
    payloads: Payload[],
  ) {
    const ids = {
      topic: new Set<string>(),
      category: new Set<string>(),
      tag: new Set<string>(),
      learningPath: new Set<string>(),
      article: new Set<string>(),
    };
    for (const c of changes) {
      if (
        (c.kind !== 'ref' && c.kind !== 'refs') ||
        !this.isBasicRefKey(c.ref)
      ) {
        continue;
      }
      const refSet = ids[c.ref];
      this.addSideValuesToSet(refSet, c.before);
      this.addSideValuesToSet(refSet, c.after);
    }
    this.collectPayloadFieldRefIds(ids, type, payloads);
    if (type === REVISION_CONTENT_TYPES.CHAPTER) {
      for (const p of payloads) {
        this.addSideValuesToSet(ids.learningPath, p.learningPathId);
      }
    }
    if (type === REVISION_CONTENT_TYPES.TIMELINE) {
      for (const p of payloads) {
        this.collectTimelineNodeArticleIds(ids.article, p.nodes);
      }
    }
    return ids;
  }

  /**
   * Tên hiển thị cho id / mã xuất hiện trong chi tiết bản sửa: chủ đề, chuyên mục, tag,
   * lộ trình học (cho chương) và bài viết gắn với các mốc của dòng thời gian.
   */
  private async resolveLabels(
    changes: RevisionChange[],
    type: RevisionContentType,
    payloads: Payload[],
  ): Promise<Record<string, string>> {
    const ids = this.collectRefIds(changes, type, payloads);
    const runLookup = <T extends { id: string }>(
      set: Set<string>,
      hasFn: boolean,
      query: (where: { id: { in: string[] } }) => Promise<T[]>,
    ): Promise<T[]> =>
      set.size && hasFn ? query({ id: { in: [...set] } }) : Promise.resolve([]);
    const [topics, categories, tags, learningPaths, articles] =
      await Promise.all([
        runLookup(
          ids.topic,
          typeof this.prisma.topic?.findMany === 'function',
          (where) =>
            this.prisma.topic.findMany({
              where,
              select: { id: true, name: true },
            }),
        ),
        runLookup(
          ids.category,
          typeof this.prisma.category?.findMany === 'function',
          (where) =>
            this.prisma.category.findMany({
              where,
              select: { id: true, name: true },
            }),
        ),
        runLookup(
          ids.tag,
          typeof this.prisma.tag?.findMany === 'function',
          (where) =>
            this.prisma.tag.findMany({
              where,
              select: { id: true, name: true },
            }),
        ),
        runLookup(
          ids.learningPath,
          typeof this.prisma.learningPath?.findMany === 'function',
          (where) =>
            this.prisma.learningPath.findMany({
              where,
              select: { id: true, title: true },
            }),
        ),
        runLookup(
          ids.article,
          typeof this.prisma.article?.findMany === 'function',
          (where) =>
            this.prisma.article.findMany({
              where,
              select: { id: true, title: true },
            }),
        ),
      ]);
    const labels: Record<string, string> = {};
    for (const row of [...topics, ...categories, ...tags]) {
      labels[row.id] = row.name;
    }
    for (const row of [...learningPaths, ...articles]) {
      labels[row.id] = row.title;
    }
    return labels;
  }

  private proposalChanges(
    type: RevisionContentType,
    revision: ContentRevision,
    current: Payload,
  ): RevisionChange[] | null {
    if (revision.kind !== REVISION_KIND.PROPOSAL) return null;
    const keys = editedKeys(type, revision);
    if (!keys) return null;
    const payload = revision.payload as Payload;
    return REVISION_FIELDS[type]
      .filter((f) => keys.includes(f.key))
      .map((f) => ({
        ...f,
        before: current[f.key] ?? null,
        after: payload[f.key] ?? null,
      }));
  }

  /** Danh sách bản sửa chờ duyệt (trang Duyệt bài). */
  async pending() {
    const rows = await this.prisma.contentRevision.findMany({
      where: { kind: REVISION_KIND.PROPOSAL, status: REVISION_STATUS.PENDING },
      orderBy: { updatedAt: 'desc' },
    });
    return Promise.all(rows.map((r) => this.withPeople(r)));
  }

  /** Lịch sử của một nội dung: phiên bản hiện hành, các ảnh chụp, các bản sửa đã đề xuất. */
  async history(typeRaw: string, contentId: string) {
    const type = this.assertType(typeRaw);
    const rows = await this.prisma.contentRevision.findMany({
      where: { contentType: type, contentId },
      orderBy: { createdAt: 'desc' },
    });
    const target = this.targets.get(type);
    const live = target.toPayload(await target.load(contentId));
    // Mỗi phiên bản cũ so với phiên bản ngay sau nó (bản mới nhất so với bản đang xuất bản):
    // lần thay đổi đó đã đổi những trường nào — để hiển thị dạng dòng thời gian.
    const snapshots = rows
      .filter((r) => r.kind === REVISION_KIND.SNAPSHOT)
      .sort((a, b) => a.version - b.version);
    const nextOf = new Map(
      snapshots.map((snap, i) => [
        snap.id,
        (snapshots[i + 1]?.payload as Payload | undefined) ?? live,
      ]),
    );
    const summarize = (r: ContentRevision) => {
      const rPayload = r.payload as Payload;
      const changes =
        r.kind === REVISION_KIND.SNAPSHOT
          ? diffSnapshotPayloads(
              type,
              rPayload,
              nextOf.get(r.id) ?? live,
              rPayload,
            )
          : (this.proposalChanges(type, r, r.basePayload as Payload) ??
            diffPayloads(type, live, rPayload));
      return changes.map((c) => c.label);
    };
    return {
      liveVersion: await this.liveVersion(type, contentId),
      items: await Promise.all(
        rows.map(async (r) => ({
          ...(await this.withPeople(r)),
          changedFields: summarize(r),
        })),
      ),
    };
  }

  /** Bản sửa đang chờ của nội dung, phủ lên chi tiết để form CMS mở tiếp đúng bản đó. */
  async openDraft(typeRaw: string, contentId: string) {
    const type = this.assertType(typeRaw);
    const pending = await this.findPending(type, contentId);
    if (!pending) return null;
    const target = this.targets.get(type);
    return {
      revision: await this.withPeople(pending),
      draft: target.overlay(
        await target.load(contentId),
        pending.payload as Payload,
      ),
    };
  }

  private async withPeople(revision: ContentRevision) {
    const ids = [revision.authorId, revision.reviewerId].filter(
      (v): v is string => Boolean(v),
    );
    const users = ids.length
      ? await this.prisma.authUser.findMany({
          where: { id: { in: ids } },
          select: { id: true, username: true, role: true },
        })
      : [];
    const byId = new Map(users.map((u) => [u.id, u]));
    return {
      ...revision,
      author: revision.authorId ? (byId.get(revision.authorId) ?? null) : null,
      reviewer: revision.reviewerId
        ? (byId.get(revision.reviewerId) ?? null)
        : null,
    };
  }
}
