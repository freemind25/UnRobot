import React, { useState, useEffect, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { Header } from "@/components/TextCleaner/Header";
import { Button } from "@/components/ui/button";
import {
  FlaskConical,
  Clock,
  Trash2,
  ScanSearch,
  Brain,
  Fingerprint,
  RotateCcw,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/AnalysisContext";
import { cn } from "@/lib/utils";

interface HistoryEntry {
  id: string;
  timestamp: number;
  page: string;
  textPreview: string;
  wordCount: number;
  score?: number;
}

const PAGE_ICONS: Record<string, React.ElementType> = {
  analyse: ScanSearch,
  intelligence: Brain,
  forensics: Fingerprint,
};

const STORAGE_KEY = "unrobot-history";
const MAX_ENTRIES = 50;

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const Labs: React.FC = () => {
  const a = useAnalysis();
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [activeTab, setActiveTab] = useState<"history" | "experiments">("history");

  useEffect(() => {
    if (!a.analysis || a.analysis.score === 0) return;
    const entry: HistoryEntry = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      page: "analyse",
      textPreview: a.text.slice(0, 120),
      wordCount: a.wordCount,
      score: a.analysis.score,
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_ENTRIES);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* quota */ }
      return next;
    });
  }, [a.analysis?.score]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(STORAGE_KEY);
    toast.success("Historique effacé");
  }, []);

  const restoreText = useCallback((entry: HistoryEntry) => {
    if (!entry.textPreview) return;
    a.setText(entry.textPreview);
    a.setAnalysis(null);
    toast.success("Texte restauré");
  }, [a]);

  const copyEntry = useCallback(async (entry: HistoryEntry) => {
    try {
      await navigator.clipboard.writeText(entry.textPreview);
      toast.success("Copié");
    } catch {
      toast.error("Impossible de copier");
    }
  }, []);

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <>
      <Helmet>
        <title>Labs — UnRobot</title>
        <meta name="description" content="Historique des analyses et expérimentations." />
      </Helmet>
      <div className="min-h-screen">
        <Header title="Labs" subtitle="Historique des analyses et expérimentations." />
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-5">
          {/* Tab switcher */}
          <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
            <button
              onClick={() => setActiveTab("history")}
              className={cn(
                "px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine",
                activeTab === "history" ? "bg-signal/10 text-signal" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Clock className="w-3.5 h-3.5 inline mr-1.5" />
              Historique
              {history.length > 0 && <span className="ml-1.5 opacity-60">{history.length}</span>}
            </button>
            <button
              onClick={() => setActiveTab("experiments")}
              className={cn(
                "px-4 py-2 rounded-md text-xs font-medium transition-colors font-machine",
                activeTab === "experiments" ? "bg-ambre/10 text-ambre" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <FlaskConical className="w-3.5 h-3.5 inline mr-1.5" />
              Expériences
            </button>
          </div>

          {activeTab === "history" && (
            <div className="space-y-3">
              {history.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-border/60 text-center">
                  <Clock className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Aucune analyse enregistrée.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">
                    Lancez une analyse IA depuis la page Analyse pour commencer.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground font-machine">
                      {history.length} entrée{history.length > 1 ? "s" : ""}
                    </span>
                    <Button variant="ghost" size="sm" onClick={clearHistory} className="text-destructive hover:bg-destructive/10">
                      <Trash2 className="w-3.5 h-3.5" /> Effacer tout
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {history.map((entry) => {
                      const PageIcon = PAGE_ICONS[entry.page] ?? ScanSearch;
                      const scoreColor = (entry.score ?? 0) < 30 ? "text-success" : (entry.score ?? 0) < 60 ? "text-warning" : "text-destructive";
                      return (
                        <div key={entry.id} className="p-3 sm:p-4 rounded-lg border border-border bg-card/80 hover:bg-card transition-colors group">
                          <div className="flex items-center gap-3 mb-1.5">
                            <PageIcon className="w-4 h-4 text-signal/60 shrink-0" />
                            <span className="text-[11px] font-machine text-muted-foreground">{formatDate(entry.timestamp)}</span>
                            <span className="text-[11px] text-muted-foreground/50">{entry.wordCount} mots</span>
                            {entry.score !== undefined && (
                              <span className={cn("text-[11px] font-bold font-machine ml-auto", scoreColor)}>IA {entry.score}%</span>
                            )}
                          </div>
                          <p className="text-xs text-foreground/80 line-clamp-2 mb-2 leading-relaxed">
                            {entry.textPreview || "(texte non disponible)"}
                          </p>
                          <div className="flex items-center gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="sm" onClick={() => restoreText(entry)} className="h-7 text-xs">
                              <RotateCcw className="w-3 h-3" /> Restaurer
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => copyEntry(entry)} className="h-7 text-xs">
                              <Copy className="w-3 h-3" /> Copier
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "experiments" && (
            <div className="p-8 rounded-xl border border-dashed border-border/60 text-center">
              <FlaskConical className="w-8 h-8 text-ambre/40 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Bientôt disponible.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Tests A/B, comparaisons de modèles et bancs d'essai.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Labs;