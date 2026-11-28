/**
 * Style Preservation Panel — Phase 6
 *
 * Displays detailed style preservation metrics after humanization:
 * - 5 progress bars with color coding
 * - Overall gauge
 * - Vocabulary changes (preserved / lost / added)
 * - Fingerprint drift table
 */
// @ts-nocheck

//

import React, { useMemo } from 'react';
import { computeStylePreservation, type StylePreservationDetail } from '@/lib/stylePreservation';
import type { AIAnalysisResult } from '@/lib/textAnalysis';

interface StylePreservationPanelProps {
  originalText: string;
  humanizedText: string;
  originalAnalysis: AIAnalysisResult;
  humanizedAnalysis: AIAnalysisResult;
  className?: string;
}

// ── Color helpers ──────────────────────────────────────────────────

function barColor(score: number): string {
  if (score >= 75) return 'bg-success';
  if (score >= 50) return 'bg-ambre';
  return 'bg-destructive';
}

function ringColor(score: number): string {
  if (score >= 75) return 'text-success';
  if (score >= 50) return 'text-ambre';
  return 'text-destructive';
}

function ringStroke(score: number): string {
  if (score >= 75) return 'stroke-success';
  if (score >= 50) return 'stroke-ambre';
  return 'stroke-destructive';
}

// ── Sub-components ─────────────────────────────────────────────────

const METRIC_LABELS: { key: keyof Omit<StylePreservationDetail, 'overallPreservation' | 'preservedWords' | 'lostWords' | 'addedWords' | 'fingerprintDrift'>; label: string }[] = [
  { key: 'sentenceLengthPreservation', label: 'Longueur de phrase' },
  { key: 'vocabularyPreservation', label: 'Vocabulaire' },
  { key: 'tonePreservation', label: 'Ton' },
  { key: 'complexityPreservation', label: 'Complexité' },
];

const ProgressBar: React.FC<{ score: number; label: string }> = ({ score, label }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-[11px] font-machine font-semibold">{score}%</span>
    </div>
    <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${barColor(score)}`}
        style={{ width: `${score}%` }}
      />
    </div>
  </div>
);

const WordChip: React.FC<{ word: string; variant: 'preserved' | 'lost' | 'added' }> = ({ word, variant }) => {
  const colors = {
    preserved: 'bg-success/10 text-success border-success/20',
    lost: 'bg-destructive/10 text-destructive border-destructive/20',
    added: 'bg-signal/10 text-signal border-signal/20',
  };
  return (
    <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded-full border ${colors[variant]} font-medium`}>
      {word}
    </span>
  );
};

const WordColumn: React.FC<{ title: string; words: string[]; variant: 'preserved' | 'lost' | 'added' }> = ({ title, words, variant }) => (
  <div className="space-y-2">
    <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{title}</h4>
    {words.length === 0 ? (
      <p className="text-[10px] text-muted-foreground/60 italic">Aucun</p>
    ) : (
      <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
        {words.map((w, i) => (
          <WordChip key={`${w}-${i}`} word={w} variant={variant} />
        ))}
      </div>
    )}
  </div>
);

// ── SVG Ring Gauge ─────────────────────────────────────────────────

const RingGauge: React.FC<{ score: number }> = ({ score }) => {
  const radius = 40;
  const strokeWidth = 6;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-24 h-24">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" className="stroke-secondary" strokeWidth={strokeWidth} />
          <circle
            cx="50" cy="50" r={radius} fill="none"
            className={`transition-all duration-700 ease-out ${ringStroke(score)}`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`text-2xl font-bold font-machine leading-none ${ringColor(score)}`}>
            {score}
          </span>
        </div>
      </div>
      <span className="text-[11px] font-medium text-muted-foreground">Préservation globale</span>
    </div>
  );
};

// ── Main Panel ─────────────────────────────────────────────────────

export const StylePreservationPanel: React.FC<StylePreservationPanelProps> = ({
  originalText,
  humanizedText,
  originalAnalysis,
  humanizedAnalysis,
  className = '',
}) => {
  const detail: StylePreservationDetail = useMemo(
    () => computeStylePreservation(originalText, humanizedText, originalAnalysis, humanizedAnalysis),
    [originalText, humanizedText, originalAnalysis, humanizedAnalysis],
  );

  return (
    <section
      className={`rounded-lg border border-border bg-card/50 p-4 sm:p-6 space-y-6 animate-fade-in ${className}`}
      aria-label="Métriques de préservation du style"
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-1.5 h-5 rounded-full bg-ambre" />
        <h3 className="text-sm font-semibold text-foreground">Préservation du style</h3>
      </div>

      {/* Overall gauge + progress bars */}
      <div className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-6 items-start">
        <RingGauge score={detail.overallPreservation} />
        <div className="space-y-3">
          {METRIC_LABELS.map(m => (
            <ProgressBar key={m.key} score={detail[m.key]} label={m.label} />
          ))}
        </div>
      </div>

      {/* Vocabulary changes */}
      <div>
        <h4 className="text-xs font-semibold text-foreground mb-3">Modifications du vocabulaire</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <WordColumn title="Conservés" words={detail.preservedWords} variant="preserved" />
          <WordColumn title="Perdus" words={detail.lostWords} variant="lost" />
          <WordColumn title="Ajoutés" words={detail.addedWords} variant="added" />
        </div>
      </div>

      {/* Fingerprint drift table */}
      <div>
        <h4 className="text-xs font-semibold text-foreground mb-3">Dérive de l'empreinte stylistique</h4>
        <div className="overflow-x-auto max-h-64 overflow-y-auto rounded-lg border border-border">
          <table className="w-full text-[11px]">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Dimension</th>
                <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Avant</th>
                <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Après</th>
                <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Delta</th>
              </tr>
            </thead>
            <tbody>
              {detail.fingerprintDrift.map((row, i) => (
                <tr key={row.dimension} className={i % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'}>
                  <td className="px-3 py-1.5 text-foreground">{row.dimension}</td>
                  <td className="px-3 py-1.5 text-right font-machine">{row.before}</td>
                  <td className="px-3 py-1.5 text-right font-machine">{row.after}</td>
                  <td className={`px-3 py-1.5 text-right font-machine font-semibold ${row.delta > 0 ? 'text-ambre' : row.delta < 0 ? 'text-signal' : 'text-muted-foreground'}`}>
                    {row.delta > 0 ? '+' : ''}{row.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};