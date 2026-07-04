/**
 * FingerprintAnalysisView — Linguistic Identity Classifier
 *
 * Two modes: Analyse (single text fingerprint) & Comparaison (two-text comparison).
 * Radar chart, category detail cards, feature breakdown bar chart,
 * stability metadata, and history with localStorage persistence.
 */

import { useState, useMemo, useCallback } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
} from 'recharts';
import type { TooltipContentProps } from 'recharts';
import {
  Fingerprint, GitCompareArrows, Save, Trash2, Clock, Shield, AlertTriangle,
  CheckCircle2, XCircle, HelpCircle, FileText, History, ChevronDown, ChevronUp,
  Activity, Zap, Eye, BarChart3, Plus,
} from 'lucide-react';
import {
  analyzeFingerprint, compareTexts, getFingerprintHistory,
  saveFingerprintToHistory, clearFingerprintHistory,
  type FingerprintAnalysisResult, type FingerprintComparisonResult,
} from '@/lib/observatory/fingerprintStore';
import type { AdvancedFingerprint } from '@/lib/v4Fingerprint';

// ── Color constants ────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<string, string> = {
  basic: '#6B4FBB',
  syntax: '#3B82F6',
  rhythm: '#C17F4A',
  lexical: '#22C55E',
  stylistic: '#F59E0B',
};

const CATEGORY_LABELS: Record<string, string> = {
  basic: 'Base',
  syntax: 'Syntaxe',
  rhythm: 'Rythme',
  lexical: 'Lexical',
  stylistic: 'Stylistique',
};

// ── Feature name abbreviations for bar chart Y-axis ────────────────────────

const FEATURE_ABBREV: Record<string, string> = {
  avgSentenceLength: 'Avg Sent.',
  vocabularyDensity: 'Vocab. Dens.',
  connectorRate: 'Connect.',
  repetitionRate: 'Répétition',
  complexity: 'Complexité',
  personalMarkers: 'Perso.',
  subjectFirstRate: 'Sujet 1er',
  adverbFirstRate: 'Adverbe 1er',
  prepositionalStartRate: 'Prép. début',
  subordinateRate: 'Subord.',
  interrogativeRate: 'Interrog.',
  imperativeRate: 'Impératif',
  sentenceLengthCV: 'Long. CV',
  punctuationPer100Words: 'Ponct./100m',
  avgClauseCount: 'Prop. moy.',
  shortSentenceRate: 'Phr. courtes',
  longSentenceRate: 'Phr. longues',
  hapaxLegomenaRate: 'Hapax.',
  functionalWordRate: 'Fonct.',
  abstractWordRate: 'Abstrait',
  avgWordLength: 'Long. mot',
  typeTokenRatio: 'TTR',
  firstPersonRate: '1ère pers.',
  passiveRate: 'Passif',
  nominalizationRate: 'Nominal.',
  hedgingRate: 'Hedging',
  exclamationRate: 'Exclam.',
};

// ── Helpers ────────────────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score > 60) return 'bg-emerald-500';
  if (score > 30) return 'bg-amber-500';
  return 'bg-red-500';
}

function scoreTextColor(score: number): string {
  if (score > 70) return 'text-emerald-400';
  if (score > 40) return 'text-amber-400';
  return 'text-red-400';
}

function similarityBarColor(sim: number): string {
  if (sim > 70) return 'bg-emerald-500';
  if (sim > 50) return 'bg-amber-500';
  return 'bg-red-500';
}

