import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import {
  AddCardsBatchDto,
  CreateCardDto,
  CreateDeckBatchDto,
  CreateDeckDto,
  GenerateFlashcardsDto,
  ReviewCardDto,
  UpdateCardDto,
  UpdateDeckDto,
} from './dto/flashcard.dto';
import { FlashcardAiService } from './flashcard-ai.service';
import { FLASHCARD_ROUTES } from './flashcard.constant';
import { FlashcardService } from './flashcard.service';

interface AuthedRequest {
  user: { userId: string };
}

@ApiTags('Flashcards - Thẻ ghi nhớ SM-2')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard)
@Controller(FLASHCARD_ROUTES.ROOT)
export class FlashcardController {
  constructor(
    private readonly flashcardService: FlashcardService,
    private readonly flashcardAiService: FlashcardAiService,
  ) {}

  @Post(FLASHCARD_ROUTES.GENERATE_PREVIEW)
  @ApiOperation({
    summary:
      'AI phân tích chủ đề, ghi chú, bài viết đã lưu và câu làm sai để gợi ý bộ thẻ',
  })
  generatePreview(
    @Req() req: AuthedRequest,
    @Body() dto: GenerateFlashcardsDto,
  ) {
    return this.flashcardAiService.generatePreview(req.user.userId, dto);
  }

  @Get(FLASHCARD_ROUTES.ALL_DUE)
  @ApiOperation({
    summary:
      'Danh sách tối đa 30 thẻ đến hạn ôn tập tổng hợp từ tất cả bộ thẻ (ưu tiên thẻ khó/quên)',
  })
  listAllDueCards(@Req() req: AuthedRequest) {
    return this.flashcardService.listAllDueCards(req.user.userId);
  }

  @Get(FLASHCARD_ROUTES.DECKS)
  @ApiOperation({ summary: 'Danh sách bộ thẻ và số thẻ cần ôn hôm nay' })
  listDecks(@Req() req: AuthedRequest) {
    return this.flashcardService.listDecks(req.user.userId);
  }

  @Post(FLASHCARD_ROUTES.DECKS)
  @ApiOperation({ summary: 'Tạo bộ thẻ mới' })
  createDeck(@Req() req: AuthedRequest, @Body() dto: CreateDeckDto) {
    return this.flashcardService.createDeck(req.user.userId, dto);
  }

  @Post(FLASHCARD_ROUTES.DECKS_BATCH)
  @ApiOperation({ summary: 'Lưu bộ thẻ kèm danh sách thẻ vừa được AI sinh' })
  createDeckBatch(@Req() req: AuthedRequest, @Body() dto: CreateDeckBatchDto) {
    return this.flashcardService.createDeckBatch(req.user.userId, dto);
  }

  @Post(FLASHCARD_ROUTES.DECK_CARDS_BATCH)
  @ApiOperation({
    summary: 'Gộp thêm danh sách thẻ mới vào bộ thẻ có sẵn (bỏ qua thẻ trùng)',
  })
  addCardsBatch(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
    @Body() dto: AddCardsBatchDto,
  ) {
    return this.flashcardService.addCardsBatch(req.user.userId, deckId, dto);
  }

  @Patch(FLASHCARD_ROUTES.DECK)
  @ApiOperation({ summary: 'Cập nhật tên / mô tả bộ thẻ' })
  updateDeck(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
    @Body() dto: UpdateDeckDto,
  ) {
    return this.flashcardService.updateDeck(req.user.userId, deckId, dto);
  }

  @Delete(FLASHCARD_ROUTES.DECK)
  @ApiOperation({ summary: 'Xoá bộ thẻ và toàn bộ thẻ bên trong' })
  deleteDeck(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
  ) {
    return this.flashcardService.deleteDeck(req.user.userId, deckId);
  }

  @Get(FLASHCARD_ROUTES.DECK_CARDS)
  @ApiOperation({ summary: 'Danh sách toàn bộ thẻ trong bộ' })
  listCards(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
  ) {
    return this.flashcardService.listCards(req.user.userId, deckId);
  }

  @Get(FLASHCARD_ROUTES.DECK_DUE)
  @ApiOperation({ summary: 'Danh sách thẻ đến hạn ôn tập trong bộ' })
  listDueCards(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
  ) {
    return this.flashcardService.listDueCards(req.user.userId, deckId);
  }

  @Post(FLASHCARD_ROUTES.DECK_CARDS)
  @ApiOperation({ summary: 'Thêm thẻ mới vào bộ' })
  createCard(
    @Req() req: AuthedRequest,
    @Param('deckId', ParseUUIDPipe) deckId: string,
    @Body() dto: CreateCardDto,
  ) {
    return this.flashcardService.createCard(req.user.userId, deckId, dto);
  }

  @Patch(FLASHCARD_ROUTES.CARD)
  @ApiOperation({ summary: 'Sửa nội dung thẻ' })
  updateCard(
    @Req() req: AuthedRequest,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Body() dto: UpdateCardDto,
  ) {
    return this.flashcardService.updateCard(req.user.userId, cardId, dto);
  }

  @Delete(FLASHCARD_ROUTES.CARD)
  @ApiOperation({ summary: 'Xoá một thẻ' })
  deleteCard(
    @Req() req: AuthedRequest,
    @Param('cardId', ParseUUIDPipe) cardId: string,
  ) {
    return this.flashcardService.deleteCard(req.user.userId, cardId);
  }

  @Post(FLASHCARD_ROUTES.CARD_REVIEW)
  @ApiOperation({ summary: 'Chấm điểm ôn tập SM-2 và tính lịch ôn tiếp theo' })
  reviewCard(
    @Req() req: AuthedRequest,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Body() dto: ReviewCardDto,
  ) {
    return this.flashcardService.reviewCard(
      req.user.userId,
      cardId,
      dto.rating,
    );
  }
}
