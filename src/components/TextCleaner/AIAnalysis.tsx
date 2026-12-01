import React from "react";
import { AIAnalysisResult } from "@/hooks/useAIDetector";
import { HybridAnalysis, ModelInfo, ModelState } from "@/lib/ml/types";
import { MLStatus } from "./MLStatus";
import { AlertTriangle, CheckCircle, XCircle, Bot, Brain, Sparkles, MessageSquare, Gauge, BookOpen, Layers, Wand2, Check, X, Shield, Eye, Fingerprint, TrendingUp, Activity, BarChart3, ChevronDown, ChevronUp, Highlighter } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard, EvidenceCard } from "@/components/ui/cards";
import { ZoneLabel } from "./Header";
import { WaterfallChart } from "@/components/charts/WaterfallChart";
import { computeModuleContributions } from "@/lib/textAnalysis";
import { useTranslation } from "@/i18n/useTranslation";

/* ── Classification badge ──────────────────────────────── */

const CLASSIFICATION_CONFIG: Record<string, { label: string; color: string; bgColor: string; borderColor: string; icon: React.ReactNode }> = {
  human: {
    label: "Humain",
    color: "text-success",
    bgColor: "bg-success/10",
    borderColor: "border-success/30",
    icon: <CheckCircle className="w-4 h-4 text-success" />,
  },
  ai: {
    label: "IA probable",
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    borderColor: "border-destructive/30",
    icon: <XCircle className="w-4 h-4 text-destructive" />,
  },
  ai_humanized: {
    label: "IA humanisée",
    color: "text-warning",
    bgColor: "bg-warning/10",
    borderColor: "border-warning/30",
    icon: <Shield className="w-4 h-4 text-warning" />,
  },
  ai_paraphrased: {
    label: "IA paraphrasée",
    color: "text-warning",
    bgColor: "bg-warning/10",
    borderColor: "border-warning/30",
    icon: <Eye className="w-4 h-4 text-warning" />,
  },
  indeterminate: {
    label: "Indéterminé",
    color: "text-muted-foreground",
    bgColor: "bg-muted/10",
    borderColor: "border-border",
    icon: <AlertTriangle className="w-4 h-4 text-muted-foreground" />,
  },
  insufficient: {
    label: "Analyse insuffisante",
    color: "text-muted-foreground",
    bgColor: "bg-muted/10",
    borderColor: "border-border",
    icon: <AlertTriangle className="w-4 h-4 text-muted-foreground" />,
  },
};

interface AIAnalysisProps {
  result: AIAnalysisResult | null;
  isAnalyzing: boolean;
  hybrid?: HybridAnalysis | null;
  modelState?: ModelState;
  modelInfo?: ModelInfo | null;
  isMLInitializing?: boolean;
}

const getScoreLabel = (score: number): { label: string; color: string; bgColor: string; icon: React.ReactNode } => {
  if (score < 30) {
    return {
      label: "Caractéristiques d'écriture humaine",
      color: "text-success",
      bgColor: "bg-success",
      icon: <CheckCircle className="w-5 h-5 text-success" />,
    };
  }
  if (score < 60) {
    return {
      label: "Caractéristiques mixtes",
      color: "text-warning",
      bgColor: "bg-warning",
      icon: <AlertTriangle className="w-5 h-5 text-warning" />,
    };
  }
  return {
    label: "Caractéristiques compatibles avec une génération IA",
    color: "text-destructive",
    bgColor: "bg-destructive",
    icon: <XCircle className="w-5 h-5 text-destructive" />,
  };
};

const getProgressColor = (score: number): string => {
  if (score < 30) return "bg-success";
  if (score < 60) return "bg-warning";
  return "bg-destructive";
};

export const getSeverityColor = (severity: "low" | "medium" | "high"): string => {
  switch (severity) {
    case "low": return "border-success/30 bg-success/10";
    case "medium": return "border-warning/30 bg-warning/10";
    case "high": return "border-destructive/30 bg-destructive/10";
  }
};

export const getSeverityIconColor = (severity: "low" | "medium" | "high"): string => {
  switch (severity) {
    case "low": return "text-success";
    case "medium": return "text-warning";
    case "high": return "text-destructive";
  }
};

