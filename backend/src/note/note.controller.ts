import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Logger,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  extractBearerToken,
  verifyAccessTokenWithState,
} from '../common/guards/token-verification.util';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { CreateNoteDto, QueryNoteDto, UpdateNoteDto } from './dto/note.dto';
import { NoteService } from './note.service';

const X_GUEST_ID_HEADER = 'x-guest-id';

@ApiTags('Notes (Ghi chú bài học & bài viết)')
@Controller('notes')
export class NoteController {
  private readonly logger = new Logger(NoteController.name);

  constructor(
    private readonly noteService: NoteService,
    private readonly redisService: RedisService,
    private readonly prismaService: PrismaService,
  ) {}

  private async extractUserId(req: Request): Promise<string | undefined> {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) return undefined;
    try {
      const payload = await verifyAccessTokenWithState(
        token,
        this.redisService,
        this.prismaService,
      );
      return payload.userId;
    } catch (err) {
      this.logger.warn(
        `Optional auth verification failed on note endpoint: ${err instanceof Error ? err.message : String(err)}`,
      );
      return undefined;
    }
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách ghi chú theo bài viết / bài học' })
  async findAll(
    @Req() req: Request,
    @Query() query: QueryNoteDto,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ) {
    const userId = await this.extractUserId(req);
    const guestId = query.guestId || guestHeader;
    return this.noteService.findAll(userId, { ...query, guestId });
  }

  @Get('labels')
  @ApiOperation({ summary: 'Nhãn ghi chú người học đã dùng (gợi ý khi gõ)' })
  async findLabels(
    @Req() req: Request,
    @Query('guestId') guestQuery?: string,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ): Promise<string[]> {
    const userId = await this.extractUserId(req);
    return this.noteService.findLabels(userId, guestQuery || guestHeader);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết một ghi chú' })
  async findOne(
    @Param('id') id: string,
    @Req() req: Request,
    @Query('guestId') guestQuery?: string,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ) {
    const userId = await this.extractUserId(req);
    const guestId = guestQuery || guestHeader;
    return this.noteService.findOne(id, userId, guestId);
  }

  @Post()
  @ApiOperation({
    summary: 'Tạo ghi chú mới (hỗ trợ cả người dùng đăng nhập & khách)',
  })
  async create(
    @Body() dto: CreateNoteDto,
    @Req() req: Request,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ) {
    const userId = await this.extractUserId(req);
    const guestId = dto.guestId || guestHeader;
    return this.noteService.create({ ...dto, guestId }, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật nội dung / màu sắc ghi chú' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
    @Req() req: Request,
    @Query('guestId') guestQuery?: string,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ) {
    const userId = await this.extractUserId(req);
    const guestId = guestQuery || guestHeader;
    return this.noteService.update(id, dto, userId, guestId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xoá một ghi chú' })
  async remove(
    @Param('id') id: string,
    @Req() req: Request,
    @Query('guestId') guestQuery?: string,
    @Headers(X_GUEST_ID_HEADER) guestHeader?: string,
  ) {
    const userId = await this.extractUserId(req);
    const guestId = guestQuery || guestHeader;
    return this.noteService.remove(id, userId, guestId);
  }
}
