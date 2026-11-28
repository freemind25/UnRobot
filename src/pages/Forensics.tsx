import React, { Suspense, lazy, useCallback, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { usePlagiarism } from "@/hooks/usePlagiarism";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { Button } from "@/components/ui/button";
import { Wrench, ShieldCheck, FileText, Copy, Clock, Radar, Flame, GitCompareArrows, FlaskConical, TrendingUp } from "lucide-react";
import {
  buildSentenceTimeline,
  buildEvidenceGraph,
  runDetectionSimulation,
  buildHumanizationHeatmap,
} from "@/lib/forensicsEngines";

const FixesPanel = lazy(() =>
  import("@/components/TextCleaner/FixesPanel").then((m) => ({ default: m.FixesPanel }))
);
const PlagiarismPanel = lazy(() =>
  import("@/components/TextCleaner/PlagiarismPanel").then((m) => ({ default: m.PlagiarismPanel }))
);
const SentenceTimeline = lazy(() =>
  import("@/components/TextCleaner/SentenceTimeline").then((m) => ({ default: m.SentenceTimeline }))
);
const EvidenceGraphComp = lazy(() =>
  import("@/components/TextCleaner/EvidenceGraph").then((m) => ({ default: m.EvidenceGraph }))
);
const DetectionSimulation = lazy(() =>
  import("@/components/TextCleaner/DetectionSimulation").then((m) => ({ default: m.DetectionSimulation }))
);
const HumanizationHeatmap = lazy(() =>
  import("@/components/TextCleaner/HumanizationHeatmap").then((m) => ({ default: m.HumanizationHeatmap }))
);
const SentenceInspector = lazy(() =>
  import("@/components/TextCleaner/SentenceInspector").then((m) => ({ default: m.SentenceInspector }))
);
const StyleDistancePanel = lazy(() =>
  import("@/components/TextCleaner/StyleDistancePanel").then((m) => ({ default: m.StyleDistancePanel }))
);
const ConsistencyLabPanel = lazy(() =>
  import("@/components/TextCleaner/ConsistencyLabPanel").then((m) => ({ default: m.ConsistencyLabPanel }))
);
const SignatureDriftPanel = lazy(() =>
  import("@/components/TextCleaner/SignatureDriftPanel").then((m) => ({ default: m.SignatureDriftPanel }))
);

const PanelFallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

type TabId = "fixes" | "plagiarism" | "timeline" | "simulation" | "heatmap" | "distance" | "consistency" | "drift";

const Forensics: React.FC = () => {
  const a = useAnalysis();
  const plag = usePlagiarism();
  const [activeTab, setActiveTab] = useState<TabId>("fixes");
  const [isCopied, setIsCopied] = useState(false);
  const [inspectorId, setInspectorId] = useState<number | null>(null);

  const v2 = useMemo(() => {
    if (!a.analysis) return null;
    const timeline = buildSentenceTimeline(a.text, a.analysis);
    const graph = buildEvidenceGraph(a.analysis);
    const simulation = runDetectionSimulation(a.analysis);
    const heatmap = buildHumanizationHeatmap(timeline);
    return { timeline, graph, simulation, heatmap };
  }, [a.analysis, a.text]);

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

  const tabs: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "fixes", label: "Corrections", icon: <Wrench className="w-3.5 h-3.5 inline mr-1.5" />, badge: a.analysis?.details.length },
    { id: "plagiarism", label: "Plagiat", icon: <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "timeline", label: "Timeline", icon: <Clock className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "simulation", label: "Simulation", icon: <Radar className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "heatmap", label: "Heatmap", icon: <Flame className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "distance", label: "Distance de style", icon: <GitCompareArrows className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "consistency", label: "Cohérence", icon: <FlaskConical className="w-3.5 h-3.5 inline mr-1.5" /> },
    { id: "drift", label: "Dérive", icon: <TrendingUp className="w-3.5 h-3.5 inline mr-1.5" /> },
  ];

  const tabColors: Record<TabId, { active: string; inactive: string }> = {
    fixes: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    plagiarism: { active: "bg-ambre/10 text-ambre", inactive: "text-muted-foreground hover:text-foreground" },
    timeline: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    simulation: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    heatmap: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    distance: { active: "bg-ambre/10 text-ambre", inactive: "text-muted-foreground hover:text-foreground" },
    consistency: { active: "bg-signal/10 text-signal", inactive: "text-muted-foreground hover:text-foreground" },
    drift: { active: "bg-ambre/10 text-ambre", inactive: "text-muted-foreground hover:text-foreground" },
  };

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
          <ZoneLabel variant="machine">Texte analysé</ZoneLabel>
          <TextEditor
            value={a.text}
            onChange={a.setText}
            placeholder="Collez un texte, puis lancez l'analyse forensique..."
          />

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

          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            {tabs.map((tab) => {
              const colors = tabColors[tab.id];
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine ${
                    activeTab === tab.id ? colors.active : colors.inactive
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="ml-1.5 opacity-60">{tab.badge}</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === "fixes" && (
            <Suspense fallback={<PanelFallback />}>
              <FixesPanel result={a.analysis} />
            </Suspense>
          )}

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

          {activeTab === "timeline" && (
            <Suspense fallback={<PanelFallback />}>
              {v2 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <SentenceTimeline entries={v2.timeline} onSentenceClick={(id) => setInspectorId(id)} />
                    {inspectorId != null && (
                      <SentenceInspector
                        entry={v2.timeline.find(e => e.sentenceId === inspectorId) ?? null}
                        allDetails={a.analysis?.details ?? []}
                      />
                    )}
                  </div>
                  <EvidenceGraphComp graph={v2.graph} />
                </div>
              ) : (
                <div className="p-6 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
                  Lancez l'analyse pour afficher la timeline et le graphe de preuves.
                </div>
              )}
            </Suspense>
          )}

          {activeTab === "simulation" && (
            <Suspense fallback={<PanelFallback />}>
              {v2 ? (
                <DetectionSimulation simulation={v2.simulation} />
              ) : (
                <div className="p-6 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
                  Lancez l'analyse pour afficher la simulation de détection.
                </div>
              )}
            </Suspense>
          )}

          {activeTab === "heatmap" && (
            <Suspense fallback={<PanelFallback />}>
              {v2 ? (
                <HumanizationHeatmap heatmap={v2.heatmap} />
              ) : (
                <div className="p-6 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
                  Lancez l'analyse pour afficher la carte de chaleur.
                </div>
              )}
            </Suspense>
          )}

          {activeTab === "distance" && (
            <Suspense fallback={<PanelFallback />}>
              <div className="p-4 sm:p-6 space-y-4">
                <StyleDistancePanel initialText1={a.text} />
              </div>
            </Suspense>
          )}

          {activeTab === "consistency" && (
            <Suspense fallback={<PanelFallback />}>
              <div className="p-4 sm:p-6 space-y-4">
                <ConsistencyLabPanel text={a.text} />
              </div>
            </Suspense>
          )}

          {activeTab === "drift" && (
            <Suspense fallback={<PanelFallback />}>
              <div className="p-4 sm:p-6 space-y-4">
                <SignatureDriftPanel
                  currentFingerprint={a.analysis?.styleFingerprint ?? null}
                />
              </div>
            </Suspense>
          )}
        </div>
      </div>
    </>
  );
};

export default Forensics;