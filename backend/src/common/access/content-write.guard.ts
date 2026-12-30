import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../services/prisma.service';
import {
  ACCESS_MESSAGES,
  CONTENT_RESOURCE_METADATA_KEY,
  LOCKED_FOR_EDITORS,
  ROLE_GROUPS,
} from './access.constant';
import {
  assertContentStatusTransition,
  isContentStatus,
  type ManagedContentModel,
} from './content-status.state-machine';
import {
  assertCanCreateManagedContent,
  assertCanWriteManagedContent,
  isArchiveStatusOnlyPatch,
  isOwnershipEnforcedModel,
  resolveOwnerRoleForArchive,
  type OwnedContentRecord,
} from './content-ownership.policy';
import { currentUser } from './roles.guard';
import { VERSIONED_MODELS } from '../../content-revision/content-revision.constant';
import {
  REVISION_DIRECTIVE_KEY,
  type RevisionDirective,
} from '../../content-revision/content-revision.interceptor';

/** Model có cột `status` mà endpoint ghi tác động tới, và tên route param chứa id của nó. */
export interface ContentResource {
  model: ManagedContentModel;
  idParam?: string;
  /**
   * Endpoint cập nhật chính của nội dung có phiên bản hóa: sửa nội dung đang xuất bản không bị chặn
   * mà thành bản sửa chờ duyệt (biên tập viên) hoặc được chụp lịch sử trước khi sửa (người duyệt).
   */
  versioned?: boolean;
}

/**
 * Chạy sau AuthGuard cho mọi endpoint ghi nội dung CMS:
 *  1. chỉ nhân sự (biên tập viên trở lên) được ghi;
 *  2. kiểm tra chuyển trạng thái tập trung qua ContentStatusStateMachine;
 *  3. biên tập viên sửa nội dung đã xuất bản (versioned) -> chuyển thành PROPOSAL;
 *  4. biên tập viên không sửa/xóa trực tiếp nội dung đã xuất bản hoặc lưu trữ.
 */
@Injectable()
export class ContentWriteGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = currentUser(request);
    const resource = this.reflector.get<ContentResource | undefined>(
      CONTENT_RESOURCE_METADATA_KEY,
      context.getHandler(),
    );

    if (
      !user ||
      !(ROLE_GROUPS.STAFF as readonly string[]).includes(user.role)
    ) {
      throw new ForbiddenException(ACCESS_MESSAGES.FORBIDDEN_ROLE);
    }

    const isReviewer = (ROLE_GROUPS.REVIEWERS as readonly string[]).includes(
      user.role,
    );
    const nextStatus = (request.body as { status?: unknown } | undefined)
      ?.status;

    const id =
      resource?.idParam && typeof request.params[resource.idParam] === 'string'
        ? (request.params[resource.idParam] as string)
        : null;
    const currentRecord =
      id && resource
        ? await this.findContentSnapshot(resource.model, id)
        : null;
    const current = currentRecord?.status ?? null;

    // Kiểm tra nhánh lưu trữ trước nhánh bản sửa chờ duyệt để Editor không lưu trữ được qua PROPOSAL.
    if (
      isContentStatus(nextStatus) &&
      (nextStatus === ContentStatus.ARCHIVED ||
        current === ContentStatus.ARCHIVED)
    ) {
      assertContentStatusTransition({
        model: resource?.model,
        from: current,
        to: nextStatus,
        isReviewer,
      });
    }

    // Tách bạch quản trị hệ thống: SUPERADMIN không tạo mới bài học / bài viết biên tập.
    if (!id && isOwnershipEnforcedModel(resource?.model)) {
      assertCanCreateManagedContent(user);
    }

    // Cách ly quyền sở hữu tác giả cho Lesson/Article trước khi tạo bản sửa chờ duyệt (PROPOSE).
    if (currentRecord && isOwnershipEnforcedModel(resource?.model)) {
      const ownerRole = await this.resolveArchiveOwnerRole(
        currentRecord,
        user,
        request,
      );
      assertCanWriteManagedContent(currentRecord, user, {
        method: request.method,
        body: request.body,
        ownerRole,
      });
    }

    if (
      this.handleVersionedDirective(request, resource, id, current, isReviewer)
    ) {
      return true;
    }

    if (isContentStatus(nextStatus)) {
      assertContentStatusTransition({
        model: resource?.model,
        from: current,
        to: nextStatus,
        isReviewer,
      });
    }

    if (!isReviewer && current && LOCKED_FOR_EDITORS.includes(current)) {
      throw new ForbiddenException(ACCESS_MESSAGES.EDITOR_LOCKED);
    }
    return true;
  }

  private async resolveArchiveOwnerRole(
    currentRecord: OwnedContentRecord,
    user: { userId?: string; role: string },
    request: Request,
  ): Promise<string | null> {
    if (
      !currentRecord.createdBy ||
      currentRecord.createdBy === user.userId ||
      !isArchiveStatusOnlyPatch(
        request.method,
        request.body,
        currentRecord.status,
      )
    ) {
      return null;
    }
    return resolveOwnerRoleForArchive(
      this.prisma,
      user,
      currentRecord.createdBy,
    );
  }

  private handleVersionedDirective(
    request: Request,
    resource: ContentResource | undefined,
    id: string | null,
    current: ContentStatus | null,
    isReviewer: boolean,
  ): boolean {
    const versionedType = resource?.versioned
      ? VERSIONED_MODELS[resource.model]
      : undefined;
    if (versionedType && id && current === ContentStatus.PUBLISHED) {
      const directive: RevisionDirective = {
        mode: isReviewer ? 'SNAPSHOT' : 'PROPOSE',
        type: versionedType,
        contentId: id,
      };
      (request as Request & { [REVISION_DIRECTIVE_KEY]?: RevisionDirective })[
        REVISION_DIRECTIVE_KEY
      ] = directive;
      if (!isReviewer) return true;
    }
    return false;
  }

  private async findContentSnapshot(
    model: ContentResource['model'],
    id: string,
  ): Promise<OwnedContentRecord | null> {
    const ownedWhere = {
      where: { id },
      select: { status: true, createdBy: true },
    } as const;
    const statusWhere = { where: { id }, select: { status: true } } as const;
    const finders: Record<
      ContentResource['model'],
      () => Promise<{ status: ContentStatus; createdBy?: string | null } | null>
    > = {
      lesson: () => this.prisma.lesson.findUnique(ownedWhere),
      article: () => this.prisma.article.findUnique(ownedWhere),
      timeline: () => this.prisma.timeline.findUnique(statusWhere),
      topic: () => this.prisma.topic.findUnique(statusWhere),
      learningPath: () => this.prisma.learningPath.findUnique(statusWhere),
      curriculumTrack: () =>
        typeof this.prisma.curriculumTrack?.findUnique === 'function'
          ? this.prisma.curriculumTrack.findUnique(statusWhere)
          : Promise.resolve(null),
      chapter: () => this.prisma.chapter.findUnique(statusWhere),
    };
    const row = await finders[model]();
    return row
      ? { status: row.status, createdBy: row.createdBy ?? null }
      : null;
  }
}
