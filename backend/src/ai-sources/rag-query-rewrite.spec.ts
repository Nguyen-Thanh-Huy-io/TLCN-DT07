import { GoogleAiService } from '../common/services/google-ai.service';
import { QUERY_REWRITE_LIMITS, rewriteRagQuery } from './rag-query-rewrite';

describe('rewriteRagQuery', () => {
  const input = {
    request: 'Diễn biến',
    context: { nodeTitle: 'Lam Sơn' },
    fallback: 'Diễn biến Lam Sơn',
  };

  afterEach(() => {
    jest.useRealTimers();
  });

  it('giới hạn thời gian chờ kể cả khi dịch vụ chưa trả phản hồi', async () => {
    jest.useFakeTimers();
    const google = new GoogleAiService();
    jest
      .spyOn(google, 'generateJson')
      .mockImplementation(() => new Promise(() => {}));
    const pending = rewriteRagQuery(google, input);
    await jest.advanceTimersByTimeAsync(QUERY_REWRITE_LIMITS.TIMEOUT_MS);
    await expect(pending).resolves.toBe(input.fallback);
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each(['   ', 42, 'a'.repeat(QUERY_REWRITE_LIMITS.QUERY_CHARS + 1)])(
    'dùng truy vấn dự phòng khi dữ liệu không hợp lệ (ca %#)',
    async (query) => {
      const google = new GoogleAiService();
      jest.spyOn(google, 'generateJson').mockResolvedValue({ query });
      await expect(rewriteRagQuery(google, input)).resolves.toBe(
        input.fallback,
      );
    },
  );
});
