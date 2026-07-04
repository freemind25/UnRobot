import { useState, useMemo } from 'react';
import {
  ArrowLeftRight, GitCompareArrows, Zap, Clock, Target, BarChart3,
  CheckCircle2, AlertTriangle, XCircle, ChevronDown, ChevronUp, Activity,
  FileText, Gauge, Layers,
} from 'lucide-react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
} from 'recharts';
import {
  analyzeStyleProfile, createTransferPlan, estimateTransferFeasibility,
  type StyleProfile, type TransferPlan, type TransferTransformation,
} from '@/lib/styleTransferEngine';
import type { AdvancedFingerprint } from '@/lib/v4Fingerprint';

// ── Translation helpers ─────────────────────────────────────────────────────

const FEATURE_LABELS: Record<string, string> = {
  avgSentenceLength: 'Longueur moy. phrases', vocabularyDensity: 'Densité lexicale',
  connectorRate: 'Taux de connecteurs', repetitionRate: 'Taux de répétition',
  complexity: 'Complexité', personalMarkers: 'Marqueurs personnels',
  subjectFirstRate: 'Sujet en tête', adverbFirstRate: 'Adverbe en tête',
  prepositionalStartRate: 'Début prépositionnel', subordinateRate: 'Taux de subordination',
  interrogativeRate: 'Taux interrogatif', imperativeRate: 'Taux impératif',
  sentenceLengthCV: 'Variation longueur', punctuationPer100Words: 'Ponctuation/100 mots',
  avgClauseCount: 'Clauses moyennes', shortSentenceRate: 'Phrases courtes',
  longSentenceRate: 'Phrases longues',
  hapaxLegomenaRate: 'Hapax legomena', functionalWordRate: 'Mots fonctionnels',
  abstractWordRate: 'Mots abstraits', avgWordLength: 'Longueur moy. mots',
  typeTokenRatio: 'Ratio type/token',
  firstPersonRate: 'Première personne', passiveRate: 'Voix passive',
  nominalizationRate: 'Nominalisation', hedgingRate: 'Hedging',
  exclamationRate: 'Exclamations',
};

const CATEGORY_LABELS: Record<string, string> = {
  syntax: 'Syntaxe', rhythm: 'Rythme', lexical: 'Lexical', stylistic: 'Stylistique',
};

const CATEGORY_COLORS: Record<string, string> = {
  syntax: '#3B82F6', rhythm: '#C17F4A', lexical: '#22C55E', stylistic: '#F59E0B',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'facile', medium: 'moyen', hard: 'difficile',
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: 'text-success', medium: 'text-warning', hard: 'text-destructive',
};

const DIFFICULTY_BG: Record<string, string> = {
  easy: 'bg-success/10 text-success',
  medium: 'bg-warning/10 text-warning',
  hard: 'bg-destructive/10 text-destructive',
};

const DIFFICULTY_CHART_COLORS: Record<string, string> = {
  easy: '#22C55E', medium: '#F59E0B', hard: '#EF4444',
};

// ── Radar data normalizer ───────────────────────────────────────────────────

function normalizeCategoryTo100(val: number): number {
  return Math.max(0, Math.min(100, val * 100));
}

function buildRadarData(fp: AdvancedFingerprint): number[] {
  // Basic
  const basicAvg = normalizeCategoryTo100(
    (fp.basic.avgSentenceLength / 40 + fp.basic.vocabularyDensity + fp.basic.connectorRate +
     fp.basic.repetitionRate + fp.basic.complexity / 10 + fp.basic.personalMarkers) / 6
  );
  // Syntax
  const syntaxVals = Object.values(fp.syntax);
  const syntaxAvg = normalizeCategoryTo100(syntaxVals.reduce((a, b) => a + b, 0) / syntaxVals.length);
  // Rhythm
  const rhythmAvg = normalizeCategoryTo100(
    (fp.rhythm.sentenceLengthCV + fp.rhythm.punctuationPer100Words / 10 +
     fp.rhythm.avgClauseCount / 5 + fp.rhythm.shortSentenceRate + fp.rhythm.longSentenceRate) / 5
  );
  // Lexical
  const lexicalVals = Object.values(fp.lexical);
  const lexicalAvg = normalizeCategoryTo100(lexicalVals.reduce((a, b) => a + b, 0) / lexicalVals.length);
  // Stylistic
  const stylisticVals = Object.values(fp.stylistic);
  const stylisticAvg = normalizeCategoryTo100(stylisticVals.reduce((a, b) => a + b, 0) / stylisticVals.length);

  return [basicAvg, syntaxAvg, rhythmAvg, lexicalAvg, stylisticAvg];
}

// ── Custom Radar Tooltip ────────────────────────────────────────────────────

interface RadarTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}

