import React from "react";
import { Sparkles, FileText, Eye, Flag, Eraser, CheckCircle2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CleanStats } from "@/lib/cleaner";

interface CleaningStatsProps {
  stats: CleanStats;
  isVisible: boolean;
}

const STAT_ITEMS: { key: keyof CleanStats; label: string; icon: LucideIcon; variant: "signal" | "ambre" }[] = [
  { key: "nbspCount", label: "Espaces insécables (U+00A0)", icon: FileText, variant: "signal" },
  { key: "narrowNbspCount", label: "Espaces minces (U+202F)", icon: FileText, variant: "ambre" },
  { key: "zeroWidthCount", label: "Caractères largeur zéro", icon: Eye, variant: "ambre" },
  { key: "bidiCount", label: "Marques directionnelles", icon: Flag, variant: "ambre" },
  { key: "bomCount", label: "BOM (U+FEFF)", icon: Eraser, variant: "ambre" },
  { key: "otherInvisibleCount", label: "Autres invisibles", icon: Eraser, variant: "ambre" },
  { key: "exoticSpaceCount", label: "Espaces exotiques", icon: FileText, variant: "ambre" },
  { key: "formatControlCount", label: "Contrôles de formatage", icon: Eraser, variant: "ambre" },
  { key: "tagCharCount", label: "Caractères tag", icon: Eraser, variant: "ambre" },
  { key: "suppVariationSelectorCount", label: "Sélecteurs de variation supplémentaires", icon: Eraser, variant: "ambre" },
  { key: "reservedIgnorableCount", label: "Ignorables réservés", icon: Eraser, variant: "ambre" },
  { key: "noncharacterCount", label: "Non-caractères", icon: Eraser, variant: "ambre" },
  { key: "confusableCount", label: "Confusables (mode agressif)", icon: Eraser, variant: "ambre" },
];

const VARIANT_RING = {
  signal: "ring-signal/20",
  ambre: "ring-ambre/20",
};

export const CleaningStats: React.FC<CleaningStatsProps> = ({ stats, isVisible }) => {
  if (!isVisible) return null;

  const activeItems = STAT_ITEMS.filter((item) => (stats[item.key] as number) > 0);
  const hasMultipleTypes = activeItems.length > 1;

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-xl bg-ambre/10 text-ambre">
          <Sparkles className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Nettoyage terminé</h3>
      </div>

      <div className={cn(
        "grid gap-3",
        hasMultipleTypes ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"
      )}>
        {activeItems.map((item) => {
          const Icon = item.icon;
          const value = stats[item.key] as number;
          return (
            <div
              key={item.key}
              className={cn(
                "p-4 rounded-xl border border-border bg-card/80 transition-all duration-200",
                VARIANT_RING[item.variant],
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className={cn(
                  "p-1.5 rounded-lg",
                  item.variant === "signal" ? "bg-signal/10" : "bg-ambre/10",
                )}>
                  <Icon className={cn(
                    "w-3.5 h-3.5",
                    item.variant === "signal" ? "text-signal" : "text-ambre",
                  )} />
                </div>
                <span className="text-xs text-muted-foreground font-medium font-machine truncate">{item.label}</span>
              </div>
              <p className="text-3xl font-bold font-machine">
                {value.toLocaleString("fr-FR")}
              </p>
            </div>
          );
        })}

        {stats.totalCleaned > 0 && (
          <div className="p-4 rounded-xl border border-success/20 bg-card/80 ring-2 ring-success/20">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-lg bg-success/10">
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              </div>
              <span className="text-xs text-muted-foreground font-medium font-machine">Total remplacés</span>
            </div>
            <p className="text-3xl font-bold font-machine text-success animate-sparkle">
              {stats.totalCleaned.toLocaleString("fr-FR")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};