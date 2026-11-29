import React from "react";
import { cn } from "@/lib/utils";
import { downloadBlob, printHTML, escapeHtml } from "@/lib/utils";
import { ChangeLog } from "@/hooks/useTextCleaner";
import { Button } from "@/components/ui/button";
import {
  ArrowRightLeft,
  Scissors,
  MessageCircle,
  BookOpen,
  Quote,
  Type,
  HelpCircle,
  Repeat,
  List,
  Parentheses,
  ChevronDown,
  ChevronUp,
  Info,
  FileJson,
  FileText,
} from "lucide-react";

interface HumanizeLogProps {
  changeLog: ChangeLog[];
  summary?: {
    passes: number;
    scoreBefore: number;
    scoreAfter: number;
    mode: string;
    intensity: string;
    humanScoreTriColor?: "ia" | "hybride" | "humain";
    semanticFidelity?: number;
    zipPyEntropy?: number;
    wordDelta?: number;
    fiveGramBreakage?: number;
  };
}

/* ── v2 design system: max 3 strong colours (signal / ambre / neutral) ── */

const VARIANT_STYLE = {
  signal: "bg-signal/10 text-signal border-signal/20",
  ambre: "bg-ambre/10 text-ambre border-ambre/20",
  neutral: "bg-muted text-muted-foreground border-border",
} as const;

type ColorVariant = keyof typeof VARIANT_STYLE;

const typeMeta: Record<string, { label: string; icon: React.ReactNode; variant: ColorVariant }> = {
  transition: {
    label: "Transitions mécaniques remplacées",
    icon: <ArrowRightLeft className="w-4 h-4" />,
    variant: "signal",
  },
  sentence_split: {
    label: "Phrases longues découpées",
    icon: <Scissors className="w-4 h-4" />,
    variant: "neutral",
  },
  interjection: {
    label: "Interjections ajoutées",
    icon: <MessageCircle className="w-4 h-4" />,
    variant: "ambre",
  },
  formal_to_informal: {
    label: "Mots formels désamorcés",
    icon: <BookOpen className="w-4 h-4" />,
    variant: "signal",
  },
  punctuation: {
    label: "Ponctuation variée",
    icon: <Quote className="w-4 h-4" />,
    variant: "ambre",
  },
  contraction: {
    label: "Contractions familières",
    icon: <Type className="w-4 h-4" />,
    variant: "ambre",
  },
  rhetorical_question: {
    label: "Questions rhétoriques",
    icon: <HelpCircle className="w-4 h-4" />,
    variant: "ambre",
  },
  repetition: {
    label: "Répétitions naturelles",
    icon: <Repeat className="w-4 h-4" />,
    variant: "ambre",
  },
  list_style: {
    label: "Styles de liste variés",
    icon: <List className="w-4 h-4" />,
    variant: "signal",
  },
  parenthetical: {
    label: "Parenthèses explicatives",
    icon: <Parentheses className="w-4 h-4" />,
    variant: "ambre",
  },
};

const TRI_COLOR_META: Record<string, { label: string; dot: string }> = {
  humain: { label: "Humain", dot: "bg-success" },
  hybride: { label: "Hybride", dot: "bg-ambre" },
  ia: { label: "IA", dot: "bg-destructive" },
};

