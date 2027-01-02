import { generateKeyPairSync } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as jwt from 'jsonwebtoken';
import config from '../config/app.config';
import {
  extractGroundingMetadata,
  resolveRagThinkingConfig,
} from './google-ai.helper';
import {
  GOOGLE_AI_ENDPOINTS,
  GoogleAiProviderMode,
  GoogleAiService,
} from './google-ai.service';

describe('GoogleAiService (Google Cloud Vertex AI & Gemini Fallback)', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const snapshot = {
    project: config.google_cloud_project_id,
    location: config.google_cloud_location,
    credsPath: config.google_application_credentials,
    credsJson: config.google_cloud_service_account_json,
    apiKey: config.gemini_api_key,
    model: config.gemini_model,
    ragRankerModel: config.google_cloud_rag_ranker_model,
  };
  const originalFetch = global.fetch;

  beforeEach(() => {
    config.google_cloud_project_id = '';
    config.google_cloud_location = 'us-central1';
    config.google_application_credentials = '';
    config.google_cloud_service_account_json = '';
    config.gemini_api_key = '';
    config.gemini_model = 'gemini-2.0-flash';
    config.google_cloud_rag_ranker_model = 'semantic-ranker-default@latest';
    global.fetch = originalFetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  afterAll(() => {
    config.google_cloud_project_id = snapshot.project;
    config.google_cloud_location = snapshot.location;
    config.google_application_credentials = snapshot.credsPath;
    config.google_cloud_service_account_json = snapshot.credsJson;
    config.gemini_api_key = snapshot.apiKey;
    config.gemini_model = snapshot.model;
    config.google_cloud_rag_ranker_model = snapshot.ragRankerModel;
  });

  it('trả về NONE và null khi chưa cấu hình Service Account hay API key', async () => {
    const service = new GoogleAiService();
    const fetchSpy = jest.spyOn(global, 'fetch');

    expect(service.getProviderMode()).toBe(GoogleAiProviderMode.NONE);
    expect(service.isConfigured()).toBe(false);

    const res = await service.generateJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(res).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('ký JWT RS256 đổi lấy OAuth2 Bearer token, gọi Vertex AI đúng region và cache token cho lượt sau', async () => {
    config.google_cloud_location = 'asia-southeast1';
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-gcp-prod',
      client_email: 'hisgo-ai@hisgo-gcp-prod.iam.gserviceaccount.com',
      private_key_id: 'key-2026',
      private_key: privateKey,
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.vertex-access-token',
          expires_in: 3600,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  { text: '```json\n{"reply":"Chào từ Vertex AI"}\n```' },
                ],
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: '{"reply":"Lượt thứ 2 dùng token cache"}' }],
              },
            },
          ],
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    expect(service.getProviderMode()).toBe(
      GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    );

    const first = await service.generateJson<{ reply: string }>({
      systemPrompt: 'System',
      userPrompt: 'Prompt 1',
    });
    const second = await service.generateJson<{ reply: string }>({
      systemPrompt: 'System',
      userPrompt: 'Prompt 2',
    });

    expect(first).toEqual({ reply: 'Chào từ Vertex AI' });
    expect(second).toEqual({ reply: 'Lượt thứ 2 dùng token cache' });
    // Chỉ gọi oauth2 token 1 lần + 2 lần Vertex generateContent = 3 lần
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [oauthUrl, oauthInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(oauthUrl).toBe(GOOGLE_AI_ENDPOINTS.OAUTH2_TOKEN_URL);
    const bodyParams = new URLSearchParams(String(oauthInit.body));
    const assertionJwt = bodyParams.get('assertion') ?? '';
    const verified = jwt.verify(assertionJwt, publicKey, {
      algorithms: ['RS256'],
    }) as jwt.JwtPayload;
    expect(verified.iss).toBe(
      'hisgo-ai@hisgo-gcp-prod.iam.gserviceaccount.com',
    );
    expect(verified.scope).toBe(GOOGLE_AI_ENDPOINTS.CLOUD_PLATFORM_SCOPE);

    const [vertexUrl, vertexInit] = fetchMock.mock.calls[1] as [
      string,
      RequestInit,
    ];
    const parsedRegionalUrl = new URL(vertexUrl);
    expect(parsedRegionalUrl.hostname).toBe(
      'asia-southeast1-aiplatform.googleapis.com',
    );
    expect(parsedRegionalUrl.pathname).toBe(
      '/v1/projects/hisgo-gcp-prod/locations/asia-southeast1/publishers/google/models/gemini-2.0-flash:generateContent',
    );
    expect((vertexInit.headers as Record<string, string>).Authorization).toBe(
      'Bearer ya29.vertex-access-token',
    );
  });

  it('hỗ trợ global location, base64 Service Account JSON và đường dẫn GOOGLE_APPLICATION_CREDENTIALS', async () => {
    const rawSa = JSON.stringify({
      project_id: 'hisgo-global',
      client_email: 'sa@hisgo-global.iam.gserviceaccount.com',
      private_key: privateKey,
    });
    config.google_cloud_location = 'global';
    config.google_cloud_service_account_json = Buffer.from(
      rawSa,
      'utf8',
    ).toString('base64');

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.global-token',
          expires_in: 3600,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    const res = await service.generateJson<{ ok: boolean }>({
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(res).toEqual({ ok: true });
    const parsedGlobalUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(parsedGlobalUrl.hostname).toBe('aiplatform.googleapis.com');
    expect(parsedGlobalUrl.pathname).toBe(
      '/v1/projects/hisgo-global/locations/global/publishers/google/models/gemini-2.0-flash:generateContent',
    );

    const tmpFile = path.join(os.tmpdir(), `hisgo-sa-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, rawSa, 'utf8');
    try {
      config.google_cloud_service_account_json = '';
      config.google_application_credentials = tmpFile;
      expect(service.getProviderMode()).toBe(
        GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      );
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });

  it('trả về null an toàn khi Vertex OAuth hoặc endpoint HTTP trả lỗi', async () => {
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-err',
      client_email: 'sa@hisgo-err.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => 'Permission denied',
    }) as typeof fetch;

    const service = new GoogleAiService();
    const res = await service.generateJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(res).toBeNull();
  });

  it.each([
    {
      model: 'gemini-3-flash-preview',
      useLowRagThinking: undefined,
      expectedThinkingConfig: { thinkingLevel: 'LOW' },
    },
    {
      model: 'gemini-3-flash-preview',
      useLowRagThinking: false,
      expectedThinkingConfig: undefined,
    },
    {
      model: 'gemini-2.0-flash',
      useLowRagThinking: undefined,
      expectedThinkingConfig: undefined,
    },
  ])(
    'giữ Vertex RAG với $model (useLowRagThinking: $useLowRagThinking)',
    async ({ model, useLowRagThinking, expectedThinkingConfig }) => {
      config.gemini_model = model;
      config.google_cloud_location = 'global';
      config.google_cloud_service_account_json = JSON.stringify({
        project_id: 'hisgo-rag-test',
        client_email: 'sa@hisgo-rag-test.iam.gserviceaccount.com',
        private_key: privateKey,
      });

      const corpusName =
        'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123456';
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: 'ya29.rag-token',
            expires_in: 3600,
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [{ text: '{"reply":"Ngô Quyền thắng năm 938."}' }],
                },
                groundingMetadata: {
                  groundingChunks: [
                    {
                      retrievedContext: {
                        uri: 'gs://hisgo-rag/hisgo/articles/su-kien--bach-dang.md',
                        title: 'su-kien--bach-dang.md',
                        text: 'Ngô Quyền đánh tan quân Nam Hán năm 938.',
                      },
                    },
                  ],
                },
              },
            ],
          }),
        });
      global.fetch = fetchMock as typeof fetch;

      const service = new GoogleAiService();
      const grounded = await service.generateGroundedJson<{ reply: string }>({
        systemPrompt: 'sys',
        userPrompt: 'Trận Bạch Đằng',
        ragCorpus: corpusName,
        topK: 5,
        vectorDistanceThreshold: 0.6,
        useLowRagThinking,
      });

      expect(grounded).not.toBeNull();
      expect(grounded?.usedRag).toBe(true);
      expect(grounded?.data).toEqual({ reply: 'Ngô Quyền thắng năm 938.' });
      expect(grounded?.groundingChunks).toEqual([
        {
          uri: 'gs://hisgo-rag/hisgo/articles/su-kien--bach-dang.md',
          title: 'su-kien--bach-dang.md',
          text: 'Ngô Quyền đánh tan quân Nam Hán năm 938.',
        },
      ]);

      const [ragUrl, ragInit] = fetchMock.mock.calls[1] as [
        string,
        RequestInit,
      ];
      expect(new URL(ragUrl).pathname).toContain(
        '/v1beta1/projects/hisgo-rag-test/',
      );
      const sentBody = JSON.parse(String(ragInit.body)) as {
        generationConfig?: { thinkingConfig?: { thinkingLevel: string } };
        tools?: Array<{
          retrieval?: {
            vertexRagStore?: {
              ragResources?: Array<{ ragCorpus?: string }>;
              ragRetrievalConfig?: {
                topK?: number;
                filter?: { vectorDistanceThreshold?: number };
              };
            };
          };
        }>;
      };
      expect(sentBody.generationConfig?.thinkingConfig).toEqual(
        expectedThinkingConfig,
      );
      expect(
        sentBody.tools?.[0]?.retrieval?.vertexRagStore?.ragResources?.[0]
          ?.ragCorpus,
      ).toBe(corpusName);
      expect(
        sentBody.tools?.[0]?.retrieval?.vertexRagStore?.ragRetrievalConfig
          ?.topK,
      ).toBe(5);
    },
  );

  it('fallback sang gọi Vertex AI trực tiếp (usedRag=false) nếu RAG endpoint trả lỗi', async () => {
    config.google_cloud_location = 'global';
    config.gemini_model = 'gemini-3-flash-preview';
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-fallback',
      client_email: 'sa@hisgo-rag-fallback.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'ya29.tok', expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => 'RAG temporarily unavailable',
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            { content: { parts: [{ text: '{"reply":"Trả lời trực tiếp"}' }] } },
          ],
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    const grounded = await service.generateGroundedJson<{ reply: string }>({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      ragCorpus:
        'projects/hisgo-rag-fallback/locations/us-central1/ragCorpora/999',
    });

    expect(grounded?.usedRag).toBe(false);
    expect(grounded?.groundingChunks).toEqual([]);
    expect(grounded?.data).toEqual({ reply: 'Trả lời trực tiếp' });
    const [, directInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    const directBody: unknown = JSON.parse(String(directInit.body));
    expect(directBody).not.toHaveProperty('generationConfig.thinkingConfig');
  });

  it('tự động lấy access token qua GCP Metadata Server khi chạy trên Cloud Run (K_SERVICE) và cache token', async () => {
    const prevKService = process.env.K_SERVICE;
    process.env.K_SERVICE = 'hisgo-backend';
    config.google_cloud_project_id = 'convo-f768e';
    config.google_cloud_location = 'global';
    config.gemini_model = 'gemini-3-flash-preview';

    try {
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: 'ya29.cloudrun-metadata-token',
            expires_in: 1800,
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: { parts: [{ text: '{"reply":"Từ Cloud Run ADC"}' }] },
              },
            ],
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: { parts: [{ text: '{"reply":"Lượt 2 dùng cache"}' }] },
              },
            ],
          }),
        });
      global.fetch = fetchMock as typeof fetch;

      const service = new GoogleAiService();
      expect(service.getProviderMode()).toBe(
        GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      );

      const first = await service.generateGroundedJson<{ reply: string }>({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        enableGoogleSearch: true,
        ragCorpus: 'projects/demo/locations/us-central1/ragCorpora/999',
      });
      const second = await service.generateJson<{ reply: string }>({
        systemPrompt: 'sys',
        userPrompt: 'usr 2',
      });

      expect(first?.data).toEqual({ reply: 'Từ Cloud Run ADC' });
      expect(first?.usedGoogleSearch).toBe(true);
      expect(first?.usedRag).toBe(false);
      expect(second).toEqual({ reply: 'Lượt 2 dùng cache' });
      expect(fetchMock).toHaveBeenCalledTimes(3);

      const [metadataUrl, metadataInit] = fetchMock.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(metadataUrl).toBe(GOOGLE_AI_ENDPOINTS.METADATA_TOKEN_URL);
      expect(
        (metadataInit.headers as Record<string, string>)['Metadata-Flavor'],
      ).toBe('Google');

      const [vertexUrl, vertexInit] = fetchMock.mock.calls[1] as [
        string,
        RequestInit,
      ];
      expect(new URL(vertexUrl).pathname).toBe(
        '/v1beta1/projects/convo-f768e/locations/global/publishers/google/models/gemini-3-flash-preview:generateContent',
      );
      const searchBody: unknown = JSON.parse(String(vertexInit.body));
      expect(searchBody).not.toHaveProperty('generationConfig.thinkingConfig');
      expect((vertexInit.headers as Record<string, string>).Authorization).toBe(
        'Bearer ya29.cloudrun-metadata-token',
      );
    } finally {
      if (prevKService === undefined) {
        delete process.env.K_SERVICE;
      } else {
        process.env.K_SERVICE = prevKService;
      }
    }
  });

  it('lọc bỏ groundingSupports có confidenceScores < 0.65 và giữ lại mục đạt ngưỡng hoặc không có điểm tin cậy', () => {
    const claim = 'Lý Thường Kiệt đắp chiến lũy trên bờ nam sông Như Nguyệt.';
    const { groundingChunks } = extractGroundingMetadata({
      candidates: [
        {
          groundingMetadata: {
            groundingChunks: [
              {
                retrievedContext: {
                  uri: 'gs://hisgo-rag/hisgo/articles/vinh-an.md',
                  text: 'Trận Vĩnh An.',
                },
              },
              {
                retrievedContext: {
                  uri: 'gs://hisgo-rag/hisgo/articles/nhu-nguyet.md',
                  text: 'Chiến lũy sông Như Nguyệt.',
                },
              },
              {
                retrievedContext: {
                  uri: 'gs://hisgo-rag/hisgo/articles/khang-chien-tong.md',
                  text: 'Kháng chiến chống Tống 1075-1077.',
                },
              },
            ],
            groundingSupports: [
              {
                segment: { text: claim },
                groundingChunkIndices: [0, 1],
                confidenceScores: [0.42, 0.65],
              },
              {
                segment: { text: claim },
                groundingChunkIndices: [2],
              },
            ],
          },
        },
      ],
    });

    expect(groundingChunks[0]?.cited).toBeUndefined();
    expect(groundingChunks[0]?.supportedSegments).toBeUndefined();
    expect(groundingChunks[1]?.cited).toBe(true);
    expect(groundingChunks[1]?.supportedSegments).toEqual([claim]);
    expect(groundingChunks[2]?.cited).toBe(true);
    expect(groundingChunks[2]?.supportedSegments).toEqual([claim]);
  });

  it('retrieveRagContexts gọi :retrieveContexts và resolveRagThinkingConfig chấp nhận ragThinkingLevel tường minh khi không gắn ragCorpus', async () => {
    config.gemini_model = 'gemini-3.5-flash-lite';
    config.google_cloud_rag_location = 'us-central1';
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-test',
      client_email: 'sa@hisgo-rag-test.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.retrieve-tok',
          expires_in: 3600,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          contexts: {
            contexts: [
              {
                sourceUri:
                  'gs://hisgo-rag/hisgo/articles/su-kien--hiep-dinh-geneve-20-7-1954.md',
                sourceDisplayName: 'su-kien--hiep-dinh-geneve-20-7-1954.md',
                text: 'Bản Tuyên bố cuối cùng không bên nào ký tên.',
              },
            ],
          },
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    const chunks = await service.retrieveRagContexts({
      ragCorpus: 'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123',
      query: 'Hiệp định Genève 1954',
      topK: 10,
      vectorDistanceThreshold: 0.62,
    });

    expect(chunks).toEqual([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/su-kien--hiep-dinh-geneve-20-7-1954.md',
        title: 'su-kien--hiep-dinh-geneve-20-7-1954.md',
        text: 'Bản Tuyên bố cuối cùng không bên nào ký tên.',
      },
    ]);
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      '/v1beta1/projects/hisgo-rag-test/locations/us-central1:retrieveContexts',
    );
    const sentBody = JSON.parse(
      String((fetchMock.mock.calls[1][1] as RequestInit).body),
    ) as {
      vertexRagStore?: { ragResources?: Array<{ ragCorpus?: string }> };
      query?: {
        text?: string;
        ragRetrievalConfig?: {
          topK?: number;
          filter?: { vectorDistanceThreshold?: number };
        };
      };
    };
    expect(sentBody.vertexRagStore).toEqual({
      ragResources: [
        {
          ragCorpus:
            'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123',
        },
      ],
    });
    expect(sentBody.query?.ragRetrievalConfig).toEqual({
      topK: 10,
      filter: { vectorDistanceThreshold: 0.62 },
      ranking: {
        rankService: { modelName: 'semantic-ranker-default@latest' },
      },
    });
    expect(
      resolveRagThinkingConfig(
        {
          systemPrompt: 'sys',
          userPrompt: 'usr',
          ragThinkingLevel: 'LOW',
        },
        'gemini-3.5-flash-lite',
      ),
    ).toEqual({ thinkingLevel: 'LOW' });
  });

  it('generateGroundedText trả thẳng văn bản thuần + groundingMetadata, không bật responseMimeType và không ép JSON trong systemInstruction', async () => {
    config.gemini_api_key = 'AIza-test-key';
    config.gemini_model = 'gemini-3.5-flash-lite';
    config.google_cloud_service_account_json = '';
    config.google_application_credentials = '';
    config.google_cloud_project_id = '';

    const aseanUri = ['https:/', 'asean.org', 'about-asean/'].join('/');
    const rawMarkdown =
      '**ASEAN** là tổ chức khu vực thành lập năm 1967, còn **Cộng đồng ASEAN** là nấc phát triển cao hơn từ năm 2015.';
    const fetchMock = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: { parts: [{ text: rawMarkdown }] },
            groundingMetadata: {
              webSearchQueries: ['ASEAN và Cộng đồng ASEAN điểm giống và khác'],
              groundingChunks: [
                {
                  web: {
                    uri: aseanUri,
                    title: 'About ASEAN',
                    domain: 'asean.org',
                  },
                },
              ],
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    const result = await service.generateGroundedText({
      systemPrompt: 'sys plain',
      userPrompt: 'ASEAN và Cộng đồng ASEAN điểm giống và khác',
      enableGoogleSearch: true,
    });

    expect(result).toEqual({
      text: rawMarkdown,
      groundingChunks: [
        {
          uri: aseanUri,
          title: 'About ASEAN',
          domain: 'asean.org',
          text: '',
          isWeb: true,
        },
      ],
      webSearchQueries: ['ASEAN và Cộng đồng ASEAN điểm giống và khác'],
      providerMode: GoogleAiProviderMode.GEMINI_API_KEY,
    });

    const sentBody = JSON.parse(
      String((fetchMock.mock.calls[0][1] as RequestInit).body),
    ) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
      generationConfig?: Record<string, unknown>;
      tools?: Array<Record<string, unknown>>;
    };
    expect(sentBody.systemInstruction?.parts?.[0]?.text).toBe('sys plain');
    expect(sentBody.generationConfig?.responseMimeType).toBeUndefined();
    expect(sentBody.tools).toEqual([{ googleSearch: {} }]);
  });

  it('retrieveRagContexts bỏ qua trường ranking khi truyền rankerModel: false', async () => {
    config.google_cloud_rag_location = 'us-central1';
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-test',
      client_email: 'sa@hisgo-rag-test.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.no-rank',
          expires_in: 3600,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ contexts: { contexts: [] } }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    await service.retrieveRagContexts({
      ragCorpus: 'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123',
      query: 'ASEAN là gì?',
      topK: 6,
      rankerModel: false,
    });

    const sentBody = JSON.parse(
      String((fetchMock.mock.calls[1][1] as RequestInit).body),
    ) as {
      query?: { ragRetrievalConfig?: Record<string, unknown> };
    };
    expect(sentBody.query?.ragRetrievalConfig?.ranking).toBeUndefined();
  });

  it('retrieveRagContexts tự động fallback bỏ ranking khi API trả 403 và ghi nhớ cho các lần gọi sau', async () => {
    config.google_cloud_rag_location = 'us-central1';
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-test',
      client_email: 'sa@hisgo-rag-test.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'ya29.fallback-tok',
          expires_in: 3600,
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () => 'Discovery Engine API has not been enabled',
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          contexts: {
            contexts: [
              {
                sourceUri: 'gs://hisgo-rag/hisgo/articles/asean.md',
                sourceDisplayName: 'asean.md',
                text: 'ASEAN thành lập ngày 08/08/1967.',
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          contexts: { contexts: [] },
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    const service = new GoogleAiService();
    const first = await service.retrieveRagContexts({
      ragCorpus: 'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123',
      query: 'ASEAN là gì?',
      topK: 6,
    });
    const second = await service.retrieveRagContexts({
      ragCorpus: 'projects/hisgo-rag-test/locations/us-central1/ragCorpora/123',
      query: 'Liên Hợp Quốc là gì?',
      topK: 6,
    });

    expect(first).toEqual([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/asean.md',
        title: 'asean.md',
        text: 'ASEAN thành lập ngày 08/08/1967.',
      },
    ]);
    expect(second).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(4);

    const call1Body = JSON.parse(
      String((fetchMock.mock.calls[1][1] as RequestInit).body),
    ) as { query?: { ragRetrievalConfig?: Record<string, unknown> } };
    const call2Body = JSON.parse(
      String((fetchMock.mock.calls[2][1] as RequestInit).body),
    ) as { query?: { ragRetrievalConfig?: Record<string, unknown> } };
    const call3Body = JSON.parse(
      String((fetchMock.mock.calls[3][1] as RequestInit).body),
    ) as { query?: { ragRetrievalConfig?: Record<string, unknown> } };

    expect(call1Body.query?.ragRetrievalConfig?.ranking).toEqual({
      rankService: { modelName: 'semantic-ranker-default@latest' },
    });
    expect(call2Body.query?.ragRetrievalConfig?.ranking).toBeUndefined();
    expect(call3Body.query?.ragRetrievalConfig?.ranking).toBeUndefined();
  });
});
