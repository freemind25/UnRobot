import React, { useState } from "react";
import { Button } from "@/components/ui/button";

interface EssayOutlinePanelProps {
  initialSubject?: string;
  initialType?: string;
  initialLength?: string;
  initialTone?: string;
}

type Tab = "outline" | "paraphrase" | "detector";

const synonyms: Record<string, string> = {
  "transforme": "modifie",
  "transformer": "modifier",
  "permettant": "qui permet",
  "permet": "autorise",
  "chaque": "tous les",
  "étudiant": "apprenant",
  "étudiants": "apprenants",
  "éducation": "enseignement",
  "intelligence": "IA",
  "artificielle": "générative",
  "impact": "influence",
  "importante": "essentielle",
  "importance": "portée",
  "analyse": "examen",
  "sujet": "thème",
  "travail": "recherche",
  "résultats": "données",
  "permettent": "autorisent",
  "évolution": "progression",
  "contexte": "cadre",
  "actuel": "contemporain",
};

const AI_MARKERS = [
  "en conclusion", "d'une part", "d'autre part", "il est nécessaire", "il est important",
  "cette analyse", "les études", "permet de", "en effet", "néanmoins", "toutefois", "de plus", "il serait",
  "cette évolution", "constitue", "mérite", "la problématique", "nous définirons", "cette clarification",
  "les perspectives", "les travaux récents", "l'analyse révèle", "arguments convergents", "approche nuancée",
];

const OPENERS = /^(le |la |les |ce |cette |ces |il |elle |en |dans |l')/i;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

interface SegmentResult {
  text: string;
  start: number;
  end: number;
  word_count: number;
  label: string;
  ai_assistance_score: number;
  humanizer_score: number;
  is_humanized: boolean;
  class_probabilities: number[];
  confidence: string;
}

interface DetectionResult {
  segments: SegmentResult[];
  fraction_human: number;
  fraction_ai_assisted: number;
  fraction_ai: number;
  prediction_short: string;
  headline: string;
}

function splitSentences(text: string): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  const re = /[^.!?]+[.!?]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].trim().length) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

function simulatePangram(text: string): DetectionResult {
  const swappedVals = Object.values(synonyms);
  const segs: SegmentResult[] = splitSentences(text).map(s => {
    const words = s.text.split(/\s+/).filter(Boolean);
    const w = words.length;
    const d = new Set(words.map(x => x.toLowerCase().replace(/[^\wà-ÿ]/g, ""))).size / Math.max(1, w);
    const low = s.text.toLowerCase();
    const m = AI_MARKERS.filter(k => low.includes(k)).length;
    const punct = /[;:—–?!«]/.test(s.text);
    const opener = OPENERS.test(s.text.trim()) ? 1 : 0;
    const swapped = swappedVals.filter(v =>
      new RegExp("(?<![A-Za-zÀ-ÿ])" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-zÀ-ÿ])", "i").test(s.text)
    ).length;
    let ai = 0.34 + 0.10 * m - 0.18 * (punct ? 1 : 0) + (d < 0.55 ? 0.12 : 0) + (w > 28 ? 0.06 : 0) + opener * 0.08;
    ai = clamp(ai, 0.03, 0.985);
    const label = ai >= 0.80 ? "AI-Generated" : ai >= 0.35 ? "AI-Assisted" : "Human";
    let hz = clamp(swapped * 0.35 + (punct ? 0.05 : 0), 0, 0.97);
    if (label === "Human") hz = 0;
    const pGen = clamp(ai - 0.06, 0, 1);
    const pAss = clamp(0.5 - Math.abs(ai - 0.5), 0, 1) * 0.5;
    const pHum = clamp(1 - pGen - pAss, 0, 1);
    const gap = Math.abs(ai - 0.5);
    const conf = gap > 0.30 ? "High" : gap > 0.15 ? "Medium" : "Low";
    return {
      text: s.text,
      start: s.start,
      end: s.end,
      word_count: w,
      label,
      ai_assistance_score: +ai.toFixed(2),
      humanizer_score: +hz.toFixed(2),
      is_humanized: hz >= 0.5,
      class_probabilities: [+pHum.toFixed(2), +pAss.toFixed(2), +pGen.toFixed(2)],
      confidence: conf,
    };
  });
  const total = text.length || 1;
  let fh = 0, fa = 0, fg = 0;
  segs.forEach(s => {
    const w = s.end - s.start;
    if (s.label === "Human") fh += w;
    else if (s.label === "AI-Assisted") fa += w;
    else fg += w;
  });
  fh /= total; fa /= total; fg /= total;
  const pred = fh >= 0.90 ? "Human" : fg >= 0.80 ? "AI" : "Mixed";
  const headline = fg > 0.6 ? "Document majoritairement généré par IA"
    : fg > 0.25 ? "Document mixte : écriture humaine et sections générées"
    : "Document majoritairement humain";
  return {
    segments: segs,
    fraction_human: fh,
    fraction_ai_assisted: fa,
    fraction_ai: fg,
    prediction_short: pred,
    headline,
  };
}

