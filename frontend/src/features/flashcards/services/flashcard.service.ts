import api from '@/services/api';
import type {
  AiProvenanceSummary,
  AiWebSource,
} from '@/features/ai-sources/services/ai-source.service';
import {
  AiGeneratorEngine,
  FLASHCARD_API,
  FlashcardRating,
} from '../constants/flashcard.constants';

const unwrap = <T,>(res: { data: { data: T } }): T => res.data.data;

export interface FlashcardDeck {
  id: string;
  title: string;
  description: string | null;
  totalCards: number;
  dueCards: number;
  dueReviewCards?: number;
  newCards?: number;
  learningCards?: number;
  masteredCards?: number;
  nextDueAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  deckTitle?: string;
  front: string;
  back: string;
  sourceNoteId: string | null;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MixedDueCardsResponse {
  cards: FlashcardItem[];
  totalDueCount: number;
  hasMore: boolean;
}

export interface GeneratedCardDraft {
  front: string;
  back: string;
  sourceNoteId?: string;
  sourceHint?: string;
  sourceTitles?: string[];
}

export interface GeneratedFlashcardPreview {
  deckTitle: string;
  cards: GeneratedCardDraft[];
  engine: AiGeneratorEngine;
  noteCount: number;
  articleCount: number;
  lessonCount?: number;
  wrongQuizCount: number;
  usedGoogleSearch?: boolean;
  webSources?: AiWebSource[];
  webSearchQueries?: string[];
  pipelineSteps?: string[];
  provenance?: AiProvenanceSummary;
}

export interface AddCardsBatchResult {
  deckId: string;
  addedCount: number;
  skippedCount: number;
  totalCards: number;
}

export const FlashcardApiService = {
  async getAllDueCards(): Promise<MixedDueCardsResponse> {
    return unwrap(await api.get(FLASHCARD_API.ALL_DUE));
  },
  async listDecks(): Promise<FlashcardDeck[]> {
    return unwrap(await api.get(FLASHCARD_API.DECKS));
  },
  async createDeck(input: {
    title: string;
    description?: string;
  }): Promise<FlashcardDeck> {
    return unwrap(await api.post(FLASHCARD_API.DECKS, input));
  },
  async createDeckBatch(input: {
    title: string;
    description?: string;
    cards: GeneratedCardDraft[];
  }): Promise<FlashcardDeck> {
    return unwrap(await api.post(FLASHCARD_API.DECKS_BATCH, input));
  },
  async addCardsBatch(
    deckId: string,
    input: { cards: GeneratedCardDraft[] },
  ): Promise<AddCardsBatchResult> {
    return unwrap(await api.post(FLASHCARD_API.DECK_CARDS_BATCH(deckId), input));
  },
  async generatePreview(input: {
    topicHint?: string;
    includeNotes?: boolean;
    includeWrongQuizzes?: boolean;
    articleIds?: string[];
    lessonIds?: string[];
    noteIds?: string[];
    wrongQuestionIds?: string[];
    useGoogleSearch?: boolean;
    useRagExpansion?: boolean;
    maxCards?: number;
  }): Promise<GeneratedFlashcardPreview> {
    return unwrap(await api.post(FLASHCARD_API.GENERATE_PREVIEW, input));
  },
  async deleteDeck(deckId: string): Promise<void> {
    await api.delete(FLASHCARD_API.DECK(deckId));
  },
  async listCards(deckId: string): Promise<FlashcardItem[]> {
    return unwrap(await api.get(FLASHCARD_API.DECK_CARDS(deckId)));
  },
  async listDueCards(deckId: string): Promise<FlashcardItem[]> {
    return unwrap(await api.get(FLASHCARD_API.DECK_DUE(deckId)));
  },
  async createCard(
    deckId: string,
    input: { front: string; back: string; sourceNoteId?: string },
  ): Promise<FlashcardItem> {
    return unwrap(await api.post(FLASHCARD_API.DECK_CARDS(deckId), input));
  },
  async updateCard(
    cardId: string,
    input: { front?: string; back?: string },
  ): Promise<FlashcardItem> {
    return unwrap(await api.patch(FLASHCARD_API.CARD(cardId), input));
  },
  async deleteCard(cardId: string): Promise<void> {
    await api.delete(FLASHCARD_API.CARD(cardId));
  },
  async reviewCard(
    cardId: string,
    rating: FlashcardRating,
  ): Promise<FlashcardItem> {
    return unwrap(await api.post(FLASHCARD_API.CARD_REVIEW(cardId), { rating }));
  },
};