export const HumanizeLog: React.FC<HumanizeLogProps> = ({ changeLog, summary }) => {
  const [expandedTypes, setExpandedTypes] = React.useState<Record<string, boolean>>({});

  const hasTelemetry =
    summary !== undefined &&
    summary.semanticFidelity !== undefined &&
    summary.zipPyEntropy !== undefined &&
    summary.wordDelta !== undefined &&
    summary.fiveGramBreakage !== undefined;

  const telemetryBanner = summary && hasTelemetry ? (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs font-machine">
      <div className="p-2 rounded-md border border-border bg-background/40">
        <div className="font-semibold text-foreground flex items-center gap-1.5">
          <span
            className={cn(
              "inline-block h-2 w-2 rounded-full",
              TRI_COLOR_META[summary.humanScoreTriColor ?? ""]?.dot ?? "bg-muted-foreground"
            )}
          />
          {TRI_COLOR_META[summary.humanScoreTriColor ?? ""]?.label ?? "—"}
        </div>
        <div className="text-muted-foreground">gauge tricolore</div>
      </div>
      <div className="p-2 rounded-md border border-border bg-background/40">
        <div className="font-semibold text-foreground">{summary.semanticFidelity}%</div>
        <div className="text-muted-foreground">fidélité sémantique</div>
      </div>
      <div className="p-2 rounded-md border border-border bg-background/40">
        <div className="font-semibold text-foreground">{summary.zipPyEntropy}/100</div>
        <div className="text-muted-foreground">entropie</div>
      </div>
      <div className="p-2 rounded-md border border-border bg-background/40">
        <div className="font-semibold text-foreground">
          {summary.wordDelta > 0 ? `+${summary.wordDelta}` : summary.wordDelta}
        </div>
        <div className="text-muted-foreground">variation de mots</div>
      </div>
      <div className="p-2 rounded-md border border-border bg-background/40">
        <div className="font-semibold text-foreground">{summary.fiveGramBreakage}</div>
        <div className="text-muted-foreground">5-grammes cassés</div>
      </div>
    </div>
  ) : null;

  const summaryBanner = summary ? (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-machine">
        <div className="p-2 rounded-md border border-border bg-background/40">
          <div className="font-semibold text-foreground">{summary.mode}</div>
          <div className="text-muted-foreground">mode</div>
        </div>
        <div className="p-2 rounded-md border border-border bg-background/40">
          <div className="font-semibold text-foreground">{summary.passes}</div>
          <div className="text-muted-foreground">passe{summary.passes > 1 ? "s" : ""}</div>
        </div>
        <div className="p-2 rounded-md border border-signal/20 bg-signal/5">
          <div className="font-semibold text-signal">{summary.scoreBefore}% → {summary.scoreAfter}%</div>
          <div className="text-muted-foreground">score IA</div>
        </div>
        <div className="p-2 rounded-md border border-ambre/20 bg-ambre/5">
          <div className="font-semibold text-ambre capitalize">{summary.intensity}</div>
          <div className="text-muted-foreground">intensité</div>
        </div>
      </div>
      {telemetryBanner}
    </div>
  ) : null;

  if (!changeLog.length) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        {summaryBanner}
        <div className="flex items-start gap-3 mt-4">
          <Info className="w-5 h-5 text-muted-foreground mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">Aucune modification détectée</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Le texte n'a pas nécessité d'ajustements avec l'intensité actuelle. Essayez un niveau plus élevé.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Grouper par type
  const grouped: Record<string, ChangeLog[]> = changeLog.reduce((acc, change) => {
    if (!acc[change.type]) acc[change.type] = [];
    acc[change.type].push(change);
    return acc;
  }, {});

  const toggle = (type: string) => {
    setExpandedTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const exportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalChanges: changeLog.length,
      changes: changeLog.map((c) => ({
        type: c.type,
        category: typeMeta[c.type]?.label ?? c.type,
        original: c.original,
        replacement: c.replacement,
        reason: c.reason,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    downloadBlob(blob, "journal_modifications.json");
  };



  const exportPDF = () => {
    const rows = changeLog
      .map(
        (c, i) => `
        <tr>
          <td class="num">${i + 1}</td>
          <td><span class="cat">${escapeHtml(typeMeta[c.type]?.label ?? c.type)}</span></td>
          <td class="orig">${escapeHtml(c.original)}</td>
          <td class="repl">${escapeHtml(c.replacement)}</td>
          <td class="reason">${escapeHtml(c.reason)}</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" />
<title>Journal des modifications</title>
<style>
  * { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; }
  body { margin: 32px; color: #18181b; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .meta { color: #71717a; font-size: 13px; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e4e4e7; vertical-align: top; }
  th { background: #f4f4f5; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #52525b; }
  .num { width: 28px; color: #a1a1aa; }
  .cat { background: #f4f4f5; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
  .orig { color: #b91c1c; text-decoration: line-through; }
  .repl { color: #15803d; }
  .reason { color: #52525b; }
  @media print { body { margin: 12px; } }
</style></head>
<body>
  <h1>Journal des modifications</h1>
  <div class="meta">${changeLog.length} changement${changeLog.length > 1 ? "s" : ""} - exporté le ${new Date().toLocaleString("fr-FR")}</div>
  <table>
    <thead><tr><th>#</th><th>Catégorie</th><th>Original</th><th>Remplacement</th><th>Raison</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <script>window.onload = () => { window.print(); };</script>
</body></html>`;

    if (!printHTML(html)) return;
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-6 space-y-5">
      {summaryBanner}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent">
            <ArrowRightLeft className="w-5 h-5 text-ambre" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Journal des modifications</h3>
            <p className="text-sm text-muted-foreground">
              {changeLog.length} changement{changeLog.length > 1 ? "s" : ""} appliqué{changeLog.length > 1 ? "s" : ""} pour humaniser le texte
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportJSON}>
            <FileJson className="w-4 h-4" />
            JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF}>
            <FileText className="w-4 h-4" />
            PDF
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {(Object.entries(grouped) as [string, ChangeLog[]][]).map(([type, changes]) => {
          const meta = typeMeta[type] || {
            label: type,
            icon: <Info className="w-4 h-4" />,
            variant: "neutral" as ColorVariant,
          };
          const isOpen = expandedTypes[type] ?? true;

          return (
            <div
              key={type}
              className="rounded-lg border border-border bg-background overflow-hidden"
            >
              <button
                onClick={() => toggle(type)}
                aria-expanded={isOpen}
                aria-controls={`humanize-log-${type}`}
                className="w-full flex items-center justify-between p-3 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className={cn("p-1.5 rounded-md border", VARIANT_STYLE[meta.variant])}>{meta.icon}</span>
                  <span className="text-sm font-medium text-foreground">{meta.label}</span>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {changes.length}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </button>

              {isOpen && (
                <div id={`humanize-log-${type}`} className="px-3 pb-3 space-y-2">
                  {changes.map((change, i) => (
                    <div
                      key={i}
                      className="rounded-md bg-muted/40 p-3 text-sm space-y-1.5"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="line-through text-destructive/80 bg-destructive/5 px-1.5 py-0.5 rounded">
                          {change.original}
                        </span>
                        <ArrowRightLeft className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="text-success bg-success/5 px-1.5 py-0.5 rounded">
                          {change.replacement}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        <Info className="w-3 h-3 inline-block mr-1 -mt-0.5" />
                        {change.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
