import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ContentWrite, RequireRoles } from '../common/access/access.decorator';
import { ROLE_GROUPS } from '../common/access/access.constant';
import { currentUser } from '../common/access/roles.guard';
import {
  CreateTimelineDto,
  QueryTimelineDto,
  ReviewTimelineDto,
  UpdateTimelineDto,
} from './dto/timeline.dto';
import {
  CreateTimelineMapPinDto,
  UpdateTimelineMapPinDto,
} from './dto/timeline-map-pin.dto';
import { SaveTimelineMapTerritoriesDto } from './dto/timeline-map-territory.dto';
import { SaveTimelineMapRoutesDto } from './dto/timeline-map-route.dto';
import { TimelineMapPinService } from './timeline-map-pin.service';
import { TimelineService } from './timeline.service';

/** API CMS cho dòng thời gian. Trang công khai dùng /public/timelines. */
@ApiTags('Timelines (Dòng thời gian)')
@Controller('timelines')
export class TimelineController {
  constructor(
    private readonly timelineService: TimelineService,
    private readonly mapPinService: TimelineMapPinService,
  ) {}

  @Get()
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({ summary: 'Danh sách dòng thời gian (kèm số mốc)' })
  findAll(@Query() query: QueryTimelineDto, @Req() req: Request) {
    return this.timelineService.findAll(query, currentUser(req));
  }

  @Get(':id')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({ summary: 'Chi tiết dòng thời gian kèm toàn bộ mốc' })
  findOne(@Param('id') id: string, @Req() req: Request) {
    return this.timelineService.findOne(id, currentUser(req));
  }

  @Post()
  @ContentWrite({ model: 'timeline' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({ summary: 'Tạo dòng thời gian (có thể kèm mốc)' })
  create(@Body() dto: CreateTimelineDto, @Req() req: Request) {
    return this.timelineService.create(dto, currentUser(req));
  }

  @Patch(':id')
  @ContentWrite({ model: 'timeline', idParam: 'id', versioned: true })
  @ApiOperation({
    summary: 'Cập nhật dòng thời gian; gửi `nodes` để thay toàn bộ mốc',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTimelineDto,
    @Req() req: Request,
  ) {
    return this.timelineService.update(id, dto, currentUser(req));
  }

  @Patch(':id/review')
  @RequireRoles(...ROLE_GROUPS.CONTENT_REVIEWERS)
  @ApiOperation({
    summary: 'Duyệt hoặc từ chối dòng thời gian đang chờ duyệt (4-Eyes)',
  })
  review(
    @Param('id') id: string,
    @Body() dto: ReviewTimelineDto,
    @Req() req: Request,
  ) {
    return this.timelineService.review(id, dto, currentUser(req));
  }

  @Delete(':id')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @ApiOperation({ summary: 'Xoá dòng thời gian' })
  remove(@Param('id') id: string, @Req() req: Request) {
    return this.timelineService.remove(id, currentUser(req));
  }

  @Get(':id/map-pins')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({ summary: 'Danh sách ghim bản đồ thuộc dòng thời gian' })
  listMapPins(@Param('id') id: string, @Req() req: Request) {
    return this.mapPinService.listByTimeline(id, currentUser(req));
  }

  @Post(':id/map-pins')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({ summary: 'Tạo ghim bản đồ mới gắn với dòng thời gian' })
  createMapPin(
    @Param('id') id: string,
    @Body() dto: CreateTimelineMapPinDto,
    @Req() req: Request,
  ) {
    return this.mapPinService.create(id, dto, currentUser(req));
  }

  @Patch(':id/map-pins/:pinId')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({ summary: 'Cập nhật ghim bản đồ của dòng thời gian' })
  updateMapPin(
    @Param('id') id: string,
    @Param('pinId') pinId: string,
    @Body() dto: UpdateTimelineMapPinDto,
    @Req() req: Request,
  ) {
    return this.mapPinService.update(id, pinId, dto, currentUser(req));
  }

  @Delete(':id/map-pins/:pinId')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({ summary: 'Xoá ghim bản đồ khỏi dòng thời gian' })
  removeMapPin(
    @Param('id') id: string,
    @Param('pinId') pinId: string,
    @Req() req: Request,
  ) {
    return this.mapPinService.remove(id, pinId, currentUser(req));
  }

  @Get(':id/map-territories')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({
    summary: 'Danh sách vùng ranh giới lãnh thổ (GeoJSON) của dòng thời gian',
  })
  getMapTerritories(@Param('id') id: string, @Req() req: Request) {
    return this.mapPinService.getTerritoriesByTimeline(id, currentUser(req));
  }

  @Put(':id/map-territories')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({
    summary: 'Lưu toàn bộ vùng ranh giới lãnh thổ (GeoJSON) của dòng thời gian',
  })
  saveMapTerritories(
    @Param('id') id: string,
    @Body() dto: SaveTimelineMapTerritoriesDto,
    @Req() req: Request,
  ) {
    return this.mapPinService.saveTerritoriesByTimeline(
      id,
      dto.territories,
      currentUser(req),
    );
  }

  @Get(':id/map-routes')
  @RequireRoles(...ROLE_GROUPS.STAFF)
  @ApiOperation({
    summary:
      'Danh sách tuyến đường / mũi tên diễn tiến giữa các ghim của dòng thời gian',
  })
  getMapRoutes(@Param('id') id: string, @Req() req: Request) {
    return this.mapPinService.getRoutesByTimeline(id, currentUser(req));
  }

  @Put(':id/map-routes')
  @ContentWrite({ model: 'timeline', idParam: 'id' })
  @RequireRoles(...ROLE_GROUPS.CONTENT_AUTHORS)
  @ApiOperation({
    summary: 'Lưu toàn bộ tuyến đường / mũi tên diễn tiến của dòng thời gian',
  })
  saveMapRoutes(
    @Param('id') id: string,
    @Body() dto: SaveTimelineMapRoutesDto,
    @Req() req: Request,
  ) {
    return this.mapPinService.saveRoutesByTimeline(
      id,
      dto.routes,
      currentUser(req),
    );
  }
}
