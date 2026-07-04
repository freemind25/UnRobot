import { describe, it, expect } from 'vitest';
import { BENCHMARK_CONFIGS } from '../benchmarkFramework';

describe('Benchmark Framework S-006 to S-010', () => {
  it('should define 5 benchmark configs', () => {
    expect(BENCHMARK_CONFIGS.length).toBe(5);
  });

  it('should have S-006 targeting gpt-5 with threshold 0.85', () => {
    const s006 = BENCHMARK_CONFIGS.find((c) => c.id === 'S-006');
    expect(s006).toBeDefined();
    expect(s006!.targetModel).toBe('gpt-5');
    expect(s006!.threshold).toBe(0.85);
  });

  it('should have S-010 targeting humanized with threshold 0.70', () => {
    const s010 = BENCHMARK_CONFIGS.find((c) => c.id === 'S-010');
    expect(s010).toBeDefined();
    expect(s010!.targetModel).toBe('humanized');
    expect(s010!.threshold).toBe(0.70);
  });

  // Test all configs have required fields
  const configIds = ['S-006', 'S-007', 'S-008', 'S-009', 'S-010'];
  for (const id of configIds) {
    it(`${id} should have all required fields`, () => {
      const config = BENCHMARK_CONFIGS.find((c) => c.id === id);
      expect(config).toBeDefined();
      expect(config!.name).toBeTruthy();
      expect(config!.threshold).toBeGreaterThan(0);
      expect(config!.regressionDelta).toBeGreaterThan(0);
      expect(config!.corpusId).toBeTruthy();
    });
  }

  it('should have unique benchmark IDs', () => {
    const ids = BENCHMARK_CONFIGS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('should have all 5 expected IDs in order', () => {
    const ids = BENCHMARK_CONFIGS.map((c) => c.id);
    expect(ids).toEqual(['S-006', 'S-007', 'S-008', 'S-009', 'S-010']);
  });

  it('S-006 through S-009 should reference corpus S-004', () => {
    for (const id of ['S-006', 'S-007', 'S-008', 'S-009']) {
      const config = BENCHMARK_CONFIGS.find((c) => c.id === id);
      expect(config!.corpusId).toBe('S-004');
    }
  });

  it('S-010 should reference corpus S-005', () => {
    const config = BENCHMARK_CONFIGS.find((c) => c.id === 'S-010');
    expect(config!.corpusId).toBe('S-005');
  });

  it('all configs should include standard metrics', () => {
    const standardMetrics = ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'];
    for (const config of BENCHMARK_CONFIGS) {
      for (const metric of standardMetrics) {
        expect(config.metrics).toContain(metric);
      }
    }
  });
});