const RadarTooltipContent = ({ active, payload, label }: RadarTooltipProps) => {
  if (!active || !payload || !label) return null;
  return (
    <div className="rounded-lg border border-border bg-card/95 backdrop-blur-sm px-3 py-2 shadow-xl">
      <div className="text-[10px] font-medium text-foreground mb-1">{label}</div>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-mono text-foreground">{entry.value.toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
};

// ── Delta Bar Component ─────────────────────────────────────────────────────

function DeltaBar({ current, target }: { current: number; target: number }) {
  const absDelta = Math.abs(target - current);
  const maxDisplay = 0.5;
  const width = Math.min(100, (absDelta / maxDisplay) * 100);
  const direction = target > current ? 'right' : 'left';
  const color = absDelta > 0.2 ? '#EF4444' : absDelta > 0.1 ? '#F59E0B' : '#22C55E';

  return (
    <div className="relative h-2 w-full bg-secondary/50 rounded-full overflow-hidden">
      <div
        className="absolute top-0 h-full rounded-full transition-all"
        style={{
          width: `${width}%`,
          backgroundColor: color,
          ...(direction === 'right' ? { left: 0 } : { right: 0 }),
        }}
      />
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

export default function StyleTransferView() {
  const [sourceText, setSourceText] = useState('');
  const [targetText, setTargetText] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [targetName, setTargetName] = useState('');
  const [plan, setPlan] = useState<TransferPlan | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['syntax']));
  const [expandedTechniques, setExpandedTechniques] = useState<Set<string>>(new Set());

  // ── Run analysis ──
  const handleAnalyze = () => {
    if (!sourceText.trim() || !targetText.trim()) return;
    const srcProfile = analyzeStyleProfile(sourceText, sourceName || undefined);
    const tgtProfile = analyzeStyleProfile(targetText, targetName || undefined);
    const result = createTransferPlan(srcProfile, tgtProfile);
    setPlan(result);
    // Expand first category by default
    const cats = [...new Set(result.transformations.map(t => t.category))];
    setExpandedCategories(new Set(cats.length > 0 ? [cats[0]] : []));
    setExpandedTechniques(new Set());
  };

  // ── Toggle category expansion ──
  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  // ── Toggle techniques expansion ──
  const toggleTechniques = (key: string) => {
    setExpandedTechniques(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // ── Feasibility score derived from plan ──
  const feasibility = plan ? estimateTransferFeasibility(plan) : 0;

  // ── Radar chart data ──
  const radarData = useMemo(() => {
    if (!plan) return [];
    const srcVals = buildRadarData(plan.sourceFingerprint);
    const tgtVals = buildRadarData(plan.targetFingerprint);
    return [
      { axis: 'Base', Source: srcVals[0], Cible: tgtVals[0] },
      { axis: 'Syntaxe', Source: srcVals[1], Cible: tgtVals[1] },
      { axis: 'Rythme', Source: srcVals[2], Cible: tgtVals[2] },
      { axis: 'Lexical', Source: srcVals[3], Cible: tgtVals[3] },
      { axis: 'Stylistique', Source: srcVals[4], Cible: tgtVals[4] },
    ];
  }, [plan]);

  // ── Transformations grouped by category ──
  const groupedTransformations = useMemo(() => {
    if (!plan) return {};
    const groups: Record<string, TransferTransformation[]> = {};
    for (const t of plan.transformations) {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category].push(t);
    }
    return groups;
  }, [plan]);

  // ── Category summary cards ──
  const categorySummaries = useMemo(() => {
    if (!plan) return [];
    const categories = ['syntax', 'rhythm', 'lexical', 'stylistic'] as const;
    return categories.map(cat => {
      const transforms = plan.transformations.filter(t => t.category === cat);
      const easy = transforms.filter(t => t.difficulty === 'easy').length;
      const medium = transforms.filter(t => t.difficulty === 'medium').length;
      const hard = transforms.filter(t => t.difficulty === 'hard').length;
      return { category: cat, total: transforms.length, easy, medium, hard };
    });
  }, [plan]);

  // ── Stacked bar chart data for difficulty distribution ──
  const difficultyBarData = useMemo(() => {
    return categorySummaries
      .filter(c => c.total > 0)
      .map(c => ({
        name: CATEGORY_LABELS[c.category] || c.category,
        facile: c.easy,
        moyen: c.medium,
        difficile: c.hard,
      }));
  }, [categorySummaries]);

  // ── Feasibility color and subtitle ──
  const feasibilityColor = feasibility > 70 ? 'text-success' : feasibility > 40 ? 'text-warning' : 'text-destructive';
  const feasibilityBg = feasibility > 70 ? 'bg-success/10' : feasibility > 40 ? 'bg-warning/10' : 'bg-destructive/10';
  const feasibilityIcon = feasibility > 70 ? CheckCircle2 : feasibility > 40 ? AlertTriangle : XCircle;
  const feasibilitySubtitle = feasibility > 70
    ? 'Transfert réalisable avec des ajustements mineurs'
    : feasibility > 40
      ? 'Transfert possible mais nécessite des modifications significatives'
      : 'Transfert complexe — de nombreuses caractéristiques divergent';

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div>
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <GitCompareArrows className="w-4 h-4 text-[var(--color-signal)]" />
          Analyse de Transfert de Style
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          Comparez deux textes pour identifier les transformations stylistiques nécessaires
        </p>
      </div>

      {/* ── Section 2: Two Text Inputs ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Source */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <FileText className="w-3 h-3 text-[var(--color-signal)]" />
            Style Source
          </label>
          <input
            type="text"
            placeholder="Nom du profil source"
            value={sourceName}
            onChange={e => setSourceName(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs"
          />
          <textarea
            placeholder="Collez ou saisissez le texte source..."
            value={sourceText}
            onChange={e => setSourceText(e.target.value)}
            rows={7}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs resize-y placeholder:text-muted-foreground/50"
          />
        </div>

        {/* Target */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <Target className="w-3 h-3 text-[var(--color-ambre)]" />
            Style Cible
          </label>
          <input
            type="text"
            placeholder="Nom du profil cible"
            value={targetName}
            onChange={e => setTargetName(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs"
          />
          <textarea
            placeholder="Collez ou saisissez le texte cible..."
            value={targetText}
            onChange={e => setTargetText(e.target.value)}
            rows={7}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs resize-y placeholder:text-muted-foreground/50"
          />
        </div>
      </div>

      {/* ── Analyze button ── */}
      <div className="flex justify-center">
        <button
          onClick={handleAnalyze}
          disabled={!sourceText.trim() || !targetText.trim()}
          className="flex items-center gap-2 px-5 py-2 rounded-md bg-[var(--color-signal)] hover:bg-[var(--color-signal)]/80 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Analyser le transfert
        </button>
      </div>

      {/* ── Section 3: Results ── */}
      {plan && (
        <div className="space-y-5">
          {/* 3a. Feasibility Banner */}
          <div className={`rounded-lg border border-border ${feasibilityBg} p-4`}>
            <div className="flex items-center gap-3">
              <feasibilityIcon className={`w-6 h-6 ${feasibilityColor} shrink-0`} />
              <div className="flex-1">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
                  Faisabilité du transfert
                </div>
                <div className="flex items-baseline gap-2">
                  <span className={`font-mono text-3xl font-bold ${feasibilityColor}`}>
                    {feasibility.toFixed(1)}
                  </span>
                  <span className="text-xs text-muted-foreground">/100</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{feasibilitySubtitle}</p>
              </div>
            </div>
          </div>

          {/* 3b. Dual Radar Chart */}
          <div className="rounded-lg border border-border bg-card/50 p-4">
            <div className="text-xs font-medium text-foreground mb-3 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[var(--color-signal)]" />
              Comparaison des profils
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }}
                />
                <Radar
                  name="Source"
                  dataKey="Source"
                  stroke="#6B4FBB"
                  fill="#6B4FBB"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
                <Radar
                  name="Cible"
                  dataKey="Cible"
                  stroke="#C17F4A"
                  fill="#C17F4A"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
                <Tooltip content={<RadarTooltipContent />} />
              </RadarChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-6 mt-2">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#6B4FBB' }} />
                Source
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#C17F4A' }} />
                Cible
              </div>
            </div>
          </div>

          {/* 3c. Transformation Categories Summary */}
          {categorySummaries.some(c => c.total > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {categorySummaries.map(({ category, total, easy, medium, hard }) => (
                <div
                  key={category}
                  className="rounded-lg border border-border bg-card/50 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-foreground">
                      {CATEGORY_LABELS[category]}
                    </span>
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: `${CATEGORY_COLORS[category]}15`, color: CATEGORY_COLORS[category] }}
                    >
                      {total}
                    </span>
                  </div>

                  {/* Difficulty breakdown */}
                  <div className="flex items-center gap-2 text-[10px]">
                    {easy > 0 && (
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-success" />
                        <span className="text-muted-foreground">{easy} facile{easy > 1 ? 's' : ''}</span>
                      </span>
                    )}
                    {medium > 0 && (
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                        <span className="text-muted-foreground">{medium} moyen{medium > 1 ? 's' : ''}</span>
                      </span>
                    )}
                    {hard > 0 && (
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
                        <span className="text-muted-foreground">{hard} difficile{hard > 1 ? 's' : ''}</span>
                      </span>
                    )}
                  </div>

                  {/* Proportion bar */}
                  {total > 0 && (
                    <div className="flex h-1.5 rounded-full overflow-hidden bg-secondary/50">
                      {easy > 0 && (
                        <div
                          className="h-full bg-success"
                          style={{ width: `${(easy / total) * 100}%` }}
                        />
                      )}
                      {medium > 0 && (
                        <div
                          className="h-full bg-warning"
                          style={{ width: `${(medium / total) * 100}%` }}
                        />
                      )}
                      {hard > 0 && (
                        <div
                          className="h-full bg-destructive"
                          style={{ width: `${(hard / total) * 100}%` }}
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 3d. Transformations List (collapsible by category) */}
          {Object.keys(groupedTransformations).length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[var(--color-signal)]" />
                Transformations détaillées
              </div>
              {(['syntax', 'rhythm', 'lexical', 'stylistic'] as const).map(cat => {
                const transforms = groupedTransformations[cat];
                if (!transforms || transforms.length === 0) return null;
                const isExpanded = expandedCategories.has(cat);
                return (
                  <div key={cat} className="rounded-lg border border-border bg-card/50 overflow-hidden">
                    {/* Category header */}
                    <button
                      onClick={() => toggleCategory(cat)}
                      className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary/30 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                        />
                        <span className="text-xs font-medium text-foreground">
                          {CATEGORY_LABELS[cat]}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          ({transforms.length})
                        </span>
                      </div>
                      {isExpanded
                        ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                        : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                      }
                    </button>

                    {/* Transformations */}
                    {isExpanded && (
                      <div className="border-t border-border divide-y divide-border">
                        {transforms.map((t, idx) => {
                          const techKey = `${cat}-${idx}`;
                          const techExpanded = expandedTechniques.has(techKey);
                          return (
                            <div key={techKey} className="px-4 py-3 space-y-2">
                              {/* Feature name + difficulty */}
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-foreground font-medium">
                                  {FEATURE_LABELS[t.feature] || t.feature}
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${DIFFICULTY_BG[t.difficulty]}`}>
                                  {DIFFICULTY_LABELS[t.difficulty]}
                                </span>
                              </div>

                              {/* Current → Target values */}
                              <div className="flex items-center gap-2 text-[11px]">
                                <span className="font-mono text-[var(--color-signal)]">{t.currentValue.toFixed(4)}</span>
                                <ArrowLeftRight className="w-3 h-3 text-muted-foreground shrink-0" />
                                <span className="font-mono text-[var(--color-ambre)]">{t.targetValue.toFixed(4)}</span>
                              </div>

                              {/* Delta bar */}
                              <DeltaBar current={t.currentValue} target={t.targetValue} />

                              {/* Techniques (collapsible) */}
                              {t.techniques.length > 0 && (
                                <div>
                                  <button
                                    onClick={() => toggleTechniques(techKey)}
                                    className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                                  >
                                    {techExpanded
                                      ? <ChevronUp className="w-3 h-3" />
                                      : <ChevronDown className="w-3 h-3" />
                                    }
                                    Techniques ({t.techniques.length})
                                  </button>
                                  {techExpanded && (
                                    <ul className="mt-1.5 ml-4 space-y-1">
                                      {t.techniques.map((tech, ti) => (
                                        <li key={ti} className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                                          <span className="w-1 h-1 rounded-full bg-muted-foreground/50 mt-1.5 shrink-0" />
                                          {tech}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 3e. Difficulty Distribution Bar Chart */}
          {difficultyBarData.length > 0 && (
            <div className="rounded-lg border border-border bg-card/50 p-4">
              <div className="text-xs font-medium text-foreground mb-3 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-[var(--color-signal)]" />
                Distribution des difficultés
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={difficultyBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '11px',
                      color: 'hsl(var(--foreground))',
                    }}
                    itemStyle={{ padding: '2px 0' }}
                  />
                  <Bar dataKey="facile" stackId="a" fill={DIFFICULTY_CHART_COLORS.easy} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="moyen" stackId="a" fill={DIFFICULTY_CHART_COLORS.medium} />
                  <Bar dataKey="difficile" stackId="a" fill={DIFFICULTY_CHART_COLORS.hard} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              {/* Legend */}
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: DIFFICULTY_CHART_COLORS.easy }} />
                  Facile
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: DIFFICULTY_CHART_COLORS.medium }} />
                  Moyen
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: DIFFICULTY_CHART_COLORS.hard }} />
                  Difficile
                </div>
              </div>
            </div>
          )}

          {/* Empty state: no transformations */}
          {plan.transformations.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-xs">
              <CheckCircle2 className="w-6 h-6 mx-auto mb-2 opacity-30" />
              Les deux styles sont très similaires — aucune transformation significative détectée.
            </div>
          )}
        </div>
      )}
    </div>
  );
}