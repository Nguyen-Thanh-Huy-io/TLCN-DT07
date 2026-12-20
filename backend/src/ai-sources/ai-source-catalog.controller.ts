import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { AI_SOURCE_ROUTES } from './ai-source.constant';
import { AiSourceCatalogService } from './ai-source-catalog.service';
import { QueryAiSourceCatalogDto } from './dto/ai-source-catalog.dto';

interface AuthedRequest {
  user: { userId: string };
}

@ApiTags('AI Sources - Nguồn tài liệu cho Flashcard & Mindmap AI')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard)
@Controller(AI_SOURCE_ROUTES.ROOT)
export class AiSourceCatalogController {
  constructor(private readonly catalogService: AiSourceCatalogService) {}

  @Get(AI_SOURCE_ROUTES.CATALOG)
  @ApiOperation({
    summary:
      'Tra cứu danh mục Bài viết, Bài học, Ghi chú và Câu làm sai để chọn đích danh cho AI',
  })
  searchCatalog(
    @Req() req: AuthedRequest,
    @Query() query: QueryAiSourceCatalogDto,
  ) {
    return this.catalogService.searchCatalog(req.user.userId, query);
  }
}
