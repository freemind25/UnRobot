import React, { useState, useMemo } from "react";
import { Hash, Calculator, Search, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type SubTab = "words" | "samplesize" | "acronyms" | "latex";

const SUB_TABS: { id: SubTab; label: string; icon: React.ElementType }[] = [
  { id: "words", label: "Compteur", icon: Hash },
  { id: "samplesize", label: "Taille échantillon", icon: Calculator },
  { id: "acronyms", label: "Acronymes", icon: Search },
  { id: "latex", label: "Table LaTeX", icon: Table2 },
];

/* ── Word counter ─────────────────────────────────────────────── */

const WordCounter: React.FC = () => {
  const [text, setText] = useState("");
  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, "").length;
    const sentences = (text.match(/[.!?]+/g) || []).length;
    const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
    const readingTime = Math.max(1, Math.ceil(words / 200));
    const uniqueWords = new Set(trimmed.toLowerCase().split(/\s+/).filter(Boolean)).size;
    return { words, chars, charsNoSpace, sentences, paragraphs, readingTime, uniqueWords };
  }, [text]);

  return (
    <div className="space-y-4">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Collez votre texte ici…"
        className="min-h-[160px] font-mono text-sm"
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Mots" value={stats.words} />
        <Stat label="Caractères" value={stats.chars} />
        <Stat label="Sans espaces" value={stats.charsNoSpace} />
        <Stat label="Mots uniques" value={stats.uniqueWords} />
        <Stat label="Phrases" value={stats.sentences} />
        <Stat label="Paragraphes" value={stats.paragraphs} />
        <Stat label="Temps lecture" value={`${stats.readingTime} min`} />
        <Stat label="Longueur moy. mot" value={stats.words ? (stats.charsNoSpace / stats.words).toFixed(1) : "0"} />
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="rounded-lg border border-border bg-card/80 p-3">
    <p className="text-[10px] font-machine text-muted-foreground mb-1">{label}</p>
    <p className="text-lg font-bold font-machine text-foreground">{value}</p>
  </div>
);

/* ── Sample-size calculator (Welch t-test) ────────────────────── */

// Inverse standard normal CDF (Abramowitz & Stegun approximation)
function invNorm(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, -1.248296360360768];
  const d = [7.745450142783414e-4, 3.231098530000524e-2, 2.400758277161838, 1.248296360360768];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number, r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

const SampleSizeCalc: React.FC = () => {
  const [alpha, setAlpha] = useState("0.05");
  const [power, setPower] = useState("0.80");
  const [effect, setEffect] = useState("0.5");
  const [ratio, setRatio] = useState("1");
  const result = useMemo(() => {
    const a = parseFloat(alpha);
    const pw = parseFloat(power);
    const d = parseFloat(effect);
    const r = parseFloat(ratio);
    if (!isFinite(a) || !isFinite(pw) || !isFinite(d) || !isFinite(r) || d === 0 || a <= 0 || a >= 1 || pw <= 0 || pw >= 1 || r <= 0) return null;
    const zAlpha = invNorm(1 - a / 2);
    const zBeta = invNorm(pw);
    const n1 = Math.ceil(((zAlpha + zBeta) ** 2 * (1 + 1 / r)) / (d * d));
    const n2 = Math.ceil(n1 / r);
    return { n1, n2, total: n1 + n2 };
  }, [alpha, power, effect, ratio]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Alpha (significativité)" value={alpha} onChange={setAlpha} />
        <Field label="Puissance (1-β)" value={power} onChange={setPower} />
        <Field label="Taille d'effet (Cohen d)" value={effect} onChange={setEffect} />
        <Field label="Ratio n2/n1" value={ratio} onChange={setRatio} />
      </div>
      {result ? (
        <div className="rounded-lg border border-border bg-card/80 p-4 space-y-2">
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Groupe 1 (n)" value={result.n1} />
            <Stat label="Groupe 2 (n)" value={result.n2} />
            <Stat label="Total" value={result.total} />
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Test t de Welch indépendant, bilatéral. Approximation normale (sans correction).
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Entrez des valeurs valides (alpha ∈ (0,1), puissance ∈ (0,1), d ≠ 0).</p>
      )}
    </div>
  );
};

const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
  <div>
    <label className="text-xs font-medium text-muted-foreground block mb-1">{label}</label>
    <Input value={value} onChange={(e) => onChange(e.target.value)} className="font-mono text-sm" />
  </div>
);

