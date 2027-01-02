import config from '../common/config/app.config';
import { GoogleAiService } from '../common/services/google-ai.service';
import {
  QUERY_REWRITE_LIMITS,
  decomposeRagQueries,
  rewriteRagQuery,
} from './rag-query-rewrite';

describe('rewriteRagQuery', () => {
  const input = {
    request: 'Diễn biến',
    context: { nodeTitle: 'Lam Sơn' },
    fallback: 'Diễn biến Lam Sơn',
  };
  const envSnapshot = {
    mainModel: config.gemini_model,
    rewriteModel: config.gemini_query_rewrite_model,
  };

  beforeEach(() => {
    config.gemini_model = 'gemini-3.5-flash-lite';
    config.gemini_query_rewrite_model = 'gemini-2.5-flash-lite';
  });

  afterEach(() => {
    jest.useRealTimers();
    config.gemini_model = envSnapshot.mainModel;
    config.gemini_query_rewrite_model = envSnapshot.rewriteModel;
  });

  it('truyền model nhẹ khi gọi generateJson và không fallback nếu thành công', async () => {
    const google = new GoogleAiService();
    const spy = jest
      .spyOn(google, 'generateJson')
      .mockResolvedValueOnce({ query: 'Diễn biến khởi nghĩa Lam Sơn' });

    await expect(rewriteRagQuery(google, input)).resolves.toBe(
      'Diễn biến khởi nghĩa Lam Sơn',
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-2.5-flash-lite' }),
    );
  });

  it('fallback 1 lần sang model chính (không truyền model) khi model nhẹ trả null hoặc lỗi', async () => {
    const google = new GoogleAiService();
    const spy = jest
      .spyOn(google, 'generateJson')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ query: 'Diễn biến khởi nghĩa Lam Sơn 1418' });

    await expect(rewriteRagQuery(google, input)).resolves.toBe(
      'Diễn biến khởi nghĩa Lam Sơn 1418',
    );
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ model: 'gemini-2.5-flash-lite' }),
    );
    expect(spy.mock.calls[1][0]).not.toHaveProperty('model');

    spy.mockReset();
    spy
      .mockRejectedValueOnce(new Error('model not found'))
      .mockResolvedValueOnce({ query: 'Khởi nghĩa Lam Sơn diễn biến' });

    await expect(rewriteRagQuery(google, input)).resolves.toBe(
      'Khởi nghĩa Lam Sơn diễn biến',
    );
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1][0]).not.toHaveProperty('model');
  });

  it('không fallback nếu model nhẹ trùng model chính', async () => {
    config.gemini_query_rewrite_model = config.gemini_model;
    const google = new GoogleAiService();
    const spy = jest.spyOn(google, 'generateJson').mockResolvedValueOnce(null);

    await expect(rewriteRagQuery(google, input)).resolves.toBe(input.fallback);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('giới hạn thời gian chờ kể cả khi dịch vụ chưa trả phản hồi', async () => {
    jest.useFakeTimers();
    const google = new GoogleAiService();
    const spy = jest
      .spyOn(google, 'generateJson')
      .mockImplementation(() => new Promise(() => {}));
    const pending = rewriteRagQuery(google, input);
    await jest.advanceTimersByTimeAsync(QUERY_REWRITE_LIMITS.TIMEOUT_MS);
    await expect(pending).resolves.toBe(input.fallback);
    expect(spy).toHaveBeenCalledTimes(1);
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

  it('decomposeRagQueries fallback 1 lần sang model chính khi model nhẹ trả null', async () => {
    const google = new GoogleAiService();
    const spy = jest
      .spyOn(google, 'generateJson')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        queries: ['Tổng quan nhà Lý', 'Tổng quan nhà Trần'],
      });

    await expect(
      decomposeRagQueries(google, {
        query: 'Nhà Lý với nhà Trần khác nhau sao?',
      }),
    ).resolves.toEqual(['Tổng quan nhà Lý', 'Tổng quan nhà Trần']);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ model: 'gemini-2.5-flash-lite' }),
    );
    expect(spy.mock.calls[1][0]).not.toHaveProperty('model');
  });
});
