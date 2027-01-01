import React, { useState } from "react";
import { BarChart3, Upload, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { olsRegression } from "@/lib/researchUtils";

export const StatsWorkbench: React.FC = () => {
  const [csv, setCsv] = useState("x,y\n1,2.1\n2,3.9\n3,6.2\n4,7.8\n5,10.1");
  const [result, setResult] = useState<{ beta: number[]; se: number[]; r2: number; n: number } | null>(null);

  const run = () => {
    const lines = csv.trim().split(/\n/).filter((l) => l.trim());
    if (lines.length < 2) { toast.error("Données insuffisantes"); return; }
    const header = lines[0].split(",").map((h) => h.trim());
    const data = lines.slice(1).map((l) => l.split(",").map((v) => parseFloat(v.trim())));
    // Assume last column is y, rest are x
    const yIdx = data[0].length - 1;
    const X = data.map((row) => [1, ...row.slice(0, yIdx)]);
    const y = data.map((row) => row[yIdx]);
    const r = olsRegression(X, y);
    if (!r) { toast.error("Matrice singulière"); return; }
    setResult(r);
    toast.success("OLS calculé");
  };

  const exportLatex = () => {
    if (!result) return;
    const lines = [
      "\\begin{table}[htbp]",
      "  \\centering",
      "  \\caption{Régression OLS}",
      "  \\begin{tabular}{lcc}",
      "    \\toprule",
      "    Variable & Coefficient & Erreur std \\\\",
      "    \\midrule",
      ...result.beta.map((b, i) => `    ${i === 0 ? "Constante" : `x${i}`} & ${b.toFixed(4)} & ${result.se[i].toFixed(4)} \\\\`),
      "    \\midrule",
      `    $R^2$ & \\multicolumn{2}{c}{${result.r2.toFixed(4)}} \\\\`,
      `    $N$ & \\multicolumn{2}{c}{${result.n}} \\\\`,
      "    \\bottomrule",
      "  \\end{tabular}",
      "\\end{table}",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "regression.tex"; a.click();
    URL.revokeObjectURL(url);
    toast.success("LaTeX exporté");
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsv(text);
      toast.success("CSV chargé");
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <label className="cursor-pointer">
          <input type="file" accept=".csv,.txt" onChange={handleFile} className="hidden" />
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-machine border border-border bg-card/80 hover:bg-card cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Charger CSV
          </span>
        </label>
        <Button size="sm" variant="default" onClick={run}>
          <BarChart3 className="w-3.5 h-3.5" /> Calculer OLS
        </Button>
        {result && (
          <Button size="sm" variant="outline" onClick={exportLatex}>
            <Download className="w-3.5 h-3.5" /> Export LaTeX
          </Button>
        )}
      </div>
      <Textarea
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        placeholder="CSV avec en-tête, dernière colonne = y"
        className="min-h-[160px] font-mono text-sm"
      />
      {result && (
        <div className="rounded-lg border border-border bg-card/80 p-4 space-y-2">
          <p className="text-xs font-machine text-muted-foreground">
            R² = {result.r2.toFixed(4)} · N = {result.n}
          </p>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-1">Variable</th>
                <th className="text-right py-1">β</th>
                <th className="text-right py-1">SE</th>
              </tr>
            </thead>
            <tbody>
              {result.beta.map((b, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="py-1">{i === 0 ? "Constante" : `x${i}`}</td>
                  <td className="text-right py-1 font-mono">{b.toFixed(4)}</td>
                  <td className="text-right py-1 font-mono">{result.se[i].toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StatsWorkbench;
