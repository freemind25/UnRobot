import React from "react";
import { cn } from "@/lib/utils";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  Gauge,
  type LucideIcon,
} from "lucide-react";

/* ── Types ──────────────────────────────────────────────────────── */

interface MetricCardProps {
  /** Score principal (0–100) */
  score: number;
  /** Libellé de la métrique */
  label: string;
  /** Confiance du score (0–100) */
  confidence?: number;
  /** Variation par rapport à l'état précédent */
  trend?: number;
  /** Icône Lucide optionnelle */
  icon?: LucideIcon;
  /** Variante de couleur : IA (signal) ou humain (ambre) ou neutre */
  variant?: "signal" | "ambre" | "neutral";
  /** Classe supplémentaire */
  className?: string;
}

interface EvidenceCardProps {
  /** Titre de la preuve */
  title: string;
  /** Niveau d'impact */
  impact?: "high" | "medium" | "low";
  /** Score d'impact numérique */
  impactScore?: number;
  /** Confiance de la détection (0–100) */
  confidence?: number;
  /** Description optionnelle */
  description?: string;
  /** Liste de suggestions */
  suggestions?: string[];
  /** Classe supplémentaire */
  className?: string;
}

/* ── MetricCard ─────────────────────────────────────────────────── */

const VARIANT_STYLES = {
  signal: {
    score: "text-signal",
    trendUp: "text-signal",
    trendDown: "text-ambre",
    ring: "ring-signal/20",
    iconBg: "bg-signal/10",
    iconColor: "text-signal",
  },
  ambre: {
    score: "text-ambre",
    trendUp: "text-ambre",
    trendDown: "text-signal",
    ring: "ring-ambre/20",
    iconBg: "bg-ambre/10",
    iconColor: "text-ambre",
  },
  neutral: {
    score: "text-foreground",
    trendUp: "text-success",
    trendDown: "text-destructive",
    ring: "ring-border",
    iconBg: "bg-muted",
    iconColor: "text-muted-foreground",
  },
} as const;

function TrendIndicator({ trend, variant }: { trend: number; variant: "signal" | "ambre" | "neutral" }) {
  const v = VARIANT_STYLES[variant];
  if (trend > 0) {
    return (
      <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium font-machine", v.trendUp)}>
        <TrendingUp className="w-3 h-3" />
        +{trend}
      </span>
    );
  }
  if (trend < 0) {
    return (
      <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium font-machine", v.trendDown)}>
        <TrendingDown className="w-3 h-3" />
        {trend}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium font-machine text-muted-foreground">
      <Minus className="w-3 h-3" />
      0
    </span>
  );
}

export const MetricCard: React.FC<MetricCardProps> = ({
  score,
  label,
  confidence,
  trend,
  icon: Icon,
  variant = "signal",
  className,
}) => {
  const v = VARIANT_STYLES[variant];

  return (
    <div
      className={cn(
        "p-4 rounded-xl border border-border bg-card/80 transition-all duration-200",
        v.ring,
        className,
      )}
    >
      {/* Top row : icon + label */}
      <div className="flex items-center gap-2 mb-2">
        {Icon && (
          <div className={cn("p-1.5 rounded-lg", v.iconBg)}>
            <Icon className={cn("w-3.5 h-3.5", v.iconColor)} />
          </div>
        )}
        <span className="text-xs text-muted-foreground font-medium truncate">{label}</span>
      </div>

      {/* Score + trend */}
      <div className="flex items-end gap-2">
        <span className={cn("text-3xl font-bold font-machine leading-none", v.score)}>
          {score}
          <span className="text-sm ml-0.5">%</span>
        </span>
        {trend !== undefined && (
          <TrendIndicator trend={trend} variant={variant as "signal" | "ambre" | "neutral"} />
        )}
      </div>

      {/* Confidence bar */}
      {confidence !== undefined && (
        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-muted-foreground/30 rounded-full transition-all duration-500"
              style={{ width: `${confidence}%` }}
            />
          </div>
          <span className="text-[10px] font-machine text-muted-foreground shrink-0">
            {confidence}%
          </span>
        </div>
      )}
    </div>
  );
};

/* ── EvidenceCard ───────────────────────────────────────────────── */

const EVIDENCE_STYLES = {
  high: {
    color: "text-destructive",
    bg: "bg-destructive/5",
    border: "border-destructive/20",
    icon: <Zap className="w-3.5 h-3.5 text-destructive" />,
    impactColor: "text-destructive",
  },
  medium: {
    color: "text-warning",
    bg: "bg-warning/5",
    border: "border-warning/20",
    icon: <Gauge className="w-3.5 h-3.5 text-warning" />,
    impactColor: "text-warning",
  },
  low: {
    color: "text-success",
    bg: "bg-success/5",
    border: "border-success/20",
    icon: <Gauge className="w-3.5 h-3.5 text-success" />,
    impactColor: "text-success",
  },
} as const;

export const EvidenceCard: React.FC<EvidenceCardProps> = ({
  title,
  impact = "low",
  impactScore,
  confidence,
  description,
  suggestions,
  className,
}) => {
  const s = EVIDENCE_STYLES[impact];

  return (
    <div
      className={cn(
        "p-3 rounded-lg border transition-all duration-200",
        s.bg,
        s.border,
        className,
      )}
    >
      {/* Title row */}
      <div className="flex items-center gap-2 mb-1.5">
        {s.icon}
        <span className="text-sm font-medium text-foreground flex-1 min-w-0 truncate">
          {title}
        </span>
        {impactScore !== undefined && (
          <span className={cn("text-[11px] font-medium font-machine shrink-0", s.impactColor)}>
            +{impactScore}
          </span>
        )}
      </div>

      {/* Confidence */}
      {confidence !== undefined && (
        <div className="flex items-center gap-1.5 mb-1.5">
          <div className="w-12 h-1 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-muted-foreground/40 rounded-full transition-all duration-500"
              style={{ width: `${confidence}%` }}
            />
          </div>
          <span className="text-[10px] font-machine text-muted-foreground">
            confiance {confidence}%
          </span>
        </div>
      )}

      {/* Description */}
      {description && (
        <p className="text-xs text-muted-foreground leading-relaxed mb-1.5">
          {description}
        </p>
      )}

      {/* Suggestions */}
      {suggestions && suggestions.length > 0 && (
        <ul className="space-y-1">
          {suggestions.map((sug, i) => (
            <li key={i} className="flex items-start gap-1.5 text-xs text-primary">
              <span className="shrink-0 mt-0.5 text-primary/50">→</span>
              <span>{sug}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};