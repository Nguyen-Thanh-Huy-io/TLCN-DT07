import React from 'react';
import {
  AnyCurriculumNode,
  CurriculumNodeType,
  CurriculumTopicNode,
  CurriculumLessonNode,
} from '@/types/models';
import { ArchiveStatusButton, Badge } from '@/components/common/CommonUi';
import { Icon } from '@/components/icons/Icon';
import { ContentStatus, IconName } from '@/constants/enums';
import {
  STATUS_LABEL_MAP,
  STATUS_TONE_MAP,
  DIFFICULTY_LABEL_MAP,
  DIFFICULTY_TONE_MAP,
} from '@/constants/ui-theme';
import {
  countRecursiveTopicStats,
  formatLessonMetaLine,
} from '../utils/curriculum-metrics.util';

export interface DetailStrategyCallbacks {
  onAddChildTopic?: (parentId: string) => void;
  onAddChildLesson?: (parentId: string, topicId: string) => void;
  onSelectNode: (node: AnyCurriculumNode) => void;
  onEditNode: (node: AnyCurriculumNode) => void;
  onDeleteNode: (node: AnyCurriculumNode) => void;
  onChangeTopicStatus?: (topic: CurriculumTopicNode, nextStatus: ContentStatus) => void;
  topicArchiveBusy?: boolean;
  isReviewer?: boolean;
}

/**
 * Strategy Interface for Curriculum Node Details (Open-Closed Principle)
 */
export interface INodeDetailStrategy {
  renderHeader(): React.ReactNode;
  renderOverview(): React.ReactNode;
  renderChildList(callbacks: DetailStrategyCallbacks): React.ReactNode;
  renderActionButtons(callbacks: DetailStrategyCallbacks): React.ReactNode;
}

const SECTION_HEADER_BTN_CLASS =
  'secondary-button !h-7 !px-2.5 !text-xs font-semibold';
const LIST_BOX_CLASS =
  'divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white';
const LIST_ROW_CLASS =
  'flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50/80';
const METRIC_VALUE_CLASS = 'font-semibold text-slate-900';

/**
 * Strategy 1: Topic Node Detail
 */
export class TopicNodeDetailStrategy implements INodeDetailStrategy {
  private readonly stats: ReturnType<typeof countRecursiveTopicStats>;

  constructor(private readonly topic: CurriculumTopicNode) {
    this.stats = countRecursiveTopicStats(topic);
  }

