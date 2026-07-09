import { cn } from "@/lib/utils";
import type { EvidenceGraph as EvidenceGraphType, EvidenceNode } from "@/lib/forensicsV2";

interface EvidenceGraphProps {
  graph: EvidenceGraphType;
}

const typeLabels: Record<EvidenceNode["type"], string> = {
  metric: "Métrique",
  pattern: "Motif",
  forensic: "Forensique",
  style: "Style",
};

const severityColors: Record<string, string> = {
  low: "bg-emerald-500/15 text-emerald-600",
  medium: "bg-amber-500/15 text-amber-600",
  high: "bg-[var(--color-signal)]/15 text-[var(--color-signal)]",
  critical: "bg-[var(--color-signal)]/25 text-[var(--color-signal)]",
};

const edgeTypeLabels: Record<string, string> = {
  causes: "cause",
  correlates: "corrèle",
  supports: "soutient",
  contradicts: "contredit",
};

export function EvidenceGraph({ graph }: EvidenceGraphProps) {
  if (graph.nodes.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Aucune preuve détectée.
      </div>
    );
  }

  const grouped = graph.nodes.reduce<Record<string, EvidenceNode[]>>((acc, n) => {
    (acc[n.type] ??= []).push(n);
    return acc;
  }, {});

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Graphe de preuves — {graph.nodes.length} nœuds, {graph.edges.length} liens
      </p>

      <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
        {Object.entries(grouped).map(([type, nodes]) => (
          <div key={type}>
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">
              {typeLabels[type as EvidenceNode["type"]] ?? type}
            </p>
            <div className="space-y-1">
              {nodes.map((node) => (
                <div
                  key={node.id}
                  className="p-2 rounded-md border border-border bg-card/50 flex items-start gap-2 text-xs"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="font-medium text-foreground/90 truncate">
                        {node.label}
                      </span>
                      {node.severity && (
                        <span
                          className={cn(
                            "shrink-0 px-1 py-0.5 rounded text-[10px] font-medium",
                            severityColors[node.severity] ?? ""
                          )}
                        >
                          {node.severity}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      {node.score !== undefined && <span>Confiance {Math.round(node.score * 100)}%</span>}
                      {node.sentenceIds.length > 0 && (
                        <span>Phr. {node.sentenceIds.map((s) => s + 1).join(", ")}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {graph.edges.length > 0 && (
        <div className="border-t border-border pt-2 space-y-0.5">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">
            Corrélations
          </p>
          {graph.edges.map((edge, i) => {
            const src = graph.nodes.find((n) => n.id === edge.source);
            const tgt = graph.nodes.find((n) => n.id === edge.target);
            return (
              <p key={i} className="text-[10px] text-muted-foreground">
                {src?.label ?? edge.source} ↔ {tgt?.label ?? edge.target}{" "}
                <span className="text-foreground/60">
                  ({edgeTypeLabels[edge.type] ?? edge.type} : {edge.weight.toFixed(1)})
                </span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}