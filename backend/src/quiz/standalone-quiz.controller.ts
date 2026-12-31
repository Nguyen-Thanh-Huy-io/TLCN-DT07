import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  HttpStatus,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from '../common/guards/auth.guard';
import { QuizService } from './quiz.service';
import {
  QuizStatistics,
  QuizStatisticsService,
} from './quiz-statistics.service';
import { QuizSessionService } from './quiz-session.service';
import {
  CreateStandaloneQuizDto,
  UpdateStandaloneQuizDto,
} from './dto/create-standalone-quiz.dto';
import { ArchiveQuizDto } from './dto/archive-quiz.dto';
import {
  SaveQuizSessionDraftDto,
  StartQuizSessionDto,
} from './dto/quiz-session.dto';
import { QueryQuizDto } from './dto/query-quiz.dto';
import { RequirePolicy } from '../common/access/access.decorator';
import { CmsAction, CmsResource } from '../common/access/cms-rbac.policy';
import { currentUser } from '../common/access/roles.guard';

interface AuthenticatedQuizRequest extends Request {
  user?: { userId?: string };
}

const QUIZ_ID_PARAM = {
  name: 'id',
  description: 'UUID của đề Quiz',
  type: String,
};

@ApiTags('Quizzes - Quản lý bộ đề thi & ôn tập độc lập')
@Controller('quizzes')
export class StandaloneQuizController {
  constructor(
    private readonly quizService: QuizService,
    private readonly quizStatisticsService: QuizStatisticsService,
    private readonly quizSessionService: QuizSessionService,
  ) {}

  private extractUserId(req: AuthenticatedQuizRequest): string {
    const userId = req.user?.userId?.trim();
    if (!userId) {
      throw new UnauthorizedException('Không xác định được người dùng');
    }
    return userId;
  }

  @Get(':id/session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Lấy phiên làm bài trắc nghiệm đang dở từ Redis (khôi phục khi F5)',
  })
  @ApiParam(QUIZ_ID_PARAM)
  getActiveSession(
    @Param('id') id: string,
    @Req() req: AuthenticatedQuizRequest,
  ) {
    return this.quizSessionService.getSession(this.extractUserId(req), id);
  }

  @Post(':id/session/start')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Khởi tạo hoặc tiếp tục phiên làm bài trên Redis (chống F5 reset giờ)',
  })
  @ApiParam(QUIZ_ID_PARAM)
  startSession(
    @Param('id') id: string,
    @Body() dto: StartQuizSessionDto,
    @Req() req: AuthenticatedQuizRequest,
  ) {
    return this.quizSessionService.startOrResumeSession(
      this.extractUserId(req),
      id,
      dto,
    );
  }

  @Put(':id/session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Lưu nháp đáp án bài thi đang làm vào Redis',
  })
  @ApiParam(QUIZ_ID_PARAM)
  saveSessionDraft(
    @Param('id') id: string,
    @Body() dto: SaveQuizSessionDraftDto,
    @Req() req: AuthenticatedQuizRequest,
  ) {
    return this.quizSessionService.saveDraft(this.extractUserId(req), id, dto);
  }

  @Delete(':id/session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa phiên làm bài đang dở trên Redis (sau khi nộp hoặc bỏ bài)',
  })
  @ApiParam(QUIZ_ID_PARAM)
  clearSession(@Param('id') id: string, @Req() req: AuthenticatedQuizRequest) {
    return this.quizSessionService.clearSession(this.extractUserId(req), id);
  }

  @Get()
  @RequirePolicy(CmsResource.QUIZ, CmsAction.READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Lấy danh sách tất cả các đề Quiz trong hệ thống',
    description:
      'Hỗ trợ tìm kiếm theo tiêu đề, lọc theo chuyên đề, bài học và phân trang.',
  })
  async findAll(@Query() query: QueryQuizDto, @Req() req: Request) {
    return this.quizService.findAll(query, currentUser(req));
  }

  @Get(':id')
  @RequirePolicy(CmsResource.QUIZ, CmsAction.READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Lấy chi tiết một đề Quiz theo ID' })
  @ApiParam(QUIZ_ID_PARAM)
  async findOne(@Param('id') id: string, @Req() req: Request) {
    return this.quizService.findById(id, currentUser(req));
  }

  @Get(':id/statistics')
  @RequirePolicy(CmsResource.QUIZ, CmsAction.READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Thống kê kết quả đề: tổng lượt làm, tỷ lệ đúng từng câu',
  })
  @ApiParam(QUIZ_ID_PARAM)
  getStatistics(@Param('id') id: string): Promise<QuizStatistics> {
    return this.quizStatisticsService.getQuizStatistics(id);
  }

  @Post()
  @RequirePolicy(CmsResource.QUIZ, CmsAction.CREATE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Tạo mới một đề Quiz độc lập',
    description:
      'Có thể tổng hợp câu hỏi từ Ngân hàng câu hỏi hoặc tạo mới trực tiếp trong đề.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Tạo đề Quiz thành công',
  })
  async create(@Body() dto: CreateStandaloneQuizDto, @Req() req: Request) {
    return this.quizService.createStandalone(dto, currentUser(req));
  }

  @Put(':id')
  @RequirePolicy(CmsResource.QUIZ, CmsAction.UPDATE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật đề Quiz độc lập theo ID' })
  @ApiParam(QUIZ_ID_PARAM)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateStandaloneQuizDto,
    @Req() req: Request,
  ) {
    return this.quizService.updateStandalone(id, dto, currentUser(req));
  }

  @Patch(':id/archive')
  @RequirePolicy(CmsResource.QUIZ, CmsAction.ARCHIVE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Lưu trữ hoặc xuất bản lại đề Quiz (chỉ ADMIN)',
  })
  @ApiParam(QUIZ_ID_PARAM)
  async archive(
    @Param('id') id: string,
    @Body() dto: ArchiveQuizDto,
    @Req() req: Request,
  ) {
    return this.quizService.archiveQuiz(id, dto, currentUser(req));
  }

  @Delete(':id')
  @RequirePolicy(CmsResource.QUIZ, CmsAction.DELETE)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xóa đề Quiz theo ID' })
  @ApiParam(QUIZ_ID_PARAM)
  async remove(@Param('id') id: string, @Req() req: Request) {
    return this.quizService.removeById(id, currentUser(req));
  }
}
