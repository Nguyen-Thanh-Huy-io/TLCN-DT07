import { Module } from '@nestjs/common';
import { QueueModule } from '../common/modules/queue.module';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { NotificationController } from './notification.controller';
import { NotificationGateway } from './notification.gateway';
import { NotificationService } from './notification.service';
import { AuthorPublishListener } from './author-publish.listener';
import { ContentReviewListener } from './content-review.listener';
import { UserRoleChangeListener } from './user-role-change.listener';

@Module({
  imports: [QueueModule],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    NotificationGateway,
    AuthorPublishListener,
    ContentReviewListener,
    UserRoleChangeListener,
    PrismaService,
    RedisService,
  ],
  exports: [NotificationService, NotificationGateway],
})
export class NotificationModule {}
