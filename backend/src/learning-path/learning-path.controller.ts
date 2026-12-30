import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LearningPathService } from './learning-path.service';
import {
  CreateLearningPathDto,
  ReviewLearningPathDto,
  UpdateLearningPathDto,
} from './dto/create-learning-path.dto';
import {
  BatchTrackStagesStatusDto,
  CreateCurriculumTrackDto,
  ReviewCurriculumTrackDto,
  UpdateCurriculumTrackDto,
} from './dto/curriculum-track.dto';
import { CreateChapterDto, UpdateChapterDto } from './dto/create-chapter.dto';
import {
  AddLessonsToChapterDto,
  ReorderChapterLessonsDto,
  SetChapterQuizzesDto,
} from './dto/chapter-lesson-action.dto';
import { ROLE_GROUPS } from '../common/access/access.constant';
import { ContentWrite, RequireRoles } from '../common/access/access.decorator';
import { isStaffActor } from '../common/access/content-ownership.policy';
import { currentUser } from '../common/access/roles.guard';
import { OptionalAuthGuard } from '../common/guards/optional-auth.guard';

@ApiTags('Learning Paths - Lộ trình học & Cấu trúc chương')
@Controller('learning-paths')
export class LearningPathController {
  constructor(private readonly service: LearningPathService) {}

  // ==========================================
  // 0. CURRICULUM TRACK ROUTES (MẠCH TIẾN TRÌNH)
  // ==========================================

  @Get('tracks')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Lấy danh sách các mạch tiến trình cốt lõi' })
  findAllTracks(@Req() req: Request) {
    return this.service.findAllTracks(currentUser(req));
  }

  @Post('tracks')
  @ContentWrite({ model: 'learningPath' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo mạch tiến trình mới' })
  createTrack(@Body() dto: CreateCurriculumTrackDto, @Req() req: Request) {
    return this.service.createTrack(dto, currentUser(req));
  }

  @Put('tracks/:id')
  @ContentWrite({ model: 'curriculumTrack', idParam: 'id' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật mạch tiến trình' })
  updateTrack(
    @Param('id') id: string,
    @Body() dto: UpdateCurriculumTrackDto,
    @Req() req: Request,
  ) {
    return this.service.updateTrack(id, dto, currentUser(req));
  }

  @Post('tracks/:id/batch-status')
  @ContentWrite({ model: 'learningPath' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Gửi duyệt hàng loạt các chặng nháp trong mạch (kèm bài học nháp)',
  })
  batchTransitionTrackStages(
    @Param('id') id: string,
    @Body() dto: BatchTrackStagesStatusDto,
    @Req() req: Request,
  ) {
    return this.service.batchTransitionTrackStages(id, dto, currentUser(req));
  }

  @Post('tracks/:id/review')
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Duyệt hoặc từ chối toàn bộ các chặng đang chờ duyệt trong mạch',
  })
  reviewTrack(
    @Param('id') id: string,
    @Body() dto: ReviewCurriculumTrackDto,
    @Req() req: Request,
  ) {
    return this.service.reviewTrack(id, dto, currentUser(req));
  }

  @Delete('tracks/:id')
  @ContentWrite({ model: 'curriculumTrack', idParam: 'id' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa mạch tiến trình' })
  deleteTrack(@Param('id') id: string, @Req() req: Request) {
    return this.service.deleteTrack(id, currentUser(req));
  }

  // ==========================================
  // 1. LEARNING PATH ROUTES
  // ==========================================

  @Get()
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary:
      'Lấy danh sách tất cả các lộ trình học (khách chỉ nhận lộ trình PUBLISHED)',
  })
  findAllPaths(@Req() req: Request) {
    const actor = currentUser(req);
    return this.service.findAllPaths({
      publishedOnly: !isStaffActor(actor),
      actor,
    });
  }

  @Get(':id')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary:
      'Lấy chi tiết một lộ trình học kèm các chương và bài học (khách chỉ nhận nội dung PUBLISHED)',
  })
  findPathById(@Param('id') id: string, @Req() req: Request) {
    const actor = currentUser(req);
    return this.service.findPathById(id, {
      publishedOnly: !isStaffActor(actor),
      actor,
    });
  }

