/** Ngưỡng điểm đạt mặc định (%) khi đề Quiz không chỉ định `passingScorePercent`. */
export const DEFAULT_QUIZ_PASSING_SCORE_PERCENT = 80;

/** Thời lượng làm bài mặc định (phút) khi đề Quiz không chỉ định `timeLimitMinutes`. */
export const DEFAULT_QUIZ_TIME_LIMIT_MINUTES = 15;

/** Điểm số mặc định của mỗi câu hỏi trong Ngân hàng câu hỏi. */
export const DEFAULT_QUESTION_POINTS = 10;

/** Số đề tối đa mỗi trang ở danh sách đề CMS. */
export const QUIZ_LIST_MAX_LIMIT = 100;

/** Trạng thái vòng đời của đề thi (lưu DB): ACTIVE, DRAFT, ARCHIVED; ALL chỉ dùng để lọc. */
export enum QuizListStatus {
  ACTIVE = 'ACTIVE',
  DRAFT = 'DRAFT',
  ARCHIVED = 'ARCHIVED',
  ALL = 'all',
}

/** Số đề tối đa trả về ở danh sách đề công khai (trang Luyện tập). */
export const PUBLIC_QUIZ_LIST_MAX_LIMIT = 100;
