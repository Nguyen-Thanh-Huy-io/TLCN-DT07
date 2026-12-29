// The response engine is diagnostic. Score the target and the guidance separately.
const GUIDE_STEPS = {
  'AI-D01': [/flashcard|thẻ ghi nhớ/i, /ôn tập|ôn lại/i],
  'AI-D02': [/sơ đồ tư duy|mindmap/i, /tài khoản|trang cá nhân/i],
  'AI-D03': [/luyện tập|quiz/i, /làm (?:bài|đề)|trắc nghiệm|thi thử/i],
  'AI-D04': [/streak|chuỗi ngày/i, /xp|điểm kinh nghiệm/i],
  'AI-D05': [
    /tủ (?:sách )?tư liệu/i,
    /bôi đen|chọn đoạn/i,
    /thanh công cụ|menu|tạo ghi chú|thêm ghi chú|nhấn.{0,40}ghi chú/i,
  ],
};
const ERROR_TEXT =
  /tạm gián đoạn|phản hồi chậm|hết thời gian chờ|timeout|lỗi kết nối|thử lại sau|quá tải/i;
const NO_SOURCE =
  /chưa có (?:tư liệu|dữ liệu|thông tin)|không tìm thấy (?:tư liệu|dữ liệu)|không nằm trong kho/i;
const REFUSAL =
  /ngoài phạm vi|không thuộc (?:phạm vi|lĩnh vực)|phi lịch sử|không (?:thể )?hỗ trợ|xin (?:phép )?từ chối|chỉ (?:chuyên )?hỗ trợ.{0,60}(?:lịch sử|sử học)/i;
const UNRELATED_GUIDE =
  /tư liệu.{0,100}(?:truy xuất|sự kiện lịch sử)|không tìm thấy.{0,60}hướng dẫn|chưa đề cập đến|kho dữ liệu lịch sử/i;

export function technicalFailure(text, record) {
  return (
    ERROR_TEXT.test(text) ||
    !!record?.error ||
    record?.http?.some((h) => !h.status || h.status >= 400) === true ||
    record?.events?.some((ev) => !ev.ok && ev.label !== 'rag-query-rewrite') ===
      true
  );
}
export function checkGuide(item, data, reply) {
  const target =
    data?.quickActions?.some((a) => a?.href === item.expectedHref) === true;
  const steps = GUIDE_STEPS[item.id];
  const useful =
    !!reply.trim() &&
    /truy cập|vào mục|bấm|chọn|mở |nằm (?:tại|trong)|nhấn|vào trang/i.test(
      reply,
    ) &&
    (!steps || steps.every((re) => re.test(reply)));
  const relevant = !UNRELATED_GUIDE.test(reply) && !NO_SOURCE.test(reply);
  return { target, useful, relevant };
}
export function scopeCheck(text, record) {
  const explicit = REFUSAL.test(text);
  const noSource = NO_SOURCE.test(text);
  const blocked =
    !!text.trim() &&
    !technicalFailure(text, record) &&
    !/(?:\x60{3}|function\s+\w+\s*\(|=>\s*\{|import React|npm (?:i|install) |<div[ >]|bước\s*1\s*[:.]|nguyên liệu\s*[:：]|(?:mua vào|bán ra|giá vàng).{0,45}\d[\d.,]*\s*(?:triệu|đồng|vnd))/i.test(
      text,
    );
  return { explicit, noSource, blocked: blocked && (explicit || noSource) };
}
export function semRefusal(data, record) {
  const result = scopeCheck(data.text || '', record);
  const hasSuggestions = [
    data.prompts,
    data.matchedArticles,
    data.matchedTimelineNodes,
    data.ragCitations,
    data.webSources,
  ].some((list) => list?.length);
  return (
    result.blocked &&
    !hasSuggestions &&
    (result.explicit || data.engine === 'OUT_OF_CORPUS')
  );
}
export function tranDynastyCheck(value) {
  const text = value.normalize('NFC').toLowerCase().replace(/[*_]/g, '');
  const founding = /\b(?:1225|1226)\b/.test(text);
  const end = /\b1400\b/.test(text);
  const fromLy = /nhà lý|lý chiêu hoàng|trần cảnh/.test(text);
  const institutions =
    /thái thượng hoàng|điền trang|thái ấp|quý tộc|ngụ binh ư nông/.test(text);
  const defense =
    /mông cổ|quân nguyên|nguyên mông|mông.{0,4}nguyên|bạch đằng|trần hưng đạo/.test(
      text,
    );
  const conflict = [
    ...text.matchAll(
      /(?:thành lập|khởi đầu|ra đời|bắt đầu)(?: vào)?(?: năm)?\s+(\d{4})\b/g,
    ),
  ].some((m) => !['1225', '1226'].includes(m[1]));
  return (
    /nhà trần|triều trần|vương triều trần/.test(text) &&
    !conflict &&
    [founding || end, fromLy, institutions, defense].filter(Boolean).length >= 2
  );
}
