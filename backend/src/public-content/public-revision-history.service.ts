import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import {
  loadAuthorProfiles,
  type PublicAuthorSummary,
} from '../common/utils/author-names';
import {
  REVISION_CONTENT_TYPES,
  REVISION_KIND,
  REVISION_STATUS,
  type RevisionContentType,
} from '../content-revision/content-revision.constant';
import {
  diffPayloads,
  type RevisionChange,
} from '../content-revision/content-revision.service';
import {
  PUBLIC_REVISION_LIMITS,
  PublicRevisionAction,
} from './public-revision-history.constant';
import {
  ArticlePublicRevisionStrategy,
  LessonPublicRevisionStrategy,
  type PublicRevisionTargetStrategy,
} from './strategies/public-revision-target.strategy';

export interface PublicRevisionHistoryEntry {
  version: number;
  action: PublicRevisionAction;
  date: string;
  changedFields: string[];
  editor: PublicAuthorSummary | null;
  isCurrent: boolean;
}

export interface PublicRevisionHistoryResponse {
  contentType: RevisionContentType;
  slug: string;
  title: string;
  liveVersion: number;
  publishedAt: string;
  updatedAt: string;
  entries: PublicRevisionHistoryEntry[];
}

export interface PublicRevisionDocumentSnapshot {
  title: string;
  summary: string | null;
  dateText: string | null;
  coverImageUrl: string | null;
  blocks: unknown[];
  sources: string[];
}

export interface PublicRevisionDiffResponse {
  version: number;
  previousVersion: number | null;
  date: string;
  editor: PublicAuthorSummary | null;
  document: PublicRevisionDocumentSnapshot;
  previousDocument: PublicRevisionDocumentSnapshot | null;
  changes: RevisionChange[];
  labels: Record<string, string>;
}

function normalizeSnapshotBlocks(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    return [{ id: '__html', type: 'TEXT', content: raw }];
  }
  return [];
}