  @Post()
  @ContentWrite({ model: 'learningPath' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo lộ trình học mới' })
  createPath(@Body() dto: CreateLearningPathDto, @Req() req: Request) {
    return this.service.createPath(dto, currentUser(req));
  }

  @Put(':id')
  @ContentWrite({ model: 'learningPath', idParam: 'id', versioned: true })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật lộ trình học' })
  updatePath(
    @Param('id') id: string,
    @Body() dto: UpdateLearningPathDto,
    @Req() req: Request,
  ) {
    return this.service.updatePath(id, dto, currentUser(req));
  }

  @Patch(':id/review')
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Duyệt hoặc từ chối lộ trình học đang chờ duyệt' })
  reviewPath(
    @Param('id') id: string,
    @Body() dto: ReviewLearningPathDto,
    @Req() req: Request,
  ) {
    return this.service.reviewPath(id, dto, currentUser(req));
  }

  @Delete(':id')
  @ContentWrite({ model: 'learningPath', idParam: 'id' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa lộ trình học' })
  deletePath(@Param('id') id: string, @Req() req: Request) {
    return this.service.deletePath(id, currentUser(req));
  }

  // ==========================================
  // 2. CHAPTER ROUTES
  // ==========================================

  @Post('chapters')
  @ContentWrite({ model: 'chapter' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo chương học mới trong lộ trình' })
  createChapter(@Body() dto: CreateChapterDto, @Req() req: Request) {
    return this.service.createChapter(dto, currentUser(req));
  }

  @Put('chapters/:id')
  @ContentWrite({ model: 'chapter', idParam: 'id', versioned: true })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật chương học' })
  updateChapter(
    @Param('id') id: string,
    @Body() dto: UpdateChapterDto,
    @Req() req: Request,
  ) {
    return this.service.updateChapter(id, dto, currentUser(req));
  }

  @Delete('chapters/:id')
  @ContentWrite({ model: 'chapter', idParam: 'id' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa chương học' })
  deleteChapter(@Param('id') id: string, @Req() req: Request) {
    return this.service.deleteChapter(id, currentUser(req));
  }

  // ==========================================
  // 3. CHAPTER LESSONS (GOM BÀI VÀ SẮP XẾP)
  // ==========================================

  @Post('chapters/:chapterId/lessons')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Gom bài học từ thư viện vào chương' })
  addLessonsToChapter(
    @Param('chapterId') chapterId: string,
    @Body() dto: AddLessonsToChapterDto,
    @Req() req: Request,
  ) {
    return this.service.addLessonsToChapter(
      chapterId,
      dto.lessonIds,
      currentUser(req),
    );
  }

  @Delete('chapters/:chapterId/lessons/:lessonId')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Gỡ bài học khỏi chương (giữ nguyên bài trong thư viện)',
  })
  removeLessonFromChapter(
    @Param('chapterId') chapterId: string,
    @Param('lessonId') lessonId: string,
    @Req() req: Request,
  ) {
    return this.service.removeLessonFromChapter(
      chapterId,
      lessonId,
      currentUser(req),
    );
  }

  @Put('chapters/:chapterId/lessons/reorder')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kéo thả sắp xếp lại thứ tự bài học trong chương' })
  reorderChapterLessons(
    @Param('chapterId') chapterId: string,
    @Body() dto: ReorderChapterLessonsDto,
    @Req() req: Request,
  ) {
    return this.service.reorderChapterLessons(chapterId, dto, currentUser(req));
  }

  @Put('chapters/:chapterId/quizzes')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cập nhật danh sách đề kiểm tra của chương (0..N đề, thứ tự, điểm đạt, cờ bắt buộc)',
  })
  setChapterQuizzes(
    @Param('chapterId') chapterId: string,
    @Body() dto: SetChapterQuizzesDto,
    @Req() req: Request,
  ) {
    return this.service.setChapterQuizzes(
      chapterId,
      dto.items,
      currentUser(req),
    );
  }
}
