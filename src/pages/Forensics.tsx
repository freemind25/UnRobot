import React, { Suspense, lazy, useCallback, useState } from "react";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { usePlagiarism } from "@/hooks/usePlagiarism";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { Button } from "@/components/ui/button";
import { Wrench, ShieldCheck, FileText, Copy } from "lucide-react";

const FixesPanel = lazy(() =>
  import("@/components/TextCleaner/FixesPanel").then((m) => ({ default: m.FixesPanel }))
);
const PlagiarismPanel = lazy(() =>
  import("@/components/TextCleaner/PlagiarismPanel").then((m) => ({ default: m.PlagiarismPanel }))
);

const PanelFallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

const Forensics: React.FC = () => {
  const a = useAnalysis();
  const plag = usePlagiarism();
  const [activeTab, setActiveTab] = useState<"fixes" | "plagiarism">("fixes");
  const [isCopied, setIsCopied] = useState(false);

  const handleAnalyze = useCallback(() => {
    if (!a.text.trim()) return;
    a.runAnalysis();
  }, [a]);

  const handlePlagiarism = useCallback(() => {
    if (!a.text.trim()) return;
    plag.checkPlagiarism(a.text);
  }, [a.text, plag]);

  const handleCopy = useCallback(async () => {
    if (!a.text.trim()) return;
    try {
      await navigator.clipboard.writeText(a.text);
      setIsCopied(true);
      toast.success("Copié");
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier");
    }
  }, [a.text]);

  return (
    <>
      <Helmet>
        <title>Forensics — UnRobot</title>
        <meta
          name="description"
          content="Examen forensique : corrections, plagiat et preuves détaillées."
        />
      </Helmet>
      <div className="min-h-screen">
        <Header
          title="Forensics"
          subtitle="Corrections suggérées, détection de plagiat et preuves détaillées."
        />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Text (read-write) */}
          <ZoneLabel variant="machine">Texte analysé</ZoneLabel>
          <TextEditor
            value={a.text}
            onChange={a.setText}
            placeholder="Collez un texte, puis lancez l'analyse forensique..."
          />

          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={handleAnalyze}
              disabled={!a.text.trim() || a.isAnalyzing}
              className="border-signal/40 text-signal hover:bg-signal/10 hover:text-signal"
            >
              <Wrench className="w-4 h-4" />
              {a.isAnalyzing ? "Analyse..." : "Lancer l'analyse"}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={handlePlagiarism}
              disabled={!a.text.trim() || plag.isChecking}
              className="border-yellow-500/40 text-yellow-600 hover:bg-yellow-500/10 hover:text-yellow-600"
            >
              <ShieldCheck className="w-4 h-4" />
              {plag.isChecking ? "Vérification..." : "Plagiat"}
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={handleCopy}
              disabled={!a.text.trim()}
              className={isCopied ? "text-success" : ""}
            >
              <FileText className="w-4 h-4" />
              {isCopied ? "Copié !" : "Copier"}
            </Button>
          </div>

          {/* Tab switcher */}
          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            <button
              onClick={() => setActiveTab("fixes")}
              className={`px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine ${
                activeTab === "fixes"
                  ? "bg-signal/10 text-signal"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wrench className="w-3.5 h-3.5 inline mr-1.5" />
              Corrections
              {a.analysis && (
                <span className="ml-1.5 opacity-60">
                  {a.analysis.details.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("plagiarism")}
              className={`px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine ${
                activeTab === "plagiarism"
                  ? "bg-ambre/10 text-ambre"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5" />
              Plagiat
            </button>
          </div>

          {/* Fixes tab */}
          {activeTab === "fixes" && (
            <Suspense fallback={<PanelFallback />}>
              <FixesPanel result={a.analysis} />
            </Suspense>
          )}

          {/* Plagiarism tab */}
          {activeTab === "plagiarism" && (
            <Suspense fallback={<PanelFallback />}>
              <PlagiarismPanel
                result={plag.lastResult}
                isChecking={plag.isChecking}
                references={plag.references}
                corpusSize={plag.corpusSize}
                onAddRef={plag.addRef}
                onRemoveRef={plag.removeRef}
                onClearAllRefs={plag.clearAllRefs}
                onImportFile={plag.importFile}
                onCheck={plag.checkPlagiarism}
                inputText={a.text}
              />
            </Suspense>
          )}
        </div>
      </div>
    </>
  );
};

export default Forensics;