  renderHeader(): React.ReactNode {
    return (
      <div className="detail-header-card pb-3">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
            <Icon name={IconName.FOLDER} size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Chủ đề
              </span>
              <Badge tone={STATUS_TONE_MAP[this.topic.status]}>
                {STATUS_LABEL_MAP[this.topic.status]}
              </Badge>
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              {this.topic.name}
            </h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
              {this.topic.description || 'Chưa có mô tả chi tiết'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  renderOverview(): React.ReactNode {
    const showDirectBreakdown =
      this.stats.directSubTopics > 0 &&
      this.stats.directLessons !== this.stats.totalLessons;

    return (
      <div className="my-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-slate-100 py-2.5 text-xs text-slate-600 tabular-nums">
        <span>
          Toàn nhánh:{' '}
          <strong className={METRIC_VALUE_CLASS}>
            {this.stats.totalLessons} bài
          </strong>
          {showDirectBreakdown ? (
            <span className="text-slate-400">
              {' '}
              ({this.stats.directLessons} trực tiếp)
            </span>
          ) : null}
        </span>
      </div>
    );
  }

  renderChildList(callbacks: DetailStrategyCallbacks): React.ReactNode {
    const subTopics = this.topic.subTopics || this.topic.children || [];
    const canAddChildTopic =
      callbacks.isReviewer !== false && Boolean(callbacks.onAddChildTopic);

    return (
      <div className="child-list-section mt-2 space-y-4">
        {/* Chủ đề trực thuộc */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">
              Chủ đề trực thuộc ({subTopics.length})
            </h3>
            {canAddChildTopic && (
              <button
                type="button"
                className={SECTION_HEADER_BTN_CLASS}
                onClick={() => callbacks.onAddChildTopic?.(this.topic.id)}
              >
                <Icon name={IconName.PLUS} size={11} />
                <span>Thêm chủ đề trực thuộc</span>
              </button>
            )}
          </div>
          {subTopics.length > 0 ? (
            <div className={LIST_BOX_CLASS}>
              {subTopics.map((sub) => {
                const subStats = countRecursiveTopicStats(sub);
                const subMeta =
                  subStats.totalLessons > 0
                    ? `${subStats.totalLessons} bài`
                    : subStats.directSubTopics > 0
                      ? `${subStats.directSubTopics} nhánh`
                      : '0 bài';
                return (
                  <div
                    key={sub.id}
                    className={LIST_ROW_CLASS}
                    onClick={() => callbacks.onSelectNode(sub)}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Icon name={IconName.FOLDER} size={13} className="shrink-0 text-slate-500" />
                      <span className="truncate text-xs font-medium text-slate-900">
                        {sub.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                      {subMeta}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-400">
              Chưa có chủ đề trực thuộc.
            </div>
          )}
        </div>

        {/* Danh sách bài học gắn trực tiếp */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">
              Bài học gắn trực tiếp ({this.topic.lessons.length})
            </h3>
            <button
              type="button"
              className={SECTION_HEADER_BTN_CLASS}
              onClick={() =>
                callbacks.onAddChildLesson?.(this.topic.parentId || '', this.topic.id)
              }
            >
              <Icon name={IconName.PLUS} size={11} />
              <span>Thêm bài học</span>
            </button>
          </div>

          {this.topic.lessons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500">
              Chưa có bài học gắn trực tiếp trong chủ đề này.
            </div>
          ) : (
            <div className={LIST_BOX_CLASS}>
              {this.topic.lessons.map((lesson, idx) => (
                <div
                  key={lesson.id}
                  className={LIST_ROW_CLASS}
                  onClick={() => callbacks.onSelectNode(lesson)}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 text-[11px] font-medium tabular-nums text-slate-600">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-xs font-medium text-slate-900">
                        {lesson.name}
                      </h4>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums">
                        {formatLessonMetaLine(lesson.estimatedReadMinutes, lesson.xpReward)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={DIFFICULTY_TONE_MAP[lesson.difficulty]}>
                      {DIFFICULTY_LABEL_MAP[lesson.difficulty]}
                    </Badge>
                    {lesson.hasQuiz ? (
                      <span className="font-mono text-[10px] text-slate-500">
                        Quiz
                      </span>
                    ) : null}
                    <Badge tone={STATUS_TONE_MAP[lesson.status]}>
                      {STATUS_LABEL_MAP[lesson.status]}
                    </Badge>
                    <Icon name={IconName.CHEVRON} size={12} className="text-slate-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  renderActionButtons(callbacks: DetailStrategyCallbacks): React.ReactNode {
    const canDeleteTopic =
      callbacks.isReviewer !== false && this.topic.status !== ContentStatus.PUBLISHED;

    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          className="primary-button !h-8 !px-3 !text-xs font-semibold"
          onClick={() => callbacks.onEditNode(this.topic)}
        >
          <Icon name={IconName.EDIT} size={12} />
          <span>Sửa chủ đề</span>
        </button>
        {callbacks.onChangeTopicStatus && (
          <ArchiveStatusButton
            status={this.topic.status}
            isReviewer={callbacks.isReviewer !== false}
            loading={callbacks.topicArchiveBusy}
            onChangeStatus={(next) => callbacks.onChangeTopicStatus?.(this.topic, next)}
            className="secondary-button !h-8 !px-3 !text-xs font-semibold"
          />
        )}
        {canDeleteTopic && (
          <button
            type="button"
            className="secondary-button !h-8 !px-3 !text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => callbacks.onDeleteNode(this.topic)}
          >
            <Icon name={IconName.TRASH} size={12} />
            <span>Xóa</span>
          </button>
        )}
      </div>
    );
  }
}

/**
 * Strategy 2: Lesson Node Detail
 */
export class LessonNodeDetailStrategy implements INodeDetailStrategy {
  constructor(private readonly lesson: CurriculumLessonNode) {}

  renderHeader(): React.ReactNode {
    return (
      <div className="detail-header-card pb-3">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
            <Icon name={IconName.BOOK} size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Bài học
              </span>
              <Badge tone={DIFFICULTY_TONE_MAP[this.lesson.difficulty]}>
                {DIFFICULTY_LABEL_MAP[this.lesson.difficulty]}
              </Badge>
              <Badge tone={STATUS_TONE_MAP[this.lesson.status]}>
                {STATUS_LABEL_MAP[this.lesson.status]}
              </Badge>
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              {this.lesson.name}
            </h2>
          </div>
        </div>
      </div>
    );
  }

  renderOverview(): React.ReactNode {
    const minutes =
      typeof this.lesson.estimatedReadMinutes === 'number' &&
      this.lesson.estimatedReadMinutes > 0
        ? this.lesson.estimatedReadMinutes
        : 10;
    const hasXp = typeof this.lesson.xpReward === 'number' && this.lesson.xpReward > 0;

    return (
      <div className="my-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-slate-100 py-2.5 text-xs text-slate-600 tabular-nums">
        <span>
          Thời lượng: <strong className={METRIC_VALUE_CLASS}>~{minutes} phút</strong>
        </span>
        {hasXp && (
          <span>
            Thưởng: <strong className={METRIC_VALUE_CLASS}>+{this.lesson.xpReward} XP</strong>
          </span>
        )}
        <span>
          Đề Quiz:{' '}
          <strong className={METRIC_VALUE_CLASS}>
            {this.lesson.hasQuiz ? 'Đã có' : 'Chưa có'}
          </strong>
        </span>
        <span>
          Thứ tự: <strong className={METRIC_VALUE_CLASS}>Bài #{this.lesson.orderIndex}</strong>
        </span>
      </div>
    );
  }

  renderChildList(): React.ReactNode {
    return (
      <div className="mt-2 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
          <h3 className="mb-1 text-xs font-bold text-slate-900">
            Tóm tắt bài giảng
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            {this.lesson.summary || 'Chưa cập nhật tóm tắt nội dung.'}
          </p>

          {this.lesson.relatedEntities && this.lesson.relatedEntities.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2">
              <span className="text-[10px] font-medium uppercase text-slate-500">
                Thực thể:
              </span>
              {this.lesson.relatedEntities.map((ent, i) => (
                <span
                  key={i}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-700"
                >
                  {ent}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-bold text-slate-900">
              Câu hỏi trắc nghiệm
            </h3>
            <span className="font-mono text-[11px] text-slate-500">
              {this.lesson.quizQuestions?.length || (this.lesson.hasQuiz ? 'Đã gắn đề' : 'Chưa có')}
            </span>
          </div>

          {this.lesson.quizQuestions && this.lesson.quizQuestions.length > 0 ? (
            <div className="mt-2 space-y-2">
              {this.lesson.quizQuestions.map((q, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs">
                  <div className="mb-1.5 flex items-start gap-1.5 font-medium text-slate-900">
                    <span className="font-mono text-slate-500">#{idx + 1}</span>
                    <span>{q.question}</span>
                  </div>
                  <div className="mt-1 grid grid-cols-1 gap-1 pl-4 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === q.correctIndex;
                      return (
                        <div
                          key={oIdx}
                          className={`flex items-center gap-1.5 rounded border p-1.5 text-xs ${
                            isCorrect
                              ? 'border-slate-900 bg-slate-900/5 font-semibold text-slate-900'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          <span className="font-mono text-slate-400">{String.fromCharCode(65 + oIdx)}.</span>
                          <span className="truncate">{opt}</span>
                          {isCorrect && <span className="ml-auto text-[10px] font-bold text-slate-900">✓</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500">
              {this.lesson.hasQuiz
                ? 'Đề thi đã lưu trong hệ thống.'
                : 'Bài học này chưa có câu hỏi trắc nghiệm.'}
            </div>
          )}
        </div>
      </div>
    );
  }

  renderActionButtons(callbacks: DetailStrategyCallbacks): React.ReactNode {
    return (
      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          className="primary-button !h-8 !px-3 !text-xs font-semibold"
          onClick={() => callbacks.onEditNode(this.lesson)}
        >
          <Icon name={IconName.EDIT} size={12} />
          <span>Mở trình soạn thảo bài học</span>
        </button>
        <button
          type="button"
          className="secondary-button !h-8 !px-3 !text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          onClick={() => callbacks.onDeleteNode(this.lesson)}
        >
          <Icon name={IconName.TRASH} size={12} />
          <span>Xóa</span>
        </button>
      </div>
    );
  }
}

/**
 * Factory for creating Node Detail Strategies (Factory Pattern)
 */
export class NodeDetailStrategyFactory {
  public static create(node: AnyCurriculumNode): INodeDetailStrategy {
    switch (node.type) {
      case CurriculumNodeType.TOPIC:
        return new TopicNodeDetailStrategy(node);
      case CurriculumNodeType.LESSON:
        return new LessonNodeDetailStrategy(node);
      default:
        throw new Error(`Unsupported curriculum node type`);
    }
  }
}
