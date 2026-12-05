import React, { Suspense, lazy, useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { useAnalysis } from "@/contexts/useAnalysis";
import { Header, ZoneLabel } from "@/components/TextCleaner/Header";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { FileDropZone } from "@/components/TextCleaner/FileDropZone";
import { MetricCard } from "@/components/ui/cards";
import { Button } from "@/components/ui/button";
import { EXAMPLE_TEXTS } from "@/data/exampleTexts";
import {
  ScanSearch, Brain, Fingerprint, FileText, Sparkles,
  ArrowRight, Zap, CheckCircle, AlertTriangle, Undo2, Shuffle,
} from "lucide-react";

const AIAnalysis = lazy(() =>
  import("@/components/TextCleaner/AIAnalysis").then((m) => ({ default: m.AIAnalysis }))
);

const PanelFallback = () => (
  <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
    <div className="h-4 w-48 bg-muted rounded mb-3" />
    <div className="h-2 w-full bg-muted rounded" />
  </div>
);

/* ── Navigation cards ── */

interface NavCard {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  zone: "machine" | "human";
  stat?: { label: string; value: string | number };
}

const Index: React.FC = () => {
  const a = useAnalysis();
  const hasText = a.text.trim().length > 0;
  const [isCopied, setIsCopied] = useState(false);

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
      toast.success("Copié");
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier");
    }
  }, [a.text, hasText]);

  const navCards: NavCard[] = [
    {
      title: "Analyse",
      description: "Détection IA complète avec scores, preuves et vérifications ML",
      href: "/analyse",
      icon: ScanSearch,
      zone: "machine",
      stat: a.analysis
        ? { label: "Score IA", value: `${a.analysis.score}%` }
        : undefined,
    },
    {
      title: "Intelligence",
      description: "Humanisation avec modes, intensité et profil d'écriture",
      href: "/intelligence",
      icon: Brain,
      zone: "human",
      stat: a.humanizeStats
        ? {
            label: "Modifications",
            value: a.humanizeStats.modificationsCount,
          }
        : undefined,
    },
    {
      title: "Forensics",
      description: "Corrections suggérées et détection de plagiat",
      href: "/forensics",
      icon: Fingerprint,
      zone: "machine",
      stat: a.analysis
        ? { label: "Problèmes", value: a.analysis.details.length }
        : undefined,
    },
  ];

  return (
    <>
      <Helmet>
        <title>UnRobot — Intelligence Workspace</title>
        <meta
          name="description"
          content="Intelligence Workspace — Analysez, expliquez, corrigez et humanisez vos textes."
        />
      </Helmet>
      <div className="min-h-screen">
        <Header
          title="Intelligence Workspace"
          subtitle="Analysez, nettoyez et humanisez vos textes."
        />

        <div className="container mx-auto max-w-4xl px-4 sm:px-6 pb-12 space-y-6">
          {/* Text input */}
          <ZoneLabel variant="machine">Texte source</ZoneLabel>
          <TextEditor
            value={a.text}
            onChange={(t) => { a.setText(t); a.setAnalysis(null); }}
          />
          <FileDropZone onFileLoad={handleFileLoad} onError={(m) => toast.error(m)} />

          {/* Quick actions row */}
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

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="hero" size="lg" onClick={a.runAnalysis} disabled={!hasText || a.isAnalyzing}>
              {a.isAnalyzing ? (
                <><div className="absolute inset-0 animate-shimmer" /><ScanSearch className="w-5 h-5 animate-pulse" /> Analyse...</>
              ) : (
                <><ScanSearch className="w-5 h-5" /> Analyser</>
              )}
            </Button>
            <Button variant="default" size="lg" onClick={() => a.performHumanize()} disabled={!hasText || a.isProcessing || a.isHumanizing}>
              <Sparkles className="w-5 h-5" /> Humaniser
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={a.varyHumanize}
              disabled={!hasText || a.isHumanizing}
              title="Autre variante de la même humanisation"
            >
              <Shuffle className="w-4 h-4" /> Varier
            </Button>
            <Button variant="outline" size="lg" onClick={a.undo} disabled={!a.canUndo}>
              <Undo2 className="w-4 h-4" /> Annuler
            </Button>
            <Button variant="outline" size="lg" onClick={handleCopy} disabled={!hasText}>
              {isCopied ? <><CheckCircle className="w-4 h-4" /> Copié !</> : "Copier"}
            </Button>
            <Button variant="ghost" size="lg" onClick={a.clearAll} disabled={!hasText}>
              Effacer
            </Button>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            « Humaniser » est reproductible : même texte et même réglage donnent le même
            résultat. « Varier » produit une autre version, sans repartir de zéro.
          </p>

          {/* Navigation cards */}
          <ZoneLabel variant="machine">Vues</ZoneLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {navCards.map((card) => {
              const Icon = card.icon;
              const isActive = card.zone === "human";
              return (
                <Link
                  key={card.href}
                  to={card.href}
                  className="group block p-5 rounded-xl border border-border bg-card/80 hover:bg-card transition-all duration-200 no-underline"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className={`p-2 rounded-lg ${
                        isActive ? "bg-ambre/10" : "bg-signal/10"
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          isActive ? "text-ambre" : "text-signal"
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-foreground">
                        {card.title}
                      </h3>
                      {card.stat && (
                        <span
                          className={`text-[11px] font-machine ${
                            isActive ? "text-ambre" : "text-signal"
                          }`}
                        >
                          {card.stat.label} : {card.stat.value}
                        </span>
                      )}
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Inline analysis summary */}
          {a.analysis && (
            <Suspense fallback={<PanelFallback />}>
              <AIAnalysis
                result={a.analysis}
                isAnalyzing={false}
                hybrid={a.hybrid}
                modelState={a.modelState}
                modelInfo={a.modelInfo}
                isMLInitializing={a.isMLInitializing}
              />
            </Suspense>
          )}
        </div>
      </div>
    </>
  );
};

export default Index;