function significanceBadge(sig: string) {
  switch (sig) {
    case 'high': return <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">haute</span>;
    case 'medium': return <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">moyenne</span>;
    default: return <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-500/10 text-zinc-400">faible</span>;
  }
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// ── Custom Tooltips ────────────────────────────────────────────────────────

const RadarTooltip = ({ active, payload }: TooltipContentProps<number, string>) => {
  if (!active || !payload?.length) return null;
  const data = payload[0]?.payload as { category?: string; label?: string; score?: number } | undefined;
  if (!data) return null;
  return (
    <div className="bg-popover border border-border rounded-md px-3 py-2 text-xs shadow-lg">
      <div className="font-medium">{data.label ?? data.category ?? ''}</div>
      <div className="font-mono text-[var(--color-signal)]">{data.score?.toFixed(1)}</div>
    </div>
  );
};

const BarTooltip = ({ active, payload }: TooltipContentProps<number, string>) => {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  if (!entry) return null;
  return (
    <div className="bg-popover border border-border rounded-md px-3 py-2 text-xs shadow-lg">
      <div className="font-medium">{entry.payload?.name ?? ''}</div>
      <div className="flex items-center gap-2 mt-0.5">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
        <span className="text-muted-foreground">Score:</span>
        <span className="font-mono">{(entry.value as number)?.toFixed(1)}</span>
      </div>
      <div className="text-[10px] text-muted-foreground mt-0.5">
        Catégorie: {CATEGORY_LABELS[entry.payload?.category as string] ?? entry.payload?.category}
      </div>
    </div>
  );
};

// ── Verdict display ────────────────────────────────────────────────────────

function VerdictBanner({ verdict, similarity, confidence }: {
  verdict: string;
  similarity: number;
  confidence: number;
}) {
  const config: Record<string, { icon: React.ReactNode; text: string; color: string }> = {
    same_author: {
      icon: <CheckCircle2 className="w-8 h-8 text-emerald-400" />,
      text: 'Même auteur (très probable)',
      color: 'border-emerald-500/30 bg-emerald-500/5',
    },
    likely_same: {
      icon: <CheckCircle2 className="w-8 h-8 text-emerald-400" />,
      text: 'Probablement le même auteur',
      color: 'border-emerald-500/20 bg-emerald-500/5',
    },
    uncertain: {
      icon: <HelpCircle className="w-8 h-8 text-amber-400" />,
      text: 'Incertain — analyse supplémentaire requise',
      color: 'border-amber-500/20 bg-amber-500/5',
    },
    likely_different: {
      icon: <XCircle className="w-8 h-8 text-red-400" />,
      text: 'Probablement des auteurs différents',
      color: 'border-red-500/20 bg-red-500/5',
    },
    different_author: {
      icon: <XCircle className="w-8 h-8 text-red-400" />,
      text: 'Auteurs différents (très probable)',
      color: 'border-red-500/30 bg-red-500/5',
    },
  };
  const c = config[verdict] ?? config.uncertain;
  return (
    <div className={`rounded-lg border p-6 text-center space-y-3 ${c.color}`}>
      <div className="flex justify-center">{c.icon}</div>
      <div className="text-sm font-medium">{c.text}</div>
      <div className="font-mono text-3xl font-bold">{similarity.toFixed(1)}%</div>
      <div className="text-xs text-muted-foreground">
        Confiance : {confidence.toFixed(1)}%
      </div>
      <div className="w-full max-w-xs mx-auto h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${confidence}%`, backgroundColor: confidence > 70 ? '#22C55E' : confidence > 40 ? '#F59E0B' : '#EF4444' }}
        />
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────

export default function FingerprintAnalysisView() {
  const [mode, setMode] = useState<'analysis' | 'comparison'>('analysis');

  // Analysis state
  const [analysisText, setAnalysisText] = useState('');
  const [analysisLabel, setAnalysisLabel] = useState('');
  const [currentAnalysis, setCurrentAnalysis] = useState<FingerprintAnalysisResult | null>(null);
  const [history, setHistory] = useState<FingerprintAnalysisResult[]>(() => getFingerprintHistory());
  const [barExpanded, setBarExpanded] = useState(false);

  // Comparison state
  const [text1, setText1] = useState('');
  const [text2, setText2] = useState('');
  const [label1, setLabel1] = useState('');
  const [label2, setLabel2] = useState('');
  const [currentComparison, setCurrentComparison] = useState<FingerprintComparisonResult | null>(null);
  const [diffExpanded, setDiffExpanded] = useState(true);
  const [sortBy, setSortBy] = useState<'delta' | 'feature' | 'significance'>('delta');

  // ── Radar chart data ──────────────────────────────────────────────────
  const radarData = useMemo(() => {
    if (!currentAnalysis) return [];
    return currentAnalysis.categoryScores.map(cs => ({
      category: cs.category,
      label: cs.label,
      score: cs.score,
      fullMark: 100,
    }));
  }, [currentAnalysis]);

  // ── Bar chart data (sorted by normalizedValue desc) ───────────────────
  const barData = useMemo(() => {
    if (!currentAnalysis) return [];
    return [...currentAnalysis.flatFeatures].sort((a, b) => b.normalizedValue - a.normalizedValue);
  }, [currentAnalysis]);

  // ── Handlers ──────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(() => {
    if (!analysisText.trim()) return;
    const result = analyzeFingerprint(analysisText.trim(), analysisLabel.trim());
    setCurrentAnalysis(result);
    saveFingerprintToHistory(result);
    setHistory(getFingerprintHistory());
  }, [analysisText, analysisLabel]);

  const handleCompare = useCallback(() => {
    if (!text1.trim() || !text2.trim()) return;
    const result = compareTexts(text1.trim(), text2.trim(), label1.trim(), label2.trim());
    setCurrentComparison(result);
  }, [text1, text2, label1, label2]);

  const handleReloadFromHistory = useCallback((item: FingerprintAnalysisResult) => {
    setCurrentAnalysis(item);
  }, []);

  const handleClearHistory = useCallback(() => {
    clearFingerprintHistory();
    setHistory([]);
  }, []);

  // ── Sorted differences for comparison ─────────────────────────────────
  const sortedDifferences = useMemo(() => {
    if (!currentComparison) return [];
    const diff = [...currentComparison.differences];
    if (sortBy === 'delta') diff.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    else if (sortBy === 'feature') diff.sort((a, b) => a.feature.localeCompare(b.feature));
    else diff.sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 };
      return (order[a.significance] ?? 2) - (order[b.significance] ?? 2);
    });
    return diff;
  }, [currentComparison, sortBy]);

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="flex gap-1 p-1 rounded-lg border border-border bg-card/50 w-fit">
        <button
          onClick={() => setMode('analysis')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === 'analysis'
              ? 'bg-[var(--color-signal)] text-white'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Fingerprint className="w-3.5 h-3.5" />
          Analyse
        </button>
        <button
          onClick={() => setMode('comparison')}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === 'comparison'
              ? 'bg-[var(--color-signal)] text-white'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <GitCompareArrows className="w-3.5 h-3.5" />
          Comparaison
        </button>
      </div>

      {/* ═══════════════ ANALYSIS MODE ═══════════════ */}
      {mode === 'analysis' && (
        <div className="space-y-4">
          {/* Section 1: Text Input */}
          <section className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <FileText className="w-3 h-3 inline mr-1.5" />
              Texte à analyser
            </div>
            <input
              type="text"
              placeholder="Libellé (optionnel)"
              value={analysisLabel}
              onChange={e => setAnalysisLabel(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            />
            <textarea
              placeholder="Collez un texte à analyser..."
              value={analysisText}
              onChange={e => setAnalysisText(e.target.value)}
              rows={6}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-y min-h-[120px]"
            />
            <button
              onClick={handleAnalyze}
              disabled={!analysisText.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md bg-[var(--color-signal)] text-white hover:bg-[var(--color-signal)]/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              Analyser
            </button>
          </section>

          {currentAnalysis && (
            <>
              {/* Section 2: Radar Chart */}
              <section className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <Eye className="w-3 h-3 inline mr-1.5" />
                  Profil d'empreinte
                </div>
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                    <PolarGrid stroke="hsl(var(--border))" />
                    <PolarAngleAxis
                      dataKey="label"
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      domain={[0, 100]}
                      tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }}
                    />
                    <Radar
                      name="Empreinte"
                      dataKey="score"
                      stroke="#6B4FBB"
                      fill="#6B4FBB"
                      fillOpacity={0.3}
                      strokeWidth={2}
                    />
                    <Tooltip content={<RadarTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </section>

              {/* Section 3: Category Detail Cards */}
              <section className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <Zap className="w-3 h-3 inline mr-1.5" />
                  Détail par catégorie
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {currentAnalysis.categoryScores.map(cs => (
                    <div
                      key={cs.category}
                      className="rounded-lg border border-border bg-card/50 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{cs.label}</span>
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[cs.category] }}
                        />
                      </div>
                      <div className={`font-mono text-lg font-bold ${scoreTextColor(cs.score)}`}>
                        {cs.score.toFixed(1)}
                      </div>
                      <div className="w-full h-1 bg-secondary rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${scoreColor(cs.score)}`}
                          style={{ width: `${cs.score}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {cs.features} features
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Section 4: Feature Breakdown Bar Chart */}
              <section className="rounded-lg border border-border bg-card/50 space-y-0 overflow-hidden">
                <button
                  onClick={() => setBarExpanded(!barExpanded)}
                  className="w-full flex items-center justify-between p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider hover:bg-accent/50 transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <BarChart3 className="w-3 h-3" />
                    Breakdown des 27 features
                  </span>
                  {barExpanded
                    ? <ChevronUp className="w-3.5 h-3.5" />
                    : <ChevronDown className="w-3.5 h-3.5" />
                  }
                </button>
                {barExpanded && (
                  <div className="px-4 pb-4">
                    <ResponsiveContainer width="100%" height={Math.max(250, barData.length * 20)}>
                      <BarChart
                        data={barData}
                        layout="vertical"
                        margin={{ top: 0, right: 30, left: 80, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={75}
                          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                          tickFormatter={(v: string) => FEATURE_ABBREV[v] ?? v}
                        />
                        <Tooltip content={<BarTooltip />} />
                        <Bar dataKey="normalizedValue" radius={[0, 3, 3, 0]} barSize={12}>
                          {barData.map((entry, idx) => (
                            <Cell key={idx} fill={CATEGORY_COLORS[entry.category] ?? '#6B4FBB'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              {/* Section 5: Stability + Metadata */}
              <section className="rounded-lg border border-border bg-card/50 p-4">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                  <Shield className="w-3 h-3 inline mr-1.5" />
                  Métadonnées
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground">Mots</div>
                    <div className="font-mono text-sm font-bold">{currentAnalysis.wordCount}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground">Phrases</div>
                    <div className="font-mono text-sm font-bold">{currentAnalysis.sentenceCount}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground">Stabilité</div>
                    <div className={`font-mono text-sm font-bold ${scoreTextColor(currentAnalysis.stability)}`}>
                      {currentAnalysis.stability.toFixed(1)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground">Horodatage</div>
                    <div className="text-xs">{formatDate(currentAnalysis.timestamp)}</div>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Section 6: History */}
          {history.length > 0 && (
            <section className="rounded-lg border border-border bg-card/50 space-y-0 overflow-hidden">
              <div className="flex items-center justify-between p-4">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3 h-3" />
                  Historique ({history.length})
                </div>
                <button
                  onClick={handleClearHistory}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Effacer
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto px-4 pb-4 space-y-2">
                {history.map(item => (
                  <button
                    key={item.id}
                    onClick={() => handleReloadFromHistory(item)}
                    className="w-full text-left p-3 rounded-md border border-border bg-background/50 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium truncate max-w-[60%]">{item.label}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDate(item.timestamp)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground">
                        {item.wordCount} mots
                      </span>
                      <span className={`text-[10px] font-mono ${scoreTextColor(item.stability)}`}>
                        {item.stability.toFixed(0)}
                      </span>
                      <div className="flex gap-0.5 ml-auto">
                        {item.categoryScores.map(cs => (
                          <div
                            key={cs.category}
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[cs.category], opacity: cs.score / 100 }}
                            title={`${cs.label}: ${cs.score.toFixed(1)}`}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ═══════════════ COMPARISON MODE ═══════════════ */}
      {mode === 'comparison' && (
        <div className="space-y-4">
          {/* Section 1: Two Text Inputs */}
          <section className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <GitCompareArrows className="w-3 h-3 inline mr-1.5" />
              Textes à comparer
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Libellé texte 1 (optionnel)"
                  value={label1}
                  onChange={e => setLabel1(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
                />
                <textarea
                  placeholder="Collez le premier texte..."
                  value={text1}
                  onChange={e => setText1(e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-y min-h-[100px]"
                />
              </div>
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Libellé texte 2 (optionnel)"
                  value={label2}
                  onChange={e => setLabel2(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
                />
                <textarea
                  placeholder="Collez le second texte..."
                  value={text2}
                  onChange={e => setText2(e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-y min-h-[100px]"
                />
              </div>
            </div>
            <button
              onClick={handleCompare}
              disabled={!text1.trim() || !text2.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md bg-[var(--color-signal)] text-white hover:bg-[var(--color-signal)]/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              Comparer
            </button>
          </section>

          {currentComparison && (
            <>
              {/* Section 2: Verdict Banner */}
              <VerdictBanner
                verdict={currentComparison.verdict}
                similarity={currentComparison.similarity}
                confidence={currentComparison.confidence}
              />

              {/* Section 3: Category Similarity Bars */}
              <section className="rounded-lg border border-border bg-card/50 p-4 space-y-3">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <BarChart3 className="w-3 h-3 inline mr-1.5" />
                  Similarité par catégorie
                </div>
                <div className="space-y-2">
                  {currentComparison.categorySimilarities.map(cs => (
                    <div key={cs.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[cs.category] }}
                          />
                          <span>{CATEGORY_LABELS[cs.category] ?? cs.category}</span>
                        </div>
                        <span className="font-mono font-bold">{cs.similarity.toFixed(1)}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${similarityBarColor(cs.similarity)}`}
                          style={{ width: `${cs.similarity}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Section 4: Differences Table */}
              <section className="rounded-lg border border-border bg-card/50 space-y-0 overflow-hidden">
                <div className="flex items-center justify-between p-4">
                  <button
                    onClick={() => setDiffExpanded(!diffExpanded)}
                    className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    Différences ({currentComparison.differences.length})
                    {diffExpanded
                      ? <ChevronUp className="w-3.5 h-3.5" />
                      : <ChevronDown className="w-3.5 h-3.5" />
                    }
                  </button>
                  {diffExpanded && (
                    <div className="flex gap-1">
                      {(['delta', 'feature', 'significance'] as const).map(s => (
                        <button
                          key={s}
                          onClick={() => setSortBy(s)}
                          className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                            sortBy === s
                              ? 'bg-[var(--color-signal)] text-white'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {s === 'delta' ? 'Delta' : s === 'feature' ? 'Feature' : 'Signif.'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {diffExpanded && (
                  <div className="max-h-96 overflow-y-auto px-4 pb-4">
                    {sortedDifferences.length === 0 ? (
                      <div className="text-center py-6 text-xs text-muted-foreground">
                        Aucune différence détectée.
                      </div>
                    ) : (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[10px] text-muted-foreground uppercase tracking-wider border-b border-border">
                            <th className="text-left py-1.5 pr-2">Feature</th>
                            <th className="text-right py-1.5 px-2 font-mono">Texte 1</th>
                            <th className="text-right py-1.5 px-2 font-mono">Texte 2</th>
                            <th className="text-right py-1.5 px-2 font-mono">Delta</th>
                            <th className="text-right py-1.5 pl-2">Signif.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedDifferences.map((d, idx) => (
                            <tr key={`${d.feature}-${idx}`} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                              <td className="py-1.5 pr-2 truncate max-w-[140px]" title={d.feature}>
                                {d.feature}
                              </td>
                              <td className="text-right py-1.5 px-2 font-mono">{d.value1.toFixed(4)}</td>
                              <td className="text-right py-1.5 px-2 font-mono">{d.value2.toFixed(4)}</td>
                              <td className="text-right py-1.5 px-2 font-mono">{d.delta > 0 ? '+' : ''}{d.delta.toFixed(4)}</td>
                              <td className="text-right py-1.5 pl-2">{significanceBadge(d.significance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}