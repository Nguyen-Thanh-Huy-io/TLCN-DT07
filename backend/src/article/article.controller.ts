import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ContentWrite, RequirePolicy } from '../common/access/access.decorator';
import { CmsAction, CmsResource } from '../common/access/cms-rbac.policy';
import { currentUser } from '../common/access/roles.guard';
import { ArticleService } from './article.service';
import {
  CreateArticleDto,
  QueryArticleDto,
  ReviewArticleDto,
  SetArticleFeaturedDto,
  UpdateArticleDto,
} from './dto/article.dto';

/** API CMS cho bài viết (mọi trạng thái). Trang công khai dùng /public/articles. */
@ApiTags('Articles (Bài viết)')
@Controller('articles')
export class ArticleController {
  constructor(private readonly articleService: ArticleService) {}

  @Get()
  @RequirePolicy(CmsResource.ARTICLE, CmsAction.READ)
  @ApiOperation({
    summary:
      'Danh sách bài viết (lọc chuyên mục / tag / trạng thái, phân trang)',
  })
  findAll(@Query() query: QueryArticleDto, @Req() req: Request) {
    return this.articleService.findAll(query, currentUser(req));
  }

  @Get(':id')
  @RequirePolicy(CmsResource.ARTICLE, CmsAction.READ)
  @ApiOperation({
    summary:
      'Chi tiết bài viết (kèm nội dung khối, tag, dòng thời gian chứa bài)',
  })
  findOne(@Param('id') id: string, @Req() req: Request) {
    return this.articleService.findOne(id, currentUser(req));
  }

  @Post()
  @ContentWrite({ model: 'article' })
  @ApiOperation({ summary: 'Tạo bài viết' })
  create(@Body() dto: CreateArticleDto, @Req() req: Request) {
    const actor = currentUser(req);
    return this.articleService.create(dto, actor?.userId, actor?.role);
  }

  @Patch(':id')
  @ContentWrite({ model: 'article', idParam: 'id', versioned: true })
  @ApiOperation({
    summary: 'Cập nhật bài viết',
    description:
      'Bài đã xuất bản: biên tập viên sửa → thành bản sửa chờ duyệt (xem content-revisions).',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateArticleDto,
    @Req() req: Request,
  ) {
    const actor = currentUser(req);
    return this.articleService.update(id, dto, actor?.role, actor?.userId);
  }

  @Patch(':id/featured')
  @RequirePolicy(CmsResource.ARTICLE, CmsAction.FEATURE)
  @ApiOperation({
    summary:
      'Bật/tắt hiển thị bài viết nổi bật trên Trang chủ (chỉ SuperAdmin)',
  })
  setFeatured(@Param('id') id: string, @Body() dto: SetArticleFeaturedDto) {
    return this.articleService.setFeatured(id, dto.isFeatured);
  }

  @Patch(':id/review')
  @RequirePolicy(CmsResource.ARTICLE, CmsAction.REVIEW)
  @ApiOperation({
    summary: 'Duyệt hoặc Từ chối bài viết mới (Admin / Reviewer)',
    description:
      'Chuyển trạng thái sang PUBLISHED hoặc REJECTED (kèm lý do). Áp dụng quy tắc 2 người: người duyệt khác người tạo.',
  })
  review(
    @Param('id') id: string,
    @Body() dto: ReviewArticleDto,
    @Req() req: Request,
  ) {
    const reviewerUserId = currentUser(req)?.userId;
    return this.articleService.review(id, dto, reviewerUserId);
  }

  @Delete(':id')
  @ContentWrite({ model: 'article', idParam: 'id' })
  @ApiOperation({ summary: 'Xoá bài viết' })
  remove(@Param('id') id: string) {
    return this.articleService.remove(id);
  }
}
