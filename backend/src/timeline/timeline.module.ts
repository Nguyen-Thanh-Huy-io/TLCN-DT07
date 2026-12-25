import { Module } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { SlugService } from '../common/services/slug.service';
import { TimelineController } from './timeline.controller';
import { TimelineMapPinService } from './timeline-map-pin.service';
import { TimelineService } from './timeline.service';

@Module({
  controllers: [TimelineController],
  providers: [
    TimelineService,
    TimelineMapPinService,
    PrismaService,
    RedisService,
    SlugService,
  ],
  exports: [TimelineService, TimelineMapPinService],
})
export class TimelineModule {}
