'use client';

import React from 'react';
import { Archive, RotateCcw, Upload } from 'lucide-react';
import { QuizStatusEnum } from '@/constants/enums';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import { QUIZ_READONLY_TOOLTIP } from '../utils/practice-quiz.helper';

type PersistedQuizStatus = Exclude<QuizStatusEnum, QuizStatusEnum.ALL>;

interface QuizStatusActionConfig {
  nextStatus: PersistedQuizStatus;
  title: string;
  hoverClass: string;
  Icon: React.ComponentType<{ size?: number }>;
}

const QUIZ_STATUS_ACTION_MAP: Record<PersistedQuizStatus, QuizStatusActionConfig> = {
  [QuizStatusEnum.ACTIVE]: {
    nextStatus: QuizStatusEnum.ARCHIVED,
    title: 'Lưu trữ đề thi',
    hoverClass: 'hover:text-slate-900 hover:bg-slate-100',
    Icon: Archive,
  },
  [QuizStatusEnum.DRAFT]: {
    nextStatus: QuizStatusEnum.ACTIVE,
    title: 'Phát hành đề thi',
    hoverClass: 'hover:text-emerald-700 hover:bg-emerald-50',
    Icon: Upload,
  },
  [QuizStatusEnum.ARCHIVED]: {
    nextStatus: QuizStatusEnum.DRAFT,
    title: 'Khôi phục về bản nháp',
    hoverClass: 'hover:text-amber-700 hover:bg-amber-50',
    Icon: RotateCcw,
  },
};

interface QuizStatusActionButtonProps {
  quiz: StandaloneQuizItem;
  canEdit: boolean;
  disabled: boolean;
  onChangeStatus: (quiz: StandaloneQuizItem, nextStatus: PersistedQuizStatus) => void;
}

export function QuizStatusActionButton({
  quiz,
  canEdit,
  disabled,
  onChangeStatus,
}: QuizStatusActionButtonProps) {
  const action = QUIZ_STATUS_ACTION_MAP[quiz.status];
  const Icon = action.Icon;
  return (
    <button
      type="button"
      onClick={() => onChangeStatus(quiz, action.nextStatus)}
      disabled={disabled || !canEdit}
      className={`p-1.5 rounded-lg transition-colors ${
        canEdit ? `text-slate-500 ${action.hoverClass}` : 'text-slate-300 opacity-50 cursor-not-allowed'
      }`}
      title={canEdit ? action.title : QUIZ_READONLY_TOOLTIP}
      aria-label={canEdit ? action.title : QUIZ_READONLY_TOOLTIP}
    >
      <Icon size={15} />
    </button>
  );
}