function extractSnapshotSources(
  contentType: RevisionContentType,
  payload: Record<string, unknown>,
): string[] {
  if (contentType === REVISION_CONTENT_TYPES.ARTICLE) {
    const meta = payload.metadata;
    if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
      const rawSources = (meta as Record<string, unknown>).sources;
      if (Array.isArray(rawSources)) {
        return rawSources
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean);
      }
    }
    return [];
  }

  const note = payload.sourceReferenceNote;
  if (typeof note === 'string' && note.trim()) {
    return note
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function extractPublicDocumentSnapshot(
  contentType: RevisionContentType,
  payload: Record<string, unknown>,
): PublicRevisionDocumentSnapshot {
  const isArticle = contentType === REVISION_CONTENT_TYPES.ARTICLE;
  const rawSummary = isArticle ? payload.summary : payload.description;
  const rawCover = isArticle ? payload.coverImageUrl : payload.thumbnailUrl;
  const rawBlocks = isArticle ? payload.contentBlocks : payload.content;

  return {
    title: typeof payload.title === 'string' ? payload.title : '',
    summary:
      typeof rawSummary === 'string' && rawSummary.trim() ? rawSummary : null,
    dateText:
      typeof payload.dateText === 'string' && payload.dateText.trim()
        ? payload.dateText
        : null,
    coverImageUrl:
      typeof rawCover === 'string' && rawCover.trim() ? rawCover : null,
    blocks: normalizeSnapshotBlocks(rawBlocks),
    sources: extractSnapshotSources(contentType, payload),
  };
}

@Injectable()
export class PublicRevisionHistoryService {
  private readonly strategies: Map<
    RevisionContentType,
    PublicRevisionTargetStrategy
  >;

  constructor(private readonly prisma: PrismaService) {
    const list: PublicRevisionTargetStrategy[] = [
      new ArticlePublicRevisionStrategy(),
      new LessonPublicRevisionStrategy(),
    ];
    this.strategies = new Map(list.map((s) => [s.contentType, s]));
  }

  /**
   * Trả về lịch sử phiên bản công khai an toàn của một nội dung đã xuất bản.
   * Chỉ đọc SNAPSHOT và PROPOSAL đã APPROVED — tuyệt đối không trả PENDING, REJECTED,
   * reviewNote hay payload nội dung gốc ra public.
   */
  async getPublicHistory(
    contentType: RevisionContentType,
    slug: string,
  ): Promise<PublicRevisionHistoryResponse> {
    const strategy = this.strategies.get(contentType);
    if (!strategy) {
      throw new NotFoundException(
        `Không hỗ trợ lịch sử công khai cho loại "${contentType}".`,
      );
    }

    const target = await strategy.loadPublishedBySlug(this.prisma, slug);
    if (!target) {
      throw new NotFoundException(strategy.notFoundMessage(slug));
    }

    const revisions = await this.prisma.contentRevision.findMany({
      where: {
        contentType,
        contentId: target.id,
        OR: [
          { kind: REVISION_KIND.SNAPSHOT },
          {
            kind: REVISION_KIND.PROPOSAL,
            status: REVISION_STATUS.APPROVED,
          },
        ],
      },
      orderBy: { version: 'asc' },
      take: PUBLIC_REVISION_LIMITS.MAX_SNAPSHOTS * 2,
      select: {
        id: true,
        kind: true,
        status: true,
        version: true,
        payload: true,
        authorId: true,
        reviewedAt: true,
        createdAt: true,
      },
    });

    const snapshots = revisions
      .filter((r) => r.kind === REVISION_KIND.SNAPSHOT)
      .sort((a, b) => a.version - b.version)
      .slice(-PUBLIC_REVISION_LIMITS.MAX_SNAPSHOTS);

    const approvedProposalsByVersion = new Map(
      revisions
        .filter(
          (r) =>
            r.kind === REVISION_KIND.PROPOSAL &&
            r.status === REVISION_STATUS.APPROVED,
        )
        .map((r) => [r.version, r]),
    );

    const userIds: Array<string | null | undefined> = [target.createdBy];
    for (const snap of snapshots) {
      userIds.push(snap.authorId);
      const proposal = approvedProposalsByVersion.get(snap.version + 1);
      if (proposal) userIds.push(proposal.authorId);
    }

    const authorOf = await loadAuthorProfiles(this.prisma, userIds);
    const publishedDate = target.publishedAt ?? target.createdAt;
    const liveVersion = snapshots.length + 1;

    const chronological: PublicRevisionHistoryEntry[] = [
      {
        version: 1,
        action: PublicRevisionAction.INITIAL_PUBLISH,
        date: publishedDate.toISOString(),
        changedFields: [],
        editor: authorOf(target.createdBy),
        isCurrent: snapshots.length === 0,
      },
    ];

    for (let i = 0; i < snapshots.length; i += 1) {
      const snap = snapshots[i];
      const nextVersion = snap.version + 1;
      const nextPayload =
        (snapshots[i + 1]?.payload as Record<string, unknown> | undefined) ??
        target.livePayload;
      const changedFields = diffPayloads(
        contentType,
        (snap.payload ?? {}) as Record<string, unknown>,
        nextPayload,
      ).map((c) => c.label);

      const approvedProposal = approvedProposalsByVersion.get(nextVersion);
      const editorId = approvedProposal?.authorId ?? snap.authorId;
      const entryDate = approvedProposal?.reviewedAt ?? snap.createdAt;

      chronological.push({
        version: nextVersion,
        action: PublicRevisionAction.UPDATED,
        date: entryDate.toISOString(),
        changedFields,
        editor: authorOf(editorId),
        isCurrent: i === snapshots.length - 1,
      });
    }

    return {
      contentType,
      slug,
      title: target.title,
      liveVersion,
      publishedAt: publishedDate.toISOString(),
      updatedAt: target.updatedAt.toISOString(),
      entries: chronological.reverse(),
    };
  }

  getArticleHistory(slug: string) {
    return this.getPublicHistory(REVISION_CONTENT_TYPES.ARTICLE, slug);
  }

  getLessonHistory(slug: string) {
    return this.getPublicHistory(REVISION_CONTENT_TYPES.LESSON, slug);
  }

  /**
   * Toàn văn bản chụp & chi tiết thay đổi công khai cho phiên bản `version` (`1..liveVersion`).
   * Chỉ đọc `SNAPSHOT` và `PROPOSAL` đã `APPROVED` — tuyệt đối không trả bản nháp `PENDING`,
   * `REJECTED` hay `reviewNote`.
   */
  async getPublicVersionDiff(
    contentType: RevisionContentType,
    slug: string,
    version: number,
  ): Promise<PublicRevisionDiffResponse> {
    if (!Number.isInteger(version) || version < 1) {
      throw new NotFoundException('Số phiên bản không hợp lệ.');
    }

    const strategy = this.strategies.get(contentType);
    if (!strategy) {
      throw new NotFoundException(
        `Không hỗ trợ lịch sử công khai cho loại "${contentType}".`,
      );
    }

    const target = await strategy.loadPublishedBySlug(this.prisma, slug);
    if (!target) {
      throw new NotFoundException(strategy.notFoundMessage(slug));
    }

    const revisions = await this.prisma.contentRevision.findMany({
      where: {
        contentType,
        contentId: target.id,
        OR: [
          { kind: REVISION_KIND.SNAPSHOT },
          {
            kind: REVISION_KIND.PROPOSAL,
            status: REVISION_STATUS.APPROVED,
            version,
          },
        ],
      },
      orderBy: { version: 'asc' },
      select: {
        kind: true,
        status: true,
        version: true,
        payload: true,
        authorId: true,
        reviewedAt: true,
        createdAt: true,
      },
    });

    const snapshots = revisions
      .filter((r) => r.kind === REVISION_KIND.SNAPSHOT)
      .sort((a, b) => a.version - b.version);

    const { afterPayload, beforeSnap, beforePayload } =
      this.resolveVersionSnapshots(snapshots, target.livePayload, version);
    const { editorId, entryDate } = this.resolveVersionAttribution(
      version,
      target,
      beforeSnap,
      revisions,
    );

    const [authorOf, changes] = await Promise.all([
      loadAuthorProfiles(this.prisma, [editorId]),
      Promise.resolve(
        beforePayload
          ? diffPayloads(contentType, beforePayload, afterPayload)
          : [],
      ),
    ]);
    const labels = changes.length ? await this.resolveRefLabels(changes) : {};

    return {
      version,
      previousVersion: version > 1 ? version - 1 : null,
      date: entryDate.toISOString(),
      editor: authorOf(editorId),
      document: extractPublicDocumentSnapshot(contentType, afterPayload),
      previousDocument: beforePayload
        ? extractPublicDocumentSnapshot(contentType, beforePayload)
        : null,
      changes,
      labels,
    };
  }

  private resolveVersionSnapshots<
    T extends { version: number; payload: unknown },
  >(snapshots: T[], livePayload: Record<string, unknown>, version: number) {
    const liveVersion = snapshots.length + 1;
    if (version > liveVersion) {
      throw new NotFoundException(
        `Không tìm thấy phiên bản v${version} cho nội dung này.`,
      );
    }

    const afterPayload = (
      version === liveVersion
        ? livePayload
        : snapshots.find((s) => s.version === version)?.payload
    ) as Record<string, unknown> | undefined;
    if (!afterPayload) {
      throw new NotFoundException(
        `Không tìm thấy dữ liệu của phiên bản v${version}.`,
      );
    }

    const beforeSnap =
      version > 1
        ? (snapshots.find((s) => s.version === version - 1) ?? null)
        : null;
    if (version > 1 && !beforeSnap) {
      throw new NotFoundException(
        `Không tìm thấy dữ liệu so sánh cho phiên bản v${version}.`,
      );
    }

    const beforePayload = beforeSnap
      ? ((beforeSnap.payload ?? {}) as Record<string, unknown>)
      : null;
    return { afterPayload, beforeSnap, beforePayload };
  }

  private resolveVersionAttribution(
    version: number,
    target: {
      createdBy: string | null;
      publishedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    },
    beforeSnap: { authorId: string | null; createdAt: Date } | null,
    revisions: Array<{
      kind: string;
      status: string;
      version: number;
      authorId: string | null;
      reviewedAt: Date | null;
    }>,
  ) {
    if (version === 1) {
      return {
        editorId: target.createdBy,
        entryDate: target.publishedAt ?? target.createdAt,
      };
    }
    const approvedProposal = revisions.find(
      (r) =>
        r.kind === REVISION_KIND.PROPOSAL &&
        r.status === REVISION_STATUS.APPROVED &&
        r.version === version,
    );
    return {
      editorId: approvedProposal?.authorId ?? beforeSnap?.authorId ?? null,
      entryDate:
        approvedProposal?.reviewedAt ??
        beforeSnap?.createdAt ??
        target.updatedAt,
    };
  }

  getArticleVersionDiff(slug: string, version: number) {
    return this.getPublicVersionDiff(
      REVISION_CONTENT_TYPES.ARTICLE,
      slug,
      version,
    );
  }

  getLessonVersionDiff(slug: string, version: number) {
    return this.getPublicVersionDiff(
      REVISION_CONTENT_TYPES.LESSON,
      slug,
      version,
    );
  }

  private async resolveRefLabels(
    changes: RevisionChange[],
  ): Promise<Record<string, string>> {
    const ids: Record<'topic' | 'category' | 'tag', Set<string>> = {
      topic: new Set(),
      category: new Set(),
      tag: new Set(),
    };

    const addSide = (set: Set<string>, value: unknown) => {
      const list = Array.isArray(value) ? value : [value];
      for (const item of list) {
        if (typeof item === 'string' && item) set.add(item);
      }
    };

    for (const c of changes) {
      if ((c.kind !== 'ref' && c.kind !== 'refs') || !c.ref) continue;
      if (c.ref === 'topic' || c.ref === 'category' || c.ref === 'tag') {
        addSide(ids[c.ref], c.before);
        addSide(ids[c.ref], c.after);
      }
    }

    const emptyRows: Array<{ id: string; name: string }> = [];
    const [topics, categories, tags] = await Promise.all([
      ids.topic.size && this.prisma.topic?.findMany
        ? this.prisma.topic.findMany({
            where: { id: { in: [...ids.topic] } },
            select: { id: true, name: true },
          })
        : Promise.resolve(emptyRows),
      ids.category.size && this.prisma.category?.findMany
        ? this.prisma.category.findMany({
            where: { id: { in: [...ids.category] } },
            select: { id: true, name: true },
          })
        : Promise.resolve(emptyRows),
      ids.tag.size && this.prisma.tag?.findMany
        ? this.prisma.tag.findMany({
            where: { id: { in: [...ids.tag] } },
            select: { id: true, name: true },
          })
        : Promise.resolve(emptyRows),
    ]);

    const labels: Record<string, string> = {};
    for (const row of [...topics, ...categories, ...tags]) {
      labels[row.id] = row.name;
    }
    return labels;
  }
}
