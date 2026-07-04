/**
 * DashboardKPICard — Observatory Phase 4
 *
 * Réutilisable carte d'indicateur clé de performance pour le tableau de bord scientifique.
 * Affiche une valeur colorée selon des seuils, une icône et un indicateur de tendance.
 */

import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DashboardKPICardProps {
  /** Nom de la métrique (ex. « F1 Score », « Précision ») */
  label: string;
  /** Valeur brute entre 0 et 1 */
  value: number;
  /** Icône Lucide placée à gauche du label */
  icon: React.ReactNode;
  /** Variation absolue (ex. -0.02, +0.01). Signe négatif = régression. */
  delta?: number;
  /** Format d'affichage : pourcentage ou nombre brut */
  format?: "percent" | "number";
  /** Inverser la logique de couleur pour la tendance (ex. taux indéterminé) */
  invertDeltaColor?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Retourne la classe Tailwind de couleur pour une valeur 0-1 */
function valueColor(value: number): string {
  if (value >= 0.85) return "text-green-400";
  if (value >= 0.70) return "text-amber-400";
  return "text-red-400";
}

/** Formate la valeur pour l'affichage */
function formatValue(value: number, format: "percent" | "number"): string {
  if (format === "percent") {
    return `${(value * 100).toFixed(1)}%`;
  }
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DashboardKPICard({
  label,
  value,
  icon,
  delta,
  format = "percent",
  invertDeltaColor = false,
}: DashboardKPICardProps) {
  const isPositive = (delta ?? 0) > 0;
  const isNegative = (delta ?? 0) < 0;
  const hasDelta = delta !== undefined && delta !== 0;

  // Pour le taux indéterminé, une baisse est positive (vert), une hausse est négative (rouge)
  const effectivePositive = invertDeltaColor ? !isPositive : isPositive;
  const effectiveNegative = invertDeltaColor ? !isNegative : isNegative;
  const showGreen = hasDelta && (isPositive !== invertDeltaColor ? isPositive : isNegative);
  const showRed = hasDelta && (isNegative !== invertDeltaColor ? isNegative : isPositive);

  // Simplification : si invertDelta, on flip
  let deltaColorClass = "text-muted-foreground";
  if (hasDelta) {
    if (invertDeltaColor) {
      deltaColorClass = isNegative ? "text-green-400" : "text-red-400";
    } else {
      deltaColorClass = isPositive ? "text-green-400" : "text-red-400";
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card/50 p-3 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0">{icon}</span>
        <span>{label}</span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <span
          className={`text-2xl font-bold ${
            format === "percent" ? valueColor(value) : "text-foreground"
          }`}
        >
          {formatValue(value, format)}
        </span>
        {hasDelta && (
          <span
            className={`flex items-center gap-0.5 text-xs font-medium ${deltaColorClass}`}
          >
            {(invertDeltaColor ? isNegative : isPositive) ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            {delta > 0 ? "+" : ""}
            {(delta * 100).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
}