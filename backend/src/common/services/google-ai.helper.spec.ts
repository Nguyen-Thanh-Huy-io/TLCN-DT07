import {
  buildGeminiApiGenerateEndpoint,
  buildVertexGenerateEndpoint,
  buildVertexRetrieveContextsEndpoint,
  cleanGroundedSegmentSnippet,
  extractCandidateText,
  extractGroundingMetadata,
  extractRetrievedRagChunks,
  fetchGoogleEndpoint,
  isCloudRunMetadataRuntime,
  parseAiJsonText,
  parseServiceAccountJsonText,
  resolveRagThinkingConfig,
  splitGroundedSegmentLines,
  stripMarkdownJsonFence,
} from './google-ai.helper';

const HTTPS_SCHEME = 'https';
const makeUrl = (hostAndPath: string) => `${HTTPS_SCHEME}://${hostAndPath}`;

describe('google-ai.helper', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('isCloudRunMetadataRuntime detects K_SERVICE and metadata flag', () => {
    delete process.env.K_SERVICE;
    delete process.env.GOOGLE_CLOUD_USE_METADATA_SERVER;
    expect(isCloudRunMetadataRuntime()).toBe(false);

    process.env.K_SERVICE = 'hisgo-backend';
    expect(isCloudRunMetadataRuntime()).toBe(true);

    delete process.env.K_SERVICE;
    process.env.GOOGLE_CLOUD_USE_METADATA_SERVER = 'TRUE';
    expect(isCloudRunMetadataRuntime()).toBe(true);
  });

  it('stripMarkdownJsonFence & parseAiJsonText handle fenced, raw, embedded, and invalid JSON', () => {
    expect(stripMarkdownJsonFence('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripMarkdownJsonFence('```\n{"a":2}\n```')).toBe('{"a":2}');
    expect(parseAiJsonText('   ')).toBeNull();
    expect(parseAiJsonText('{"ok":true}')).toEqual({ ok: true });
    expect(parseAiJsonText('prefix {"ok":true} suffix')).toEqual({ ok: true });
    expect(parseAiJsonText('no braces here')).toBeNull();
    expect(parseAiJsonText('prefix {invalid json} suffix')).toBeNull();
  });

  it('parseServiceAccountJsonText handles raw JSON, base64, missing fields, and empty input', () => {
    expect(parseServiceAccountJsonText('  ')).toBeNull();
    expect(
      parseServiceAccountJsonText(Buffer.from('null').toString('base64')),
    ).toBeNull();
    expect(parseServiceAccountJsonText('{}')).toBeNull();

    const saJson = JSON.stringify({
      client_email: 'sa@proj.iam.gserviceaccount.com',
      private_key: 'line1\\nline2',
      private_key_id: 'kid1',
      project_id: 'proj1',
      token_uri: makeUrl('custom.token/uri'),
    });
    expect(parseServiceAccountJsonText(saJson)).toMatchObject({
      client_email: 'sa@proj.iam.gserviceaccount.com',
      private_key: 'line1\nline2',
      private_key_id: 'kid1',
      project_id: 'proj1',
      token_uri: makeUrl('custom.token/uri'),
    });

    const b64 = Buffer.from(
      JSON.stringify({
        client_email: 'b64@proj.iam.gserviceaccount.com',
        private_key: 'key',
      }),
    ).toString('base64');
    const parsedB64 = parseServiceAccountJsonText(b64);
    expect(parsedB64?.client_email).toBe('b64@proj.iam.gserviceaccount.com');
    expect(parsedB64?.token_uri).toContain('oauth2.googleapis.com');
  });

  it('builds Vertex, Gemini, and RetrieveContexts endpoints for global and regional locations', () => {
    expect(
      buildVertexGenerateEndpoint('p1', 'global', 'gemini-2.5-flash'),
    ).toContain(
      makeUrl('aiplatform.googleapis.com/v1/projects/p1/locations/global/'),
    );
    expect(
      buildVertexGenerateEndpoint(
        'p1',
        'us-central1',
        'gemini-2.5-flash',
        'v1beta1',
      ),
    ).toContain(makeUrl('us-central1-aiplatform.googleapis.com/v1beta1/'));
    expect(
      buildGeminiApiGenerateEndpoint('gemini-2.5-flash', 'key123'),
    ).toContain(
      'generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=key123',
    );
    expect(buildVertexRetrieveContextsEndpoint('p1', 'global')).toContain(
      makeUrl(
        'aiplatform.googleapis.com/v1beta1/projects/p1/locations/global:retrieveContexts',
      ),
    );
    expect(
      buildVertexRetrieveContextsEndpoint('p1', 'asia-southeast1'),
    ).toContain(makeUrl('asia-southeast1-aiplatform.googleapis.com/v1beta1/'));
  });

  it('extractRetrievedRagChunks handles valid, invalid, and partial context payloads', () => {
    expect(extractRetrievedRagChunks(null)).toEqual([]);
    expect(extractRetrievedRagChunks({})).toEqual([]);
    const chunks = extractRetrievedRagChunks({
      contexts: {
        contexts: [
          null,
          { sourceUri: '', text: '' },
          { sourceUri: 'gs://bucket/path/file.md', text: 'History text' },
          { sourceDisplayName: 'Custom Title', text: 'Only text' },
        ],
      },
    });
    expect(chunks).toEqual([
      {
        uri: 'gs://bucket/path/file.md',
        title: 'file.md',
        text: 'History text',
      },
      { uri: '', title: 'Custom Title', text: 'Only text' },
    ]);
  });

  it('resolveRagThinkingConfig handles model, ragCorpus, googleSearch, and explicit levels', () => {
    const base = { systemPrompt: 's', userPrompt: 'u' };
    expect(resolveRagThinkingConfig(base, 'gemini-2.5-flash')).toBeNull();
    expect(
      resolveRagThinkingConfig(
        { ...base, ragCorpus: 'c1', enableGoogleSearch: true },
        'gemini-3-flash',
      ),
    ).toBeNull();
    expect(
      resolveRagThinkingConfig(
        { ...base, ragCorpus: 'c1' },
        'gemini-3.0-flash-preview',
      ),
    ).toEqual({ thinkingLevel: 'LOW' });
    expect(
      resolveRagThinkingConfig(
        { ...base, ragCorpus: 'c1', useLowRagThinking: false },
        'gemini-3-flash',
      ),
    ).toBeNull();
    expect(
      resolveRagThinkingConfig(
        { ...base, ragThinkingLevel: 'MEDIUM' },
        'gemini-3-flash',
      ),
    ).toEqual({ thinkingLevel: 'MEDIUM' });
  });

  it('extractCandidateText skips thought parts and handles malformed payloads', () => {
    expect(extractCandidateText(null)).toBeNull();
    expect(extractCandidateText({ candidates: [] })).toBeNull();
    expect(
      extractCandidateText({ candidates: [{ content: { parts: [] } }] }),
    ).toBeNull();
    expect(
      extractCandidateText({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'internal reasoning' },
                { text: '   ' },
                { text: 'Final answer' },
              ],
            },
          },
        ],
      }),
    ).toBe('Final answer');
    expect(
      extractCandidateText({
        candidates: [{ content: { parts: [{ thought: true, text: '   ' }] } }],
      }),
    ).toBeNull();
  });

  it('cleanGroundedSegmentSnippet and splitGroundedSegmentLines clean JSON wrappers and markdown', () => {
    expect(cleanGroundedSegmentSnippet('   ')).toBe('');
    expect(cleanGroundedSegmentSnippet('short')).toBe('');
    expect(
      cleanGroundedSegmentSnippet(
        '"isHistoricalScope": true, "periodLabel": "938"',
      ),
    ).toBe('');

    const raw =
      '{"reply": "- **[Ngô Quyền](Ngô Quyền)** đánh tan quân Nam Hán năm 938\\n* Chiến thắng Bạch Đằng mở ra kỷ nguyên độc lập", "prompts": []}';
    const lines = splitGroundedSegmentLines(raw);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('Ngô Quyền đánh tan quân Nam Hán năm 938');
    expect(splitGroundedSegmentLines('')).toEqual([]);
  });

  it('extractGroundingMetadata attaches support metadata to RAG and web chunks and filters low confidence', () => {
    expect(extractGroundingMetadata(null)).toEqual({
      groundingChunks: [],
      webSearchQueries: [],
    });
    expect(extractGroundingMetadata({ candidates: [] })).toEqual({
      groundingChunks: [],
      webSearchQueries: [],
    });

    const result = extractGroundingMetadata({
      candidates: [
        {
          groundingMetadata: {
            webSearchQueries: ['  Bạch Đằng 938  ', '', 123],
            groundingChunks: [
              null,
              {
                retrievedContext: {
                  uri: 'gs://b/a.md',
                  title: 'A',
                  text: 'RAG text',
                },
              },
              { retrievedContext: {} },
              {
                web: {
                  uri: makeUrl('vi.wikipedia.org/wiki/938'),
                  domain: 'vi.wikipedia.org',
                },
              },
              { web: { uri: '' } },
              { other: true },
            ],
            groundingSupports: [
              {
                segment: {
                  text: 'Chiến thắng Bạch Đằng năm 938 do Ngô Quyền lãnh đạo thắng lợi lớn.',
                },
                groundingChunkIndices: [1, 3, 'bad', 99],
                confidenceScores: [0.9, 0.85],
              },
              {
                segment: {
                  text: 'Đoạn có độ tin cậy thấp nên bị bỏ qua không gắn cited.',
                },
                groundingChunkIndices: [1],
                confidenceScores: [0.2],
              },
            ],
          },
        },
      ],
    });

    expect(result.webSearchQueries).toEqual(['Bạch Đằng 938']);
    expect(result.groundingChunks).toHaveLength(2);
    expect(result.groundingChunks[0].cited).toBe(true);
    expect(result.groundingChunks[0].supportedSegments?.length).toBeGreaterThan(
      0,
    );
    expect(result.groundingChunks[1].isWeb).toBe(true);
    expect(result.groundingChunks[1].text).toContain('Bạch Đằng');
  });

  it('fetchGoogleEndpoint uses fetch in test mode', async () => {
    const mockFetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ ok: true }),
      text: () => Promise.resolve('{"ok":true}'),
    } as Response);

    const res = await fetchGoogleEndpoint(makeUrl('example.com/test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      timeoutMs: 1000,
    });
    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
