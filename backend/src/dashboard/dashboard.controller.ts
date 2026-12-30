import { Controller, Get, HttpStatus, Query, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthorContentDirectoryService } from './author-content-directory.service';
import { DashboardService } from './dashboard.service';
import { ReviewQueueService } from './review-queue.service';
import {
  AuthorContentsQueryDto,
  AuthorContentsResponseDto,
  AuthorDirectoryResponseDto,
} from './dto/author-directory.dto';
import { DashboardOverviewResponseDto } from './dto/dashboard-overview.dto';
import { ReviewQueueResponseDto } from './dto/review-queue.dto';
import { RequirePolicy, RequireRoles } from '../common/access/access.decorator';
import { ROLE_GROUPS } from '../common/access/access.constant';
import { CmsAction, CmsResource } from '../common/access/cms-rbac.policy';
import {
  currentUser,
  type AuthenticatedRequest,
} from '../common/access/roles.guard';

@ApiTags('Dashboard - Thống kê & Tổng quan CMS')
@ApiBearerAuth('JWT-auth')
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly reviewQueueService: ReviewQueueService,
    private readonly authorDirectoryService: AuthorContentDirectoryService,
  ) {}

  @Get('overview')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({
    summary:
      'Tổng quan CMS: kho nội dung theo trạng thái, việc chờ duyệt, việc của tôi',
  })
  @ApiResponse({ status: HttpStatus.OK, type: DashboardOverviewResponseDto })
  getOverview(
    @Req() req: AuthenticatedRequest,
  ): Promise<DashboardOverviewResponseDto> {
    // RequireRoles đã bảo đảm có người dùng đăng nhập.
    return this.dashboardService.getOverview(currentUser(req) ?? {});
  }

  @Get('review-queue')
  @RequirePolicy(CmsResource.REVIEW_QUEUE, CmsAction.READ)
  @ApiOperation({
    summary:
      'Hàng chờ duyệt gộp: bản sửa, bài viết, bài học, blog, báo cáo — chờ lâu nhất trước',
  })
  @ApiResponse({ status: HttpStatus.OK, type: ReviewQueueResponseDto })
  getReviewQueue(): Promise<ReviewQueueResponseDto> {
    return this.reviewQueueService.getQueue();
  }

  @Get('authors')
  @RequireRoles(...ROLE_GROUPS.TAXONOMY_MANAGERS)
  @ApiOperation({
    summary:
      'Danh bạ tác giả nội dung (ADMIN & MODERATOR) kèm số lượng nội dung trong tầm nhìn',
  })
  @ApiResponse({ status: HttpStatus.OK, type: AuthorDirectoryResponseDto })
  getAuthors(
    @Req() req: AuthenticatedRequest,
  ): Promise<AuthorDirectoryResponseDto> {
    return this.authorDirectoryService.getDirectory(currentUser(req) ?? {});
  }

  @Get('authors/contents')
  @RequireRoles(...ROLE_GROUPS.TAXONOMY_MANAGERS)
  @ApiOperation({
    summary:
      'Danh sách nội dung theo tác giả và loại (tôn trọng quyền riêng tư bản nháp)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: AuthorContentsResponseDto })
  getAuthorContents(
    @Query() query: AuthorContentsQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AuthorContentsResponseDto> {
    return this.authorDirectoryService.getContents(
      query,
      currentUser(req) ?? {},
    );
  }
}
