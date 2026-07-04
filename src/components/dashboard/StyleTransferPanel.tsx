/**
 * StyleTransferPanel — V4 Style Transfer Engine
 *
 * Interface pour analyser des profils stylistiques et créer
 * des plans de transfert de style entre deux textes.
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  Palette,
  ArrowRight,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Gauge,
  Zap,
  Target,
  Lightbulb,
} from "lucide-react";
import {
  analyzeStyleProfile,
  createTransferPlan,
  estimateTransferFeasibility,
  type StyleProfile,
  type TransferPlan,
  type TransferTransformation,
} from "@/lib/styleTransferEngine";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DIFFICULTY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  easy: { label: "Facile", color: "text-green-400", bg: "bg-green-500/10" },
  medium: { label: "Moyen", color: "text-amber-400", bg: "bg-amber-500/10" },
  hard: { label: "Difficile", color: "text-red-400", bg: "bg-red-500/10" },
};

const CATEGORY_LABELS: Record<string, string> = {
  syntax: "Syntaxe",
  rhythm: "Rythme",
  lexical: "Lexique",
  stylistic: "Style",
};

const MIN_WORDS = 50;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function wordCount(text: string): number {
  return (text.match(/\b\w+\b/g) || []).length;
}

function formatPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

// ---------------------------------------------------------------------------
// Sub: Profile card
// ---------------------------------------------------------------------------

function ProfileCard({ profile, label }: { profile: StyleProfile; label: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
          {profile.wordCount} mots — {profile.language.toUpperCase()}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1 text-[10px]">
        {(["basic", "syntax", "rhythm", "lexical", "stylistic"] as const).map((cat) => (
          <div key={cat} className="text-center p-1 rounded bg-secondary/30">
            <div className="text-muted-foreground">{CATEGORY_LABELS[cat]}</div>
            <div className="text-foreground font-medium">
              {(() => {
                const vals = Object.values(profile.fingerprint[cat]);
                const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                return formatPct(avg);
              })()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub: Transformation card
// ---------------------------------------------------------------------------

function TransformationCard({ t }: { t: TransferTransformation }) {
  const diff = t.category;
  const cfg = DIFFICULTY_CONFIG[t.difficulty];
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${cfg.bg} ${cfg.color}`}>
            {cfg.label}
          </span>
          <span className="text-muted-foreground">{CATEGORY_LABELS[diff]}</span>
          <span className="text-foreground font-medium">{t.feature}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{formatPct(t.currentValue)}</span>
          <ArrowRight className="w-3 h-3" />
          <span className="font-mono text-foreground">{formatPct(t.targetValue)}</span>
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </div>
      </button>
      {expanded && (
        <div className="px-3 pb-2 space-y-1.5">
          <div className="text-xs text-muted-foreground">Techniques suggérées :</div>
          {t.techniques.map((technique, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
              <Lightbulb className="w-3 h-3 mt-0.5 text-amber-400 shrink-0" />
              <span>{technique}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub: Feasibility gauge
// ---------------------------------------------------------------------------

function FeasibilityGauge({ value }: { value: number }) {
  const color = value >= 70 ? "text-green-400" : value >= 40 ? "text-amber-400" : "text-red-400";
  const barColor = value >= 70 ? "bg-green-400" : value >= 40 ? "bg-amber-400" : "bg-red-400";

  return (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <div className="h-2 rounded-full bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full ${barColor} transition-all duration-500`}
            style={{ width: `${value}%` }}
          />
        </div>
      </div>
      <span className={`text-sm font-bold ${color} w-12 text-right`}>{value.toFixed(0)}%</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function StyleTransferPanel() {
  const [sourceText, setSourceText] = useState("");
  const [targetText, setTargetText] = useState("");

  const sourceProfile = useMemo(() => {
    if (wordCount(sourceText) < MIN_WORDS) return null;
    return analyzeStyleProfile(sourceText, "Texte source");
  }, [sourceText]);

  const targetProfile = useMemo(() => {
    if (wordCount(targetText) < MIN_WORDS) return null;
    return analyzeStyleProfile(targetText, "Texte cible (référence)");
  }, [targetText]);

  const plan = useMemo(() => {
    if (!sourceProfile || !targetProfile) return null;
    return createTransferPlan(sourceProfile, targetProfile);
  }, [sourceProfile, targetProfile]);

  const handleReset = useCallback(() => {
    setSourceText("");
    setTargetText("");
  }, []);

  // Group transformations by category
  const groupedTransformations = useMemo(() => {
    if (!plan) return {};
    const groups: Record<string, TransferTransformation[]> = {};
    for (const t of plan.transformations) {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category].push(t);
    }
    return groups;
  }, [plan]);

  return (
    <div className="space-y-4">
      {/* Inputs */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">Texte source</label>
            <span className="text-[10px] text-muted-foreground">{wordCount(sourceText)} mots</span>
          </div>
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Texte à transformer..."
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[100px] resize-y"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">Style cible (référence)</label>
            <span className="text-[10px] text-muted-foreground">{wordCount(targetText)} mots</span>
          </div>
          <textarea
            value={targetText}
            onChange={(e) => setTargetText(e.target.value)}
            placeholder="Texte dont vous voulez imiter le style..."
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[100px] resize-y"
          />
        </div>
      </div>

      {/* Reset */}
      {(sourceText || targetText) && (
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Réinitialiser
        </button>
      )}

      {/* Profiles */}
      {sourceProfile && targetProfile && (
        <div className="grid grid-cols-2 gap-3">
          <ProfileCard profile={sourceProfile} label="Source" />
          <ProfileCard profile={targetProfile} label="Cible" />
        </div>
      )}

      {/* Empty state */}
      {(!sourceProfile || !targetProfile) && (
        <div className="text-center py-8 text-muted-foreground">
          <Palette className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Entrez deux textes pour créer un plan de transfert de style</p>
          <p className="text-xs mt-1 text-muted-foreground/70">
            Minimum {MIN_WORDS} mots par texte
          </p>
        </div>
      )}

      {/* Transfer plan */}
      {plan && (
        <div className="space-y-4">
          {/* Feasibility */}
          <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Faisabilité du transfert</span>
            </div>
            <FeasibilityGauge value={plan.overallFeasibility} />
            <div className="text-xs text-muted-foreground">
              {plan.transformations.length} transformation(s) identifiée(s) —{" "}
              {plan.differences.length} différence(s) entre les profils
            </div>
          </div>

          {/* Transformations by category */}
          {Object.entries(groupedTransformations).map(([category, transformations]) => (
            <div key={category} className="space-y-2">
              <div className="flex items-center gap-2">
                <Target className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">
                  {CATEGORY_LABELS[category]} ({transformations.length})
                </span>
              </div>
              <div className="space-y-1">
                {transformations.map((t, i) => (
                  <TransformationCard key={`${t.feature}-${i}`} t={t} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default StyleTransferPanel;