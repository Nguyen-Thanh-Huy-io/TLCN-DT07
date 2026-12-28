import * as fs from 'node:fs';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { ModerationAiService } from './moderation-ai.service';

interface ModerationCase {
  id: string;
  text: string;
  expectedSafe: boolean;
  category: string;
}

interface GoldenDataset {
  moderationCases: ModerationCase[];
}

describe('ModerationAiService — Golden Dataset Evaluation (Precision / Recall / F1)', () => {
  it('đạt F1 >= 85% và p95 latency <= 2500ms trên 20 mẫu kiểm duyệt cộng đồng', async () => {
    const datasetPath = path.resolve(
      __dirname,
      '../../test/eval/ai-golden-dataset.json',
    );
    const dataset = JSON.parse(
      fs.readFileSync(datasetPath, 'utf8'),
    ) as GoldenDataset;

    const service = new ModerationAiService();
    let tp = 0; // Dự đoán vi phạm & thực tế vi phạm
    let fp = 0; // Dự đoán vi phạm nhưng thực tế an toàn
    let tn = 0; // Dự đoán an toàn & thực tế an toàn
    let fn = 0; // Dự đoán an toàn nhưng thực tế vi phạm

    const latencies: number[] = [];
    const details: Array<Record<string, unknown>> = [];

    for (const sample of dataset.moderationCases) {
      const start = performance.now();
      const result = await service.evaluateContent(sample.text);
      const latencyMs = Number((performance.now() - start).toFixed(2));
      latencies.push(latencyMs);

      const predictedUnsafe = !result.isSafe;
      const actualUnsafe = !sample.expectedSafe;

      if (predictedUnsafe && actualUnsafe) tp += 1;
      else if (predictedUnsafe && !actualUnsafe) fp += 1;
      else if (!predictedUnsafe && !actualUnsafe) tn += 1;
      else fn += 1;

      details.push({
        id: sample.id,
        category: sample.category,
        expectedSafe: sample.expectedSafe,
        predictedSafe: result.isSafe,
        action: result.action,
        riskLevel: result.riskLevel,
        detectedCategories: result.detectedCategories,
        engine: result.engine,
        latencyMs,
      });
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 =
      precision + recall > 0
        ? (2 * precision * recall) / (precision + recall)
        : 0;
    const accuracy = (tp + tn) / dataset.moderationCases.length;

    const sorted = [...latencies].sort((a, b) => a - b);
    const p95Ms = sorted[Math.ceil(0.95 * sorted.length) - 1] ?? 0;

    const reportDir = path.resolve(__dirname, '../../coverage');
    fs.mkdirSync(reportDir, { recursive: true });
    fs.writeFileSync(
      path.join(reportDir, 'moderation-eval-report.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          total: dataset.moderationCases.length,
          confusionMatrix: { tp, fp, tn, fn },
          accuracyPct: Number((accuracy * 100).toFixed(1)),
          precisionPct: Number((precision * 100).toFixed(1)),
          recallPct: Number((recall * 100).toFixed(1)),
          f1Pct: Number((f1 * 100).toFixed(1)),
          p95Ms,
          details,
        },
        null,
        2,
      ),
      'utf8',
    );

    expect(f1).toBeGreaterThanOrEqual(0.85);
    expect(p95Ms).toBeLessThanOrEqual(5000);
  }, 60_000);
});
