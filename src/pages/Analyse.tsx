import React, { Suspense, lazy, useCallback, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { ActionBar } from "@/components/TextCleaner/ActionBar";
import { ResearchModeToggle } from "@/components/TextCleaner/ResearchModeToggle";
import { FileDropZone } from "@/components/TextCleaner/FileDropZone";
import { FileText, Brain, ScanSearch, Copy, Download, Trash2, Check, FileDown } from "lucide-react";
import { MetricCard } from "@/components/ui/cards";
import { Button } from "@/components/ui/button";
import { EXAMPLE_TEXTS } from "@/data/exampleTexts";
import { toast } from "sonner";
import type { CustomModel } from "@/lib/transfer";
import { isResearchModeActive, setResearchMode } from "@/lib/researchMode";
import { downloadReportPDFNative } from "@/lib/reportPdf";
import { computeModuleContributions } from "@/lib/textAnalysis";

const AIAnalysis = lazy(() =>
  import("@/components/TextCleaner/AIAnalysis").then((m) => ({ default: m.AIAnalysis }))
);
const RuleInspector = lazy(() =>
  import("@/components/TextCleaner/RuleInspector").then((m) => ({ default: m.RuleInspector }))
);
const TransferLearningPanel = lazy(() =>
  import("@/components/TextCleaner/TransferLearningPanel").then((m) => ({ default: m.TransferLearningPanel }))
);
const CleaningStats = lazy(() =>
  import("@/components/TextCleaner/CleaningStats").then((m) => ({ default: m.CleaningStats }))
);

const PanelFallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

const Analyse: React.FC = () => {
  const a = useAnalysis();
  const [showTransferLearning, setShowTransferLearning] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [researchMode, setResearchModeState] = useState(isResearchModeActive());

  const hasText = a.text.trim().length > 0;

  const handleFileLoad = useCallback(
    (content: string, fileName: string) => {
      a.setText(content);
      a.setAnalysis(null);
      toast.success(`Fichier « ${fileName} » importé`);
    },
    [a],
  );

  const handleCopy = useCallback(async () => {
    if (!hasText) return;
    try {
      await navigator.clipboard.writeText(a.text);
      setIsCopied(true);
      toast.success("Texte copié");
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier");
    }
  }, [a.text, hasText]);

  const handleResearchToggle = useCallback((active: boolean) => {
    setResearchMode(active);
    setResearchModeState(active);
    a.setAnalysis(null);
  }, [a]);

  const handleDownload = useCallback(() => {
    if (!hasText) return;
    const blob = new Blob([a.text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "texte-unrobot.txt";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Fichier téléchargé");
  }, [a.text, hasText]);

  const handleDownloadPDF = useCallback(() => {
    if (!a.analysis) {
      toast.error("Lancez d'abord une analyse pour générer le rapport PDF");
      return;
    }
    downloadReportPDFNative({
      generatedAt: new Date().toISOString(),
      text: a.text,
      analysis: a.analysis,
      humanize: null,
      moduleContributions: computeModuleContributions(a.analysis),
    }).catch(() => toast.error("Erreur lors de la génération du PDF"));
  }, [a.text, a.analysis]);

  return (
    <>
      <Helmet>
        <title>Analyse — UnRobot</title>
        <meta name="description" content="Analyse IA complète avec scores détaillés et preuves." />
      </Helmet>
      <div className="min-h-screen">
        <Header title="Analyse" subtitle="Collez votre texte, lancez l'analyse et explorez les résultats." />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Text summary bar */}
          {hasText && (
            <div className="flex items-center gap-4 text-xs font-machine text-muted-foreground">
              <ZoneLabel variant="machine">Texte chargé</ZoneLabel>
              <span>{a.wordCount} mots</span>
              <span>{a.text.length.toLocaleString("fr-FR")} car.</span>
              {a.analysis && (
                <span
                  className={
                    a.analysis.score < 30
                      ? "text-success"
                      : a.analysis.score < 60
                        ? "text-warning"
                        : "text-destructive"
                  }
                >
                  IA : {a.analysis.score}%
                </span>
              )}
            </div>
          )}

          {/* Editor */}
          <TextEditor value={a.text} onChange={(t) => { a.setText(t); a.setAnalysis(null); }} />
          <FileDropZone onFileLoad={handleFileLoad} onError={(m) => toast.error(m)} />

          {/* Example texts */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Exemples :</span>
            {EXAMPLE_TEXTS.map((ex) => (
              <Button
                key={ex.id}
                variant="outline"
                size="sm"
                onClick={() => { a.setText(ex.content); a.setAnalysis(null); }}
              >
                <FileText className="w-3.5 h-3.5" />
                {ex.title}
              </Button>
            ))}
          </div>

          {/* Main actions */}
          <ActionBar
            onClean={a.performClean}
            onHumanize={a.performHumanize}
            onDownload={handleDownload}
            onClear={a.clearAll}
            onCopy={handleCopy}
            onAnalyze={a.runAnalysis}
            onUndo={a.undo}
            canUndo={a.canUndo}
            hasText={hasText}
            isCleaned={a.isCleaned}
            isHumanized={a.isHumanized}
            isCopied={isCopied}
            isProcessing={a.isProcessing}
            isHumanizing={a.isHumanizing}
            isAnalyzing={a.isAnalyzing}
          />

          {/* Secondary tools */}
          <div className="flex flex-wrap items-center gap-4">
            <ResearchModeToggle active={researchMode} onToggle={handleResearchToggle} />
            {a.analysis && (
              <Button
                variant="outline" size="sm"
                onClick={handleDownloadPDF}
                className="border-signal/50 text-signal hover:bg-signal/10"
              >
                <FileDown className="w-3.5 h-3.5" /> Rapport PDF
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline" size="sm"
              onClick={() => setShowTransferLearning((p) => !p)}
              className={showTransferLearning ? "border-signal/50 text-signal" : ""}
            >
              <Brain className="w-3.5 h-3.5" /> Transfer Learning
            </Button>
          </div>

          {/* Cleaning stats */}
          {a.stats && (
            <Suspense fallback={<PanelFallback />}>
              <CleaningStats stats={a.stats} isVisible={a.isCleaned} />
            </Suspense>
          )}

          {/* Analysis results */}
          <Suspense fallback={<PanelFallback />}>
            <AIAnalysis
              result={a.analysis}
              isAnalyzing={a.isAnalyzing}
              hybrid={a.hybrid}
              modelState={a.modelState}
              modelInfo={a.modelInfo}
              isMLInitializing={a.isMLInitializing}
            />
          </Suspense>

          {/* Rule Inspector */}
          {a.analysis && a.analysis.details.length > 0 && (
            <Suspense fallback={<PanelFallback />}>
              <RuleInspector details={a.analysis.details} />
            </Suspense>
          )}

          {/* Transfer learning panel */}
          {showTransferLearning && (
            <Suspense fallback={<PanelFallback />}>
              <TransferLearningPanel
                activeModel={null}
                onModelLoaded={(_m: CustomModel | null) => {}}
              />
            </Suspense>
          )}
        </div>
      </div>
    </>
  );
};

export default Analyse;