const ScoreBar: React.FC<{ label: string; score: number; icon: React.ReactNode }> = ({ label, score, icon }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-medium">{score}%</span>
    </div>
    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
      <div
        className={`h-full transition-all duration-500 ${getProgressColor(score)}`}
        style={{ width: `${score}%` }}
      />
    </div>
  </div>
);

const AnalysisSkeleton: React.FC = () => (
  <div className="space-y-4 p-6 rounded-lg border border-border bg-card/80">
    <div className="flex items-center gap-3">
      <Skeleton className="w-5 h-5 rounded-full" />
      <Skeleton className="h-5 w-40" />
      <div className="ml-auto">
        <Skeleton className="h-8 w-16" />
      </div>
    </div>
    <Skeleton className="h-2 w-full rounded-full" />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-8" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      ))}
    </div>
  </div>
);

export const AIAnalysis: React.FC<AIAnalysisProps> = ({ result, isAnalyzing, hybrid, modelState, modelInfo, isMLInitializing }) => {
  const [showSentenceDetail, setShowSentenceDetail] = React.useState(false);
  const { t } = useTranslation();

  if (isAnalyzing) {
    return <AnalysisSkeleton />;
  }

  if (!result || result.score === 0) {
    return null;
  }

  const cls = CLASSIFICATION_CONFIG[result.classification] || CLASSIFICATION_CONFIG.human;
  const gz = result.gptZero;

  // Utiliser le score ajusté GPTZero si disponible, sinon le score brut
  const displayScore = gz?.finalAdjustedScore ?? result.score;
  const scoreDiff = gz ? gz.finalAdjustedScore - result.score : 0;
  // Défense runtime : "indeterminate"/"insufficient" n'appartiennent plus à
  // TextClassification mais restent des labels valides dans la couche données
  // (cf. corpusSchema.ts). includes(string) accepte le widening sans cast.
  const NON_SCORE_CLASSES: readonly string[] = ["indeterminate", "insufficient"];
  const showScoreBar = !NON_SCORE_CLASSES.includes(result.classification);
  const { label, color, bgColor, icon } = showScoreBar ? getScoreLabel(displayScore) : { label: "", color: "text-muted-foreground", bgColor: "bg-muted", icon: null };

  return (
    <div className="space-y-4 p-4 sm:p-6 rounded-lg border border-border bg-card/80 animate-fade-in" role="region" aria-label="Résultats de l'analyse IA" aria-live="polite">
      <ZoneLabel variant="machine">Analyse IA</ZoneLabel>
      {/* ── Executive Summary — Top 3 critical issues ── */}
      {showScoreBar && result.details && result.details.length > 0 && (() => {
        const highDetails = result.details.filter(d => d.severity === "high").sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
        const highCount = highDetails.length;
        return (
        <div className="rounded-lg border border-border bg-card p-4 mb-2">
          <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            {t('results.executiveSummary')} — {highCount} {t('results.criticalProblem', { count: highCount })}
          </h4>
          {highCount > 0 ? (
            <div className="space-y-3">
              {highDetails.slice(0, 3).map((detail, index) => (
                  <div key={index} className={`p-3 rounded-md border-l-4 ${getSeverityColor(detail.severity)}`}>
                    <div className="flex items-start gap-3">
                      <div className="p-1 rounded-full bg-destructive/20">
                        <AlertTriangle className={`w-3 h-3 ${getSeverityIconColor(detail.severity)}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h5 className="font-medium text-sm">{detail.category}</h5>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                            {detail.severity.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-1.5">{detail.issue}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {detail.confidence != null && <span><span className="font-medium text-foreground">{t('results.confidence')}:</span> {detail.confidence}%</span>}
                          {detail.impact && <span><span className="font-medium text-foreground">{t('results.impactLabel')}:</span> {detail.impact}</span>}
                        </div>
                        {detail.suggestions && detail.suggestions.length > 0 && (
                          <p className="mt-1.5 text-xs"><span className="font-medium text-muted-foreground">{t('results.recommendation')}: </span><span className="text-foreground">{detail.suggestions[0]}</span></p>
                        )}
                      </div>
                    </div>
                  </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-3 flex items-center justify-center gap-2">
              <CheckCircle className="w-4 h-4 text-success" />
              {t('results.noCriticalIssues')}
            </p>
          )}
        </div>
        );
      })()}

{/* Main score */}
      {showScoreBar && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {icon}
          <div>
            <h3 className="font-semibold">Analyse de détection IA</h3>
            <p className={`text-sm font-medium ${color}`}>{label}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <div className={`text-3xl font-bold ${color}`}>{displayScore}%</div>
            {gz && scoreDiff !== 0 && (
              <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${scoreDiff > 0 ? "text-red-500 bg-red-500/10" : "text-emerald-500 bg-emerald-500/10"}`}>
                {scoreDiff > 0 ? "+" : ""}{scoreDiff}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {gz ? "Score ajusté GPTZero" : "Score de détection"}
          </p>
        </div>
      </div>
      )}

      {/* Overall progress */}
      {showScoreBar && (
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-700 ${bgColor}`}
          style={{ width: `${displayScore}%` }}
        />
      </div>
      )}

      {/* ── GPTZero-inspired enhancements ────────────────────────── */}
      {gz && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Confidence category */}
          <div className={`rounded-md border p-2.5 ${gz.confidence.category.includes("human") ? "border-emerald-500/20 bg-emerald-500/5" : gz.confidence.category === "uncertain" ? "border-amber-500/20 bg-amber-500/5" : "border-red-500/20 bg-red-500/5"}`}>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Confiance</div>
            <div className={`text-xs font-semibold ${gz.confidence.category.includes("human") ? "text-emerald-600 dark:text-emerald-400" : gz.confidence.category === "uncertain" ? "text-amber-500" : "text-red-600 dark:text-red-400"}`}>
              {gz.confidence.label}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              Erreur &lt;{(gz.confidence.estimatedErrorRate * 100).toFixed(1)}%
            </div>
          </div>

          {/* Mixed classification */}
          <div className={`rounded-md border p-2.5 ${
            gz.mixedClassification.classification === "human" ? "border-emerald-500/20 bg-emerald-500/5" :
            gz.mixedClassification.classification === "ai" ? "border-red-500/20 bg-red-500/5" :
            "border-blue-500/20 bg-blue-500/5"
          }`}>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Classification</div>
            <div className={`text-xs font-semibold ${
              gz.mixedClassification.classification === "human" ? "text-emerald-600 dark:text-emerald-400" :
              gz.mixedClassification.classification === "ai" ? "text-red-600 dark:text-red-400" :
              "text-blue-600 dark:text-blue-400"
            }`}>
              {gz.mixedClassification.label}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {gz.mixedClassification.sentenceCount} phrases, {gz.mixedClassification.aiSentenceRatio > 0 ? `${Math.round(gz.mixedClassification.aiSentenceRatio * 100)}% IA` : "0% IA"}
            </div>
          </div>

          {/* ESL / Nativeness */}
          <div className={`rounded-md border p-2.5 ${gz.esl.isESL ? "border-amber-500/20 bg-amber-500/5" : "border-border bg-card/50"}`}>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Nativité</div>
            <div className={`text-xs font-semibold ${gz.esl.isESL ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"}`}>
              {gz.esl.isESL ? `ESL détecté (${Math.round(gz.esl.confidence * 100)}%)` : "Natif"}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              Score nativité : {gz.esl.nativenessScore}%
            </div>
          </div>

          {/* Paraphrase Shield */}
          <div className={`rounded-md border p-2.5 ${gz.paraphraseShield.bypassDetected ? "border-orange-500/20 bg-orange-500/5" : "border-border bg-card/50"}`}>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Anti-bypass</div>
            <div className={`text-xs font-semibold ${gz.paraphraseShield.bypassDetected ? "text-orange-500" : "text-emerald-600 dark:text-emerald-400"}`}>
              {gz.paraphraseShield.bypassDetected ? `Suspicion (${gz.paraphraseShield.score}%)` : "Clean"}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {gz.paraphraseShield.signals.filter(s => s.detected).length > 0
                ? `${gz.paraphraseShield.signals.filter(s => s.detected).map(s => s.name).join(", ")}`
                : "Aucun signal de contournement"}
            </div>
          </div>
        </div>
      )}

      {/* ── GPTZero: Document Weighting + HMM Sentence Detail ──── */}
      {gz && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Document Weighting — détails complets */}
          <div className={`rounded-md border p-2.5 ${gz.documentWeighting.adjustmentFactor !== 1 ? "border-violet-500/20 bg-violet-500/5" : "border-border bg-card/50"}`}>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Pondération document</div>
            <div className={`text-xs font-semibold ${gz.documentWeighting.adjustmentFactor !== 1 ? "text-violet-500" : "text-muted-foreground"}`}>
              {gz.documentWeighting.adjustmentFactor !== 1
                ? `Facteur \u00d7${gz.documentWeighting.adjustmentFactor}`
                : "Distribution normale"}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mt-1 text-[10px] text-muted-foreground">
              <span>Variance</span><span className="text-right font-mono">{gz.documentWeighting.variance}</span>
              <span>Skewness</span><span className="text-right font-mono">{gz.documentWeighting.skewness}</span>
              <span>Kurtosis</span><span className="text-right font-mono">{gz.documentWeighting.kurtosis}</span>
              <span>Phrases</span><span className="text-right font-mono">{gz.documentWeighting.sentenceCount}</span>
            </div>
            {gz.documentWeighting.adjustmentReason && gz.documentWeighting.adjustmentReason !== "Distribution normale — aucun ajustement" && (
              <div className="text-[10px] text-violet-400/80 mt-1 truncate" title={gz.documentWeighting.adjustmentReason}>
                {gz.documentWeighting.adjustmentReason}
              </div>
            )}
          </div>

          {/* HMM Sentence detail toggle */}
          <button
            type="button"
            onClick={() => setShowSentenceDetail(prev => !prev)}
            className="rounded-md border border-border bg-card/50 p-2.5 text-left hover:bg-accent/50 transition-colors"
          >
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1"><Highlighter className="w-2.5 h-2.5" /> Analyse par phrase (HMM)</span>
              {showSentenceDetail ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </div>
            <div className="text-xs font-semibold text-muted-foreground">
              {gz.hmmResults.filter(r => r.wasReclassified).length} phrases reclass\u00e9es
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {gz.hmmResults.filter(r => r.state === "A").length} IA / {gz.hmmResults.filter(r => r.state === "H").length} humaines
            </div>
          </button>
        </div>
      )}

      {/* ── HMM Sentence highlighting ──────────────────────────── */}
      {gz && showSentenceDetail && gz.sentences.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Humain</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Incertain</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> IA</span>
            <span className="ml-auto text-muted-foreground/60">Score brut \u2192 liss\u00e9 HMM</span>
          </div>
          <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
            {gz.sentences.map((sentence, i) => {
              const hmm = gz.hmmResults[i];
              if (!hmm) return null;
              const bgClass = hmm.state === "H" ? "bg-emerald-500/10 border-emerald-500/20" : hmm.smoothedScore >= 60 ? "bg-red-500/10 border-red-500/20" : "bg-amber-500/10 border-amber-500/20";
              return (
                <div key={i} className={`flex items-start gap-2 p-1.5 rounded border ${bgClass} ${hmm.wasReclassified ? "ring-1 ring-dashed ring-violet-500/30" : ""}`}>
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0 w-12 text-right pt-0.5">
                    {hmm.originalScore}\u2192{hmm.smoothedScore}
                  </span>
                  <p className="text-xs leading-relaxed line-clamp-3">{sentence}</p>
                  {hmm.wasReclassified && (
                    <span className="text-[9px] text-violet-500 shrink-0 pt-0.5" title="Reclass\u00e9e par le HMM">\u21bb</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Classification badge + humanization probability */}
      <div className={`flex flex-wrap items-center gap-3 p-3 rounded-md border ${cls.borderColor} ${cls.bgColor}`}>
        {cls.icon}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-sm font-semibold ${cls.color}`}>{cls.label}</span>
            <span className="text-xs text-muted-foreground">—</span>
            <span className="text-xs text-muted-foreground truncate">{result.classificationLabel}</span>
          </div>
          {result.humanizationDetection && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Probabilité d'humanisation : {result.humanizationDetection.humanizationProbability}%
            </p>
          )}
        </div>
        {result.humanizationDetection && result.humanizationDetection.humanizationProbability > 0 && (
          <div className="text-right shrink-0">
            <Fingerprint className="w-4 h-4 text-signal mb-0.5" />
            <div className="text-xs font-medium">{result.humanizationDetection.humanizationLikelihood}%</div>
          </div>
        )}
      </div>

      {/* Advanced humanization scores (if available) */}
      {result.humanizationDetection && (
        <div className="space-y-3 pt-1">
          <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Shield className="w-3 h-3" /> Analyse d'humanisation avancée (modules 39-50)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <ScoreBar label="Variation syntaxique" score={result.humanizationDetection.syntacticVariationScore} icon={<Layers className="w-3 h-3" />} />
            <ScoreBar label="Diversité lexicale" score={result.humanizationDetection.lexicalDiversityScore} icon={<BookOpen className="w-3 h-3" />} />
            <ScoreBar label="Rythme phrases" score={result.humanizationDetection.sentenceRhythmScore} icon={<Gauge className="w-3 h-3" />} />
            <ScoreBar label="Variance paragraphes" score={result.humanizationDetection.paragraphVarianceScore} icon={<Layers className="w-3 h-3" />} />
            <ScoreBar label="Phrases IA" score={result.humanizationDetection.aiPhraseDensity} icon={<Bot className="w-3 h-3" />} />
            <ScoreBar label="Surutilisation connecteurs" score={result.humanizationDetection.connectorOveruseScore} icon={<MessageSquare className="w-3 h-3" />} />
            <ScoreBar label="Préservation sémantique" score={result.humanizationDetection.semanticPreservationScore} icon={<Brain className="w-3 h-3" />} />
            <ScoreBar label="Variation de ton" score={result.humanizationDetection.toneVariationScore} icon={<Sparkles className="w-3 h-3" />} />
            <ScoreBar label="Marqueurs perso." score={result.humanizationDetection.personalMarkerScore} icon={<CheckCircle className="w-3 h-3" />} />
            <ScoreBar label="Nuances humaines" score={result.humanizationDetection.humanNuanceScore} icon={<CheckCircle className="w-3 h-3" />} />
            <ScoreBar label="Randomisation struct." score={result.humanizationDetection.structureRandomnessScore} icon={<Layers className="w-3 h-3" />} />
            <ScoreBar label="Probabilité humanis." score={result.humanizationDetection.humanizationLikelihood} icon={<Fingerprint className="w-3 h-3" />} />
          </div>
        </div>
      )}

      {/* ML Status */}
      {(modelState || isMLInitializing) && (
        <MLStatus state={modelState ?? "idle"} info={modelInfo ?? null} isInitializing={isMLInitializing ?? false} />
      )}

      {/* Hybrid ML Score */}
      {hybrid && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-md border border-border bg-background/40 text-center">
            <div className="text-sm text-muted-foreground mb-1">Heuristique</div>
            <div className={`text-xl font-bold ${getScoreLabel(hybrid.heuristicScore).color}`}>
              {hybrid.heuristicScore}%
            </div>
          </div>
          <div className="p-3 rounded-md border border-signal/30 bg-signal/5 text-center">
            <div className="text-sm text-muted-foreground mb-1 flex items-center justify-center gap-1">
              <Brain className="w-3 h-3" /> ML
              {hybrid.mlPrediction?.source === "onnx" && (
                <span className="text-[10px] px-1 py-0.5 rounded bg-signal/20 text-signal font-medium">ONNX</span>
              )}
            </div>
            <div className={`text-xl font-bold ${getScoreLabel(hybrid.mlScore).color}`}>
              {hybrid.mlScore}%
            </div>
          </div>
          <div className="p-3 rounded-md border border-border bg-background/40 text-center">
            <div className="text-sm text-muted-foreground mb-1">Combiné (40/60)</div>
            <div className={`text-xl font-bold ${getScoreLabel(hybrid.combinedScore).color}`}>
              {hybrid.combinedScore}%
            </div>
          </div>
        </div>
      )}

      {/* Waterfall: module contributions (wigolo-style transparency) */}
      <div className="pt-2">
        <WaterfallChart contributions={computeModuleContributions(result)} />
      </div>

      {/* Detailed scores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
        <ScoreBar label="Burstiness" score={result.burstinessScore} icon={<Gauge className="w-3 h-3" />} />
        <ScoreBar label="Transitions" score={result.transitionScore} icon={<MessageSquare className="w-3 h-3" />} />
        <ScoreBar label="Perfection" score={result.perfectionScore} icon={<Sparkles className="w-3 h-3" />} />
        <ScoreBar label="Voix générique" score={result.voiceScore} icon={<Bot className="w-3 h-3" />} />
        <ScoreBar label="Perplexité" score={result.perplexityScore} icon={<Brain className="w-3 h-3" />} />
        <ScoreBar label="Vocabulaire" score={result.vocabularyScore} icon={<BookOpen className="w-3 h-3" />} />
        <ScoreBar label="Profondeur" score={result.depthScore} icon={<Layers className="w-3 h-3" />} />
        <ScoreBar label="Structure IA" score={result.structureScore} icon={<Layers className="w-3 h-3" />} />
        <ScoreBar label="Répét. sémantique" score={result.semanticRepetitionScore} icon={<AlertTriangle className="w-3 h-3" />} />
        <ScoreBar label="Personnalisation" score={result.personalizationScore} icon={<CheckCircle className="w-3 h-3" />} />
        <ScoreBar label="Paraphrase IA" score={result.paraphraseScore} icon={<Bot className="w-3 h-3" />} />
        <ScoreBar label="Style" score={result.styleScore} icon={<Sparkles className="w-3 h-3" />} />
        <ScoreBar label="Équilibre §" score={result.paragraphBalanceScore} icon={<Layers className="w-3 h-3" />} />
        <ScoreBar label="Entropie" score={result.entropyScore} icon={<Brain className="w-3 h-3" />} />
        <ScoreBar label="Compression" score={result.compressionRatioScore} icon={<Gauge className="w-3 h-3" />} />
        <ScoreBar label="Zipf R²" score={result.zipfScore} icon={<BookOpen className="w-3 h-3" />} />
        <ScoreBar label="Voix passive" score={result.passiveVoiceScore} icon={<MessageSquare className="w-3 h-3" />} />
      </div>

      {/* Métriques d'observation (poids 0 — aucun impact sur le score composite) */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <Activity className="w-3 h-3" /> Métriques d'observation
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ScoreBar label="Stabilité de style" score={result.styleStabilityScore} icon={<BarChart3 className="w-3 h-3" />} />
          {result.identityConfidenceScore >= 0 ? (
            <ScoreBar label="Confiance identitaire" score={result.identityConfidenceScore} icon={<Fingerprint className="w-3 h-3" />} />
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Fingerprint className="w-3 h-3" /> Confiance identitaire
                </span>
                <span className="text-xs text-muted-foreground/60">—</span>
              </div>
              <p className="text-[10px] text-muted-foreground/50">Enregistrez une empreinte pour activer</p>
            </div>
          )}
          {result.styleDriftScore >= 0 ? (
            <ScoreBar label="Dérive de style" score={result.styleDriftScore} icon={<TrendingUp className="w-3 h-3" />} />
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <TrendingUp className="w-3 h-3" /> Dérive de style
                </span>
                <span className="text-xs text-muted-foreground/60">—</span>
              </div>
              <p className="text-[10px] text-muted-foreground/50">Plusieurs empreintes requises</p>
            </div>
          )}
        </div>
      </div>

      {/* Humanization & SUCKS overview — MetricCards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <MetricCard score={result.humanizationScore} label="Score d'humanisation" variant="ambre" icon={CheckCircle} />
        <MetricCard score={result.sucksScore} label="Score SUCKS" variant="neutral" icon={Sparkles} />
        <MetricCard score={result.patternCount > 0 ? Math.min(100, result.patternCount * 5) : 0} label="Motifs IA détectés" variant="signal" icon={Layers} />
      </div>

      {/* Pre-flight checklist */}
      {result.checklist.length > 0 && (
        <div className="space-y-2 pt-2">
          <h4 className="text-sm font-medium text-muted-foreground">Checklist pré-envoi</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {result.checklist.map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                {item.passed ? (
                  <Check className="w-4 h-4 text-success flex-shrink-0" aria-label="Réussi" />
                ) : (
                  <X className="w-4 h-4 text-destructive flex-shrink-0" aria-label="Échoué" />
                )}
                <span className={item.passed ? "text-muted-foreground" : "text-foreground"}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Issues found — EvidenceCards */}
      {result.details.length > 0 && (
        <div className="space-y-2 pt-2">
          <h4 className="text-sm font-medium text-muted-foreground">Problèmes détectés</h4>
          <div className="space-y-2">
            {result.details.map((detail, index) => (
              <EvidenceCard
                key={index}
                title={detail.category}
                impact={detail.severity}
                description={detail.issue}
                suggestions={detail.suggestions}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};