function paraphraseText(input: string): { out: string; swaps: number } {
  const entries = Object.entries(synonyms);
  const pattern = new RegExp(
    "(?<![A-Za-zÀ-ÿ])(" + entries.map(([k]) => k.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")).join("|") + ")(?![A-Za-zÀ-ÿ])",
    "gi"
  );
  let swaps = 0;
  const marked = input.replace(pattern, (m) => {
    const hit = entries.find(([k]) => k.toLowerCase() === m.toLowerCase());
    if (hit) {
      swaps++;
      return "⟦" + hit[1] + "⟧";
    }
    return m;
  });
  const out = esc(marked).replace(/⟦/g, "<mark>").replace(/⟧/g, "</mark>");
  return { out, swaps };
}

const LABEL_FR: Record<string, string> = {
  "AI-Generated": "IA-généré",
  "AI-Assisted": "IA-assisté",
  "Human": "Humain",
  "Human Written": "Humain",
  "AI": "IA",
  "Mixed": "Mixte",
};

export const EssayOutlinePanel: React.FC<EssayOutlinePanelProps> = ({
  initialSubject = "L'impact de l'intelligence artificielle sur l'éducation",
  initialType = "Essai argumentatif",
  initialLength = "medium",
  initialTone = "Académique neutre",
}) => {
  const [tab, setTab] = useState<Tab>("outline");
  const [subject, setSubject] = useState(initialSubject);
  const [type, setType] = useState(initialType);
  const [length, setLength] = useState(initialLength);
  const [tone, setTone] = useState(initialTone);
  const [outline, setOutline] = useState<string[]>([]);

  // paraphrase state
  const [paraInput, setParaInput] = useState("");
  const [paraResult, setParaResult] = useState<{ out: string; swaps: number } | null>(null);

  // detector state
  const [detectInput, setDetectInput] = useState(
    "L'intelligence artificielle transforme l'éducation en permettant une personnalisation de l'apprentissage pour chaque étudiant. Cette évolution permet aux enseignants de mieux suivre les progrès."
  );
  const [detectResult, setDetectResult] = useState<DetectionResult | null>(null);

  const generateOutline = () => {
    const templates: Record<string, string[]> = {
      short: [
        "Introduction – contexte et problématique",
        "Argument 1 avec exemple",
        "Argument 2 avec données",
        "Conclusion – synthèse et perspectives",
      ],
      medium: [
        "Introduction – contexte, question de recherche",
        "Thèse et définition des termes clés",
        "Développement 1 – analyse théorique",
        "Développement 2 – étude de cas",
        "Développement 3 – contre-argument et réplique",
        "Conclusion – synthèse, limites, pistes de recherche futures",
      ],
      long: [
        "Introduction – contexte général, définition du problème, importance du sujet",
        "État de l’art – synthèse des travaux récents",
        "Cadre théorique – concepts et modèles pertinents",
        "Méthodologie – approche de recherche, collecte de données",
        "Résultats – présentation des findings principaux",
        "Discussion – interprétation, comparaison avec la littérature",
        "Conclusion – synthèse, contributions, perspectives d’avenir, questions ouvertes",
      ],
    };
    const key = length === "long" ? "long" : length === "short" ? "short" : "medium";
    const points = templates[key] || templates.medium;
    const pref: Record<string, string> = {
      "Essai argumentatif": "Argumenter",
      Dissertation: "Analyser",
      "Revue de littérature": "Synthétiser",
      "Étude de cas": "Examiner",
      "Rapport de recherche": "Rapporter",
    };
    const tonePart: Record<string, string> = {
      "Académique neutre": "",
      Argumentatif: " avec une posture argumentative",
      Descriptif: " en mode descriptif",
      Critique: " avec un angle critique",
    };
    const p = pref[type] || "Développer";
    const t = tonePart[tone] || "";
    setOutline(points.map((pt, i) => `${i + 1}. ${p}${t} : ${pt}`));
  };

  const handleParaphrase = () => {
    if (!paraInput.trim()) return;
    setParaResult(paraphraseText(paraInput));
  };

  const handleDetect = () => {
    if (!detectInput.trim()) return;
    setDetectResult(simulatePangram(detectInput));
  };

  const handleSendParaToDetector = () => {
    if (!paraInput.trim()) return;
    const { out } = paraphraseText(paraInput);
    setDetectInput(out.replace(/<\/?mark>/g, ""));
    setDetectResult(simulatePangram(out.replace(/<\/?mark>/g, "")));
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-1 border-b border-border pb-px">
        {(["outline", "paraphrase", "detector"] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
              tab === t
                ? "border-[var(--color-signal)] text-[var(--color-signal)]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "outline" ? "Outline" : t === "paraphrase" ? "Paraphraseur" : "Détecteur"}
          </button>
        ))}
      </div>

      {tab === "outline" && (
        <div className="rounded-lg border border-border p-4 bg-card/50">
          <h2 className="font-medium mb-3">Générateur d’outline d’essai</h2>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Sujet</label>
            <input
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className="w-full rounded border p-2"
              placeholder="Ex: L’impact de l’IA sur l’éducation"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Type</label>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full rounded border p-2"
            >
              <option value="Essai argumentatif">Essai argumentatif</option>
              <option value="Dissertation">Dissertation</option>
              <option value="Revue de littérature">Revue de littérature</option>
              <option value="Étude de cas">Étude de cas</option>
              <option value="Rapport de recherche">Rapport de recherche</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Longueur</label>
            <select
              value={length}
              onChange={e => setLength(e.target.value)}
              className="w-full rounded border p-2"
            >
              <option value="short">Court (~300 mots)</option>
              <option value="medium">Moyen (~600 mots)</option>
              <option value="long">Long (~1000 mots)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Ton</label>
            <select
              value={tone}
              onChange={e => setTone(e.target.value)}
              className="w-full rounded border p-2"
            >
              <option value="Académique neutre">Académique neutre</option>
              <option value="Argumentatif">Argumentatif</option>
              <option value="Descriptif">Descriptif</option>
              <option value="Critique">Critique</option>
            </select>
          </div>

          <Button onClick={generateOutline} className="w-full mt-2" variant="outline">
            Générer l’outline
          </Button>
        </div>
      )}

      {tab === "outline" && outline.length > 0 && (
        <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
          <h3 className="font-medium text-muted-foreground mb-2">Outline suggéré</h3>
          <ol className="list-decimal space-y-1 text-sm">
            {outline.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>
      )}

      {tab === "paraphrase" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border p-4 bg-card/50">
            <h2 className="font-medium mb-3">Paraphraseur</h2>
            <textarea
              value={paraInput}
              onChange={e => setParaInput(e.target.value)}
              className="w-full rounded border p-2 min-h-[100px]"
              placeholder="Texte à paraphraser…"
            />
            <Button onClick={handleParaphrase} className="w-full mt-2" variant="outline">
              Paraphraser
            </Button>
          </div>
          {paraResult && (
            <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
              <p className="text-sm mb-2">
                <b>Résultat — {paraResult.swaps} substitution{paraResult.swaps > 1 ? "s" : ""} :</b>
              </p>
              <div
                className="text-sm"
                dangerouslySetInnerHTML={{ __html: paraResult.out }}
              />
              <div className="btn-row mt-2">
                <Button
                  onClick={handleSendParaToDetector}
                  className="w-full"
                  variant="outline"
                >
                  🔗 Envoyer au détecteur
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "detector" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border p-4 bg-card/50">
            <h2 className="font-medium mb-3">Détecteur d’IA (pédagogique)</h2>
            <textarea
              value={detectInput}
              onChange={e => setDetectInput(e.target.value)}
              className="w-full rounded border p-2 min-h-[100px]"
              placeholder="Texte à analyser…"
            />
            <Button onClick={handleDetect} className="w-full mt-2" variant="outline">
              🔬 Analyser par segments
            </Button>
          </div>
          {detectResult && (
            <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
              <div className="text-2xl font-bold">
                {Math.round(detectResult.fraction_ai * 100)}% IA
              </div>
              <p className="text-sm font-medium">
                {detectResult.prediction_short}{" "}
                <span className="text-muted-foreground">
                  ({detectResult.headline} — simulation)
                </span>
              </p>
              <div className="h-2 bg-muted rounded mt-2">
                <div
                  className="h-full bg-destructive rounded"
                  style={{ width: `${Math.round(detectResult.fraction_ai * 100)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Fractions : humain {(detectResult.fraction_human * 100).toFixed(0)}% • IA-assisté{" "}
                {(detectResult.fraction_ai_assisted * 100).toFixed(0)}% • IA-généré{" "}
                {(detectResult.fraction_ai * 100).toFixed(0)}%
              </p>
              <div className="mt-3 space-y-1">
                {detectResult.segments.map((s, i) => (
                  <div
                    key={i}
                    className={`text-sm p-1 rounded ${
                      s.label === "AI-Generated"
                        ? "bg-destructive/10"
                        : s.label === "AI-Assisted"
                        ? "bg-warning/10"
                        : "bg-success/10"
                    }`}
                  >
                    <span className="font-mono text-xs">
                      {s.ai_assistance_score.toFixed(2)} — {LABEL_FR[s.label] || s.label}
                    </span>{" "}
                    {s.text.trim().slice(0, 60)}
                    {s.text.trim().length > 60 ? "…" : ""}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
