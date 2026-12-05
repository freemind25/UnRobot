import React, { Suspense, lazy, useCallback, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/useAnalysis";
import { buildTransformationReplay } from "@/lib/transformationReplayEngine";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { ModeSelector } from "@/components/TextCleaner/ModeSelector";
import { IntensitySlider } from "@/components/TextCleaner/IntensitySlider";
import { WriterProfilePanel } from "@/components/TextCleaner/WriterProfilePanel";
import { MetricCard } from "@/components/ui/cards";
import { Button } from "@/components/ui/button";
import type { HumanizeModeV2, HumanizationLevel } from "@/lib/humanizationV2";
import { CheckCircle, Sparkles, AlertTriangle, UserRound, Download, Undo2, ChevronDown, Shuffle } from "lucide-react";

const HumanizeLog = lazy(() =>
  import("@/components/TextCleaner/HumanizeLog").then((m) => ({ default: m.HumanizeLog }))
);

const BeforeAfterDiffView = lazy(() =>
  import("@/components/TextCleaner/BeforeAfterDiffView").then((m) => ({ default: m.BeforeAfterDiffView }))
);
const TransformationReplayView = lazy(() =>
  import("@/components/TextCleaner/TransformationReplay").then((m) => ({ default: m.TransformationReplayView }))
);

const HumanizationModeSelector = lazy(() =>
  import("@/components/TextCleaner/HumanizationModeSelector").then((m) => ({ default: m.HumanizationModeSelector }))
);
const ProgressiveHumanizationSlider = lazy(() =>
  import("@/components/TextCleaner/ProgressiveHumanizationSlider").then((m) => ({ default: m.ProgressiveHumanizationSlider }))
);
const WritingCoachPanel = lazy(() =>
  import("@/components/TextCleaner/WritingCoachPanel").then((m) => ({ default: m.WritingCoachPanel }))
);
const FingerprintManager = lazy(() =>
  import("@/components/TextCleaner/FingerprintManager").then((m) => ({ default: m.FingerprintManager }))
);
const EvolutionPanel = lazy(() =>
  import("@/components/TextCleaner/EvolutionPanel").then((m) => ({ default: m.EvolutionPanel }))
);

const PanelFallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

const V2_TO_OLD_MODE: Record<HumanizeModeV2, import("@/lib/humanizer").HumanizeMode> = {
  natural: "naturel", academic: "academique", business: "professionnel",
  journalistic: "naturel", creative: "naturel", seo: "professionnel", technical: "expert",
};
const V2_TO_OLD_INTENSITY: Record<HumanizationLevel, import("@/lib/humanizer").HumanizeIntensity> = {
  0: "light", 25: "light", 50: "moderate", 75: "aggressive", 100: "aggressive",
};

const Intelligence: React.FC = () => {
  const a = useAnalysis();
  const [v2Mode, setV2Mode] = useState<HumanizeModeV2>("natural");
  const [v2Level, setV2Level] = useState<HumanizationLevel>(50);
  const [showClassic, setShowClassic] = useState(false);
  const originalTextRef = useRef<string>("");

  const handleHumanize = useCallback(() => {
    originalTextRef.current = a.text;
    const mode = V2_TO_OLD_MODE[v2Mode];
    const intensity = V2_TO_OLD_INTENSITY[v2Level];
    a.setMode(mode);
    a.setIntensity(intensity);
    // Les setters sont asynchrones : sans ces overrides, l'humanisation
    // partait avec le réglage précédent (AUD-FUNC-005).
    a.performHumanize({ mode, intensity });
  }, [a, v2Mode, v2Level]);

  const handleCopy = useCallback(async () => {
    if (!a.text.trim()) return;
    try {
      await navigator.clipboard.writeText(a.text);
      toast.success("Copié");
    } catch {
      toast.error("Impossible de copier");
    }
  }, [a.text]);

  const handleDownload = useCallback(() => {
    if (!a.text.trim()) return;
    const blob = new Blob([a.text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "texte-humanise.txt";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Texte téléchargé");
  }, [a.text]);

  return (
    <>
      <Helmet>
        <title>Intelligence — UnRobot</title>
        <meta
          name="description"
          content="Humanisez vos textes avec contrôle total sur le ton et l'intensité."
        />
      </Helmet>
      <div className="min-h-screen">
        <Header
          title="Intelligence"
          subtitle="Humanisez votre texte avec contrôle total sur le ton et l'intensité."
        />

        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Source text */}
          <ZoneLabel variant="machine">Texte source</ZoneLabel>
          <TextEditor value={a.text} onChange={a.setText} />

          {/* V2 Mode + Progressive Slider */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Suspense fallback={<PanelFallback />}>
              <div className="p-4 rounded-lg border border-border bg-card/50">
                <HumanizationModeSelector selectedMode={v2Mode} onModeChange={setV2Mode} />
              </div>
            </Suspense>
            <Suspense fallback={<PanelFallback />}>
              <div className="p-4 rounded-lg border border-border bg-card/50">
                <ProgressiveHumanizationSlider level={v2Level} onLevelChange={setV2Level} />
              </div>
            </Suspense>
          </div>

          {/* Classic modes (collapsible) */}
          <div className="rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setShowClassic((v) => !v)}
              className="w-full flex items-center justify-between p-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Modes classiques</span>
              <ChevronDown className={"w-4 h-4 transition-transform" + (showClassic ? " rotate-180" : "")} />
            </button>
            {showClassic && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 px-3 pb-3">
                <ModeSelector
                  mode={a.mode}
                  onModeChange={a.setMode}
                  untilNatural={a.untilNatural}
                  onUntilNaturalChange={a.setUntilNatural}
                />
                <IntensitySlider value={a.intensity} onChange={a.setIntensity} />
              </div>
            )}
          </div>

          {/* Writer profile */}
          <WriterProfilePanel profile={a.profile} onProfileChange={a.setProfile} />

          {/* Actions */}
          <ZoneLabel variant="human">Actions</ZoneLabel>
          <div
            className="flex flex-wrap items-center gap-3"
            role="toolbar"
            aria-label="Actions d'humanisation"
          >
            <Button
              variant="default"
              size="lg"
              onClick={handleHumanize}
              disabled={!a.text.trim() || a.isProcessing || a.isHumanizing}
              className={
                a.isHumanized
                  ? "ring-2 ring-ambre/60 ring-offset-2 ring-offset-background"
                  : ""
              }
            >
              {a.isHumanizing ? (
                <>
                  <div className="absolute inset-0 animate-shimmer" />
                  <Sparkles className="w-5 h-5 animate-pulse" />
                  <span className="hidden sm:inline">Humanisation...</span>
                </>
              ) : (
                <>
                  <UserRound className="w-5 h-5" />
                  <span className="hidden sm:inline">Humaniser</span>
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={handleCopy}
              disabled={!a.text.trim()}
            >
              Copier
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={handleDownload}
              disabled={!a.text.trim()}
            >
              <Download className="w-4 h-4" />
              Télécharger
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={a.varyHumanize}
              disabled={!a.text.trim() || a.isHumanizing}
              title="Autre variante de la même humanisation"
            >
              <Shuffle className="w-4 h-4" />
              Varier
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={a.undo}
              disabled={!a.canUndo || a.isHumanizing}
            >
              <Undo2 className="w-4 h-4" />
              Annuler
            </Button>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            « Humaniser » est reproductible : même texte et même réglage donnent le même
            résultat. « Varier » produit une autre version, sans repartir de zéro.
          </p>

          {/* Before/After summary */}
          {a.humanizeStats && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in">
              <MetricCard
                score={a.humanizeStats.scoreBefore}
                label="Score IA avant"
                variant="signal"
                icon={AlertTriangle}
              />
              <MetricCard
                score={a.humanizeStats.scoreAfter}
                label="Score IA après"
                variant="ambre"
                icon={CheckCircle}
                trend={-(a.humanizeStats.scoreBefore - a.humanizeStats.scoreAfter)}
              />
              <MetricCard
                score={a.humanizeStats.modificationsCount}
                label="Modifications"
                variant="neutral"
                icon={Sparkles}
              />
            </div>
          )}

          {/* Before/After diff */}
          {a.isHumanized && a.humanizeStats && originalTextRef.current && (
            <>
              <ZoneLabel variant="human">Comparaison avant/après</ZoneLabel>
              <Suspense fallback={<PanelFallback />}>
                <BeforeAfterDiffView
                  original={originalTextRef.current}
                  humanized={a.text}
                />
              </Suspense>
            </>
          )}

          {/* Humanization log */}
          {a.humanizeStats && (
            <Suspense fallback={<PanelFallback />}>
              <HumanizeLog
                changeLog={a.humanizeStats.changeLog}
                summary={{
                  passes: a.humanizeStats.passes,
                  scoreBefore: a.humanizeStats.scoreBefore,
                  scoreAfter: a.humanizeStats.scoreAfter,
                  mode: a.humanizeStats.mode,
                  intensity: a.humanizeStats.intensity,
                  humanScoreTriColor: a.humanizeStats.humanScoreTriColor,
                  semanticFidelity: a.humanizeStats.semanticFidelity,
                  zipPyEntropy: a.humanizeStats.zipPyEntropy,
                  wordDelta: a.humanizeStats.wordDelta,
                  fiveGramBreakage: a.humanizeStats.fiveGramBreakage,
                }}
              />
            </Suspense>
          )}

          {/* Transformation Replay */}
          {a.humanizeStats && a.humanizeStats.changeLog.length > 0 && (
            <Suspense fallback={<PanelFallback />}>
              <TransformationReplayView
                replay={(() => {
                  const hs = a.humanizeStats!;
                  return buildTransformationReplay(
                    originalTextRef.current,
                    hs.humanizedText,
                    hs.changeLog,
                    hs.scoreBefore,
                    hs.scoreAfter,
                  );
                })()}
              />
            </Suspense>
          )}

          {/* Writing Coach */}
          <ZoneLabel variant="human">Coach d'écriture</ZoneLabel>
          <Suspense fallback={<PanelFallback />}>
            <WritingCoachPanel
              text={a.text}
              referenceFingerprint={a.analysis?.styleFingerprint ?? null}
            />
          </Suspense>

          {/* Fingerprint Manager */}
          <ZoneLabel variant="machine">Empreintes</ZoneLabel>
          <Suspense fallback={<PanelFallback />}>
            <FingerprintManager
              currentFingerprint={a.analysis?.styleFingerprint ?? null}
            />
          </Suspense>

          {/* Evolution Engine */}
          <ZoneLabel variant="machine">Évolution</ZoneLabel>
          <Suspense fallback={<PanelFallback />}>
            <EvolutionPanel />
          </Suspense>
        </div>
      </div>
    </>
  );
};

export default Intelligence;