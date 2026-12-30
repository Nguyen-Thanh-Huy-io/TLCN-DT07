import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  Req,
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
} from '@nestjs/swagger';
import { QuestionService } from './question.service';
import {
  CreateQuestionDto,
  UpdateQuestionDto,
} from './dto/create-question.dto';
import { QueryQuestionDto } from './dto/query-question.dto';
import { RequirePolicy } from '../common/access/access.decorator';
import { CmsAction, CmsResource } from '../common/access/cms-rbac.policy';
import { currentUser } from '../common/access/roles.guard';

@ApiTags('Questions - Ngân hàng câu hỏi tập trung')
@Controller('questions')
export class QuestionController {
  constructor(private readonly questionService: QuestionService) {}

  @Get()
  @RequirePolicy(CmsResource.QUESTION, CmsAction.READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Lấy danh sách câu hỏi trong Ngân hàng câu hỏi',
    description:
      'Hỗ trợ lọc theo loại câu hỏi (type), độ khó (difficulty), từ khóa (search) và phân trang.',
  })
  async findAll(@Query() query: QueryQuestionDto, @Req() req: Request) {
    return this.questionService.findAll(query, currentUser(req));
  }

  @Get(':id')
  @RequirePolicy(CmsResource.QUESTION, CmsAction.READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Lấy chi tiết một câu hỏi theo ID' })
  @ApiParam({ name: 'id', description: 'UUID câu hỏi', type: String })
  async findOne(@Param('id') id: string, @Req() req: Request) {
    return this.questionService.findOne(id, currentUser(req));
  }

  @Post()
  @RequirePolicy(CmsResource.QUESTION, CmsAction.CREATE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Thêm mới câu hỏi vào Ngân hàng câu hỏi',
    description:
      'Xác thực chặt chẽ cấu trúc đáp án theo loại câu hỏi (Single Choice, True/False, Multiple Choice, Ordering, Matching).',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tạo câu hỏi thành công',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Dữ liệu câu hỏi không hợp lệ',
  })
  async create(@Body() dto: CreateQuestionDto, @Req() req: Request) {
    return this.questionService.create(dto, currentUser(req));
  }

  @Put(':id')
  @RequirePolicy(CmsResource.QUESTION, CmsAction.UPDATE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật câu hỏi trong Ngân hàng câu hỏi' })
  @ApiParam({ name: 'id', description: 'UUID câu hỏi', type: String })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateQuestionDto,
    @Req() req: Request,
  ) {
    return this.questionService.update(id, dto, currentUser(req));
  }

  @Delete(':id')
  @RequirePolicy(CmsResource.QUESTION, CmsAction.DELETE)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xóa câu hỏi khỏi Ngân hàng câu hỏi' })
  @ApiParam({ name: 'id', description: 'UUID câu hỏi', type: String })
  async remove(@Param('id') id: string, @Req() req: Request) {
    return this.questionService.remove(id, currentUser(req));
  }
}
