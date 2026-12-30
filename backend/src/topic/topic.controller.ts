import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
  UseGuards,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { TopicDependentsResult, TopicService } from './topic.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';
import { QueryTopicDto } from './dto/query-topic.dto';
import { TopicResponseDto } from './dto/topic-response.dto';
import { AssignChildrenDto } from './dto/assign-children.dto';
import { ReorderTopicsDto } from './dto/reorder-topics.dto';
import { ROLE_GROUPS } from '../common/access/access.constant';
import {
  ContentWrite,
  RequirePolicy,
  RequireRoles,
} from '../common/access/access.decorator';
import { CmsAction, CmsResource } from '../common/access/cms-rbac.policy';
import { isStaffActor } from '../common/access/content-ownership.policy';
import { currentUser } from '../common/access/roles.guard';
import { OptionalAuthGuard } from '../common/guards/optional-auth.guard';

@ApiTags('Topics - Chủ đề Lịch sử')
@Controller('topics')
export class TopicController {
  constructor(private readonly topicService: TopicService) {}

  @Post()
  @ContentWrite({ model: 'topic' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Tạo mới một chủ đề lịch sử',
    description:
      'Yêu cầu quyền quản trị (Admin/SuperAdmin). Thêm mới một Topic.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tạo chủ đề thành công',
    type: TopicResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Chủ đề cha không tồn tại',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Chưa xác thực hoặc token không hợp lệ',
  })
  async create(@Body() createTopicDto: CreateTopicDto) {
    return this.topicService.create(createTopicDto);
  }

  @Get()
  @RequirePolicy(CmsResource.TOPIC, CmsAction.READ)
  @ApiOperation({
    summary: 'Lấy danh sách các chủ đề lịch sử',
    description: 'Hỗ trợ phân trang, lọc theo status và tìm kiếm từ khóa.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lấy danh sách chủ đề thành công',
  })
  async findAll(@Query() query: QueryTopicDto) {
    return this.topicService.findAll(query);
  }

  @Get('tree')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary:
      'Lấy cấu trúc Cây Tri thức phân cấp (Composite Tree) của các chủ đề',
    description:
      'Trả về cây đa cấp (Root topics kèm children và lessons). Khách chỉ nhận nội dung PUBLISHED.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lấy cây chủ đề thành công',
  })
  async getTopicTree(@Req() req: Request) {
    return this.topicService.getTopicTree({
      publishedOnly: !isStaffActor(currentUser(req)),
    });
  }

  @Get(':id/dependents')
  @RequirePolicy(CmsResource.TOPIC, CmsAction.READ)
  @ApiOperation({
    summary: 'Lấy danh sách nội dung phụ thuộc của một chủ đề lịch sử',
    description:
      'Trả về danh sách chủ đề con, bài học, dòng thời gian và bài viết đang gắn với chủ đề này.',
  })
  @ApiParam({ name: 'id', description: 'UUID của chủ đề', type: String })
  @ApiQuery({
    name: 'publishedOnly',
    required: false,
    type: String,
    description: 'Chỉ lấy các nội dung đang PUBLISHED khi truyền "true"',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lấy danh sách phụ thuộc thành công',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy chủ đề',
  })
  async getDependents(
    @Param('id') id: string,
    @Query('publishedOnly') publishedOnly?: string,
  ): Promise<TopicDependentsResult> {
    return this.topicService.getDependents(id, {
      publishedOnly: publishedOnly === 'true',
    });
  }

  @Get(':id')
  @RequirePolicy(CmsResource.TOPIC, CmsAction.READ)
  @ApiOperation({
    summary: 'Lấy chi tiết một chủ đề lịch sử theo ID',
    description:
      'Trả về thông tin chi tiết của một Topic cụ thể kèm thông tin chủ đề cha.',
  })
  @ApiParam({ name: 'id', description: 'UUID của chủ đề', type: String })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tìm thấy chủ đề',
    type: TopicResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy chủ đề',
  })
  async findOne(@Param('id') id: string) {
    return this.topicService.findOne(id);
  }

  @Patch('reorder')
  @ContentWrite()
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sắp xếp lại thứ tự hiển thị danh sách chủ đề (Batch Reordering)',
    description:
      'Yêu cầu quyền quản trị. Cập nhật displayOrder cho nhiều chủ đề trong 1 transaction.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cập nhật thứ tự hiển thị thành công',
  })
  async reorder(@Body() reorderTopicsDto: ReorderTopicsDto) {
    return this.topicService.reorder(reorderTopicsDto.items);
  }

  @Patch(':id')
  @ContentWrite({ model: 'topic', idParam: 'id', versioned: true })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật thông tin một chủ đề lịch sử',
    description: 'Yêu cầu quyền quản trị. Cập nhật thông tin của Topic.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID của chủ đề cần sửa',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cập nhật thành công',
    type: TopicResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy chủ đề hoặc chủ đề cha mới',
  })
  async update(
    @Param('id') id: string,
    @Body() updateTopicDto: UpdateTopicDto,
  ) {
    return this.topicService.update(id, updateTopicDto);
  }

  @Delete(':id')
  @ContentWrite({ model: 'topic', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa một chủ đề lịch sử',
    description: 'Yêu cầu quyền quản trị. Xóa Topic khỏi hệ thống.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID của chủ đề cần xóa',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Xóa chủ đề thành công',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Không tìm thấy chủ đề',
  })
  async remove(@Param('id') id: string) {
    return this.topicService.remove(id);
  }

  @Post(':id/children')
  @ContentWrite({ model: 'topic', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gắn danh sách chủ đề con vào chủ đề cha',
    description: 'Yêu cầu quyền quản trị. Gán các chủ đề con vào chủ đề :id.',
  })
  @ApiParam({ name: 'id', description: 'UUID của chủ đề cha', type: String })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Gắn các chủ đề con thành công',
  })
  async assignChildren(
    @Param('id') id: string,
    @Body() assignChildrenDto: AssignChildrenDto,
  ) {
    return this.topicService.assignChildren(id, assignChildrenDto.childIds);
  }

  @Delete(':id/children/:childId')
  @ContentWrite({ model: 'topic', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tách / Hủy gắn một chủ đề con khỏi chủ đề cha',
    description:
      'Yêu cầu quyền quản trị. Chuyển chủ đề con thành chủ đề gốc độc lập.',
  })
  @ApiParam({ name: 'id', description: 'UUID của chủ đề cha', type: String })
  @ApiParam({
    name: 'childId',
    description: 'UUID của chủ đề con cần tách',
    type: String,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Tách chủ đề con thành công',
  })
  async removeChild(
    @Param('id') id: string,
    @Param('childId') childId: string,
  ) {
    return this.topicService.removeChild(id, childId);
  }
}
