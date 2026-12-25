import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LearningPathService } from './learning-path.service';
import {
  CreateLearningPathDto,
  UpdateLearningPathDto,
} from './dto/create-learning-path.dto';
import {
  CreateCurriculumTrackDto,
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

@ApiTags('Learning Paths - Lộ trình học & Cấu trúc chương')
@Controller('learning-paths')
export class LearningPathController {
  constructor(private readonly service: LearningPathService) {}

  // ==========================================
  // 0. CURRICULUM TRACK ROUTES (MẠCH TIẾN TRÌNH)
  // ==========================================

  @Get('tracks')
  @ApiOperation({ summary: 'Lấy danh sách các mạch tiến trình cốt lõi' })
  findAllTracks() {
    return this.service.findAllTracks();
  }

  @Post('tracks')
  @ContentWrite({ model: 'learningPath' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo mạch tiến trình mới' })
  createTrack(@Body() dto: CreateCurriculumTrackDto) {
    return this.service.createTrack(dto);
  }

  @Put('tracks/:id')
  @ContentWrite({ model: 'learningPath' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật mạch tiến trình' })
  updateTrack(@Param('id') id: string, @Body() dto: UpdateCurriculumTrackDto) {
    return this.service.updateTrack(id, dto);
  }

  @Delete('tracks/:id')
  @ContentWrite({ model: 'learningPath' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa mạch tiến trình' })
  deleteTrack(@Param('id') id: string) {
    return this.service.deleteTrack(id);
  }

  // ==========================================
  // 1. LEARNING PATH ROUTES
  // ==========================================

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách tất cả các lộ trình học' })
  findAllPaths() {
    return this.service.findAllPaths();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết một lộ trình học kèm các chương và bài học',
  })
  findPathById(@Param('id') id: string) {
    return this.service.findPathById(id);
  }

  @Post()
  @ContentWrite({ model: 'learningPath' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo lộ trình học mới' })
  createPath(@Body() dto: CreateLearningPathDto) {
    return this.service.createPath(dto);
  }

  @Put(':id')
  @ContentWrite({ model: 'learningPath', idParam: 'id', versioned: true })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật lộ trình học' })
  updatePath(@Param('id') id: string, @Body() dto: UpdateLearningPathDto) {
    return this.service.updatePath(id, dto);
  }

  @Delete(':id')
  @ContentWrite({ model: 'learningPath', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa lộ trình học' })
  deletePath(@Param('id') id: string) {
    return this.service.deletePath(id);
  }

  // ==========================================
  // 2. CHAPTER ROUTES
  // ==========================================

  @Post('chapters')
  @ContentWrite({ model: 'chapter' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Tạo chương học mới trong lộ trình' })
  createChapter(@Body() dto: CreateChapterDto) {
    return this.service.createChapter(dto);
  }

  @Put('chapters/:id')
  @ContentWrite({ model: 'chapter', idParam: 'id', versioned: true })
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cập nhật chương học' })
  updateChapter(@Param('id') id: string, @Body() dto: UpdateChapterDto) {
    return this.service.updateChapter(id, dto);
  }

  @Delete('chapters/:id')
  @ContentWrite({ model: 'chapter', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Xóa chương học' })
  deleteChapter(@Param('id') id: string) {
    return this.service.deleteChapter(id);
  }

  // ==========================================
  // 3. CHAPTER LESSONS (GOM BÀI VÀ SẮP XẾP)
  // ==========================================

  @Post('chapters/:chapterId/lessons')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Gom bài học từ thư viện vào chương' })
  addLessonsToChapter(
    @Param('chapterId') chapterId: string,
    @Body() dto: AddLessonsToChapterDto,
  ) {
    return this.service.addLessonsToChapter(chapterId, dto.lessonIds);
  }

  @Delete('chapters/:chapterId/lessons/:lessonId')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Gỡ bài học khỏi chương (giữ nguyên bài trong thư viện)',
  })
  removeLessonFromChapter(
    @Param('chapterId') chapterId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.service.removeLessonFromChapter(chapterId, lessonId);
  }

  @Put('chapters/:chapterId/lessons/reorder')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kéo thả sắp xếp lại thứ tự bài học trong chương' })
  reorderChapterLessons(
    @Param('chapterId') chapterId: string,
    @Body() dto: ReorderChapterLessonsDto,
  ) {
    return this.service.reorderChapterLessons(chapterId, dto);
  }

  @Put('chapters/:chapterId/quizzes')
  @ContentWrite({ model: 'chapter', idParam: 'chapterId' })
  @RequireRoles(...ROLE_GROUPS.REVIEWERS)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cập nhật danh sách đề kiểm tra của chương (0..N đề, thứ tự, điểm đạt, cờ bắt buộc)',
  })
  setChapterQuizzes(
    @Param('chapterId') chapterId: string,
    @Body() dto: SetChapterQuizzesDto,
  ) {
    return this.service.setChapterQuizzes(chapterId, dto.items);
  }
}