/* ── Acronym finder ───────────────────────────────────────────── */

const AcronymFinder: React.FC = () => {
  const [text, setText] = useState("");
  const acronyms = useMemo(() => {
    const found = new Set<string>();
    const regex = /\b([A-Z]{2,}(?:\s?[A-Z]{2,})*)\b/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      found.add(m[1].replace(/\s+/g, ""));
    }
    // Also catch patterns like "Word (ABC)"
    const parenRegex = /\(([A-Z]{2,})\)/g;
    while ((m = parenRegex.exec(text)) !== null) {
      found.add(m[1]);
    }
    return Array.from(found).sort();
  }, [text]);

  return (
    <div className="space-y-4">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Collez votre texte ici…"
        className="min-h-[160px] text-sm"
      />
      <div className="rounded-lg border border-border bg-card/80 p-4">
        <p className="text-xs font-machine text-muted-foreground mb-2">
          {acronyms.length} acronyme{acronyms.length > 1 ? "s" : ""} détecté{acronyms.length > 1 ? "s" : ""}
        </p>
        {acronyms.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {acronyms.map((a) => (
              <span key={a} className="px-2 py-1 rounded-md bg-signal/10 text-signal text-xs font-mono border border-signal/20">
                {a}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Aucun acronyme détecté.</p>
        )}
      </div>
    </div>
  );
};

/* ── LaTeX booktabs table generator ───────────────────────────── */

const LatexTableGen: React.FC = () => {
  const [input, setInput] = useState("Col1,Col2,Col3\nA,1,2.5\nB,2,3.1");
  const [hasHeader, setHasHeader] = useState(true);
  const latex = useMemo(() => {
    const lines = input.trim().split(/\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return "";
    const rows = lines.map((l) => l.split(",").map((c) => c.trim()));
    const cols = rows[0].length;
    const align = "l" + "c".repeat(Math.max(0, cols - 1));
    const out: string[] = [];
    out.push("\\begin{table}[htbp]");
    out.push("  \\centering");
    out.push("  \\caption{Tableau}");
    out.push(`  \\begin{tabular}{${align}}`);
    out.push("    \\toprule");
    if (hasHeader) {
      out.push("    " + rows[0].map((c) => `\\textbf{${c}}`).join(" & ") + " \\\\");
      out.push("    \\midrule");
      for (let i = 1; i < rows.length; i++) {
        out.push("    " + rows[i].join(" & ") + " \\\\");
      }
    } else {
      for (let i = 0; i < rows.length; i++) {
        out.push("    " + rows[i].join(" & ") + " \\\\");
      }
    }
    out.push("    \\bottomrule");
    out.push("  \\end{tabular}");
    out.push("\\end{table}");
    return out.join("\n");
  }, [input, hasHeader]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      toast.success("LaTeX copié");
    } catch {
      toast.error("Impossible de copier");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-muted-foreground">En-tête</label>
        <button
          type="button"
          onClick={() => setHasHeader((p) => !p)}
          className={`px-3 py-1 rounded-md text-xs font-machine border ${hasHeader ? "bg-signal/10 text-signal border-signal/30" : "bg-card/80 text-muted-foreground border-border"}`}
        >
          {hasHeader ? "Oui" : "Non"}
        </button>
      </div>
      <Textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="CSV (virgules)…"
        className="min-h-[120px] font-mono text-sm"
      />
      <pre className="rounded-lg border border-border bg-card/80 p-4 text-xs font-mono overflow-x-auto whitespace-pre">
        {latex}
      </pre>
      <Button variant="outline" size="sm" onClick={copy}>
        Copier le LaTeX
      </Button>
    </div>
  );
};

/* ── Main panel ───────────────────────────────────────────────── */

export const FreeToolsPanel: React.FC = () => {
  const [sub, setSub] = useState<SubTab>("words");

  return (
    <div className="space-y-4">
      <div className="flex gap-1 p-1 rounded-lg bg-card/50 border border-border w-fit overflow-x-auto">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setSub(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors font-machine whitespace-nowrap flex items-center gap-1.5 ${
                sub === t.id ? "bg-signal/10 text-signal" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {sub === "words" && <WordCounter />}
      {sub === "samplesize" && <SampleSizeCalc />}
      {sub === "acronyms" && <AcronymFinder />}
      {sub === "latex" && <LatexTableGen />}
    </div>
  );
};

export default FreeToolsPanel;
