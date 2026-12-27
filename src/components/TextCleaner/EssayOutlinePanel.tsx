import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadEssayPDF } from "@/lib/essayPdf";
import { toast } from "sonner";
import {
  detectAiText,
  runEngine,
  autoHumanize,
  formatAllStyles,
  generateEssay,
  searchWorks,
  STYLES,
} from "@/lib/essayLab";
import type { DetectionResult, EngineResult, AutoHumanizeResult, EssayResult, Source, Style } from "@/lib/essayLab";

interface EssayOutlinePanelProps {
  initialSubject?: string;
  initialType?: string;
  initialLength?: string;
  initialTone?: string;
}

type Tab = "outline" | "paraphrase" | "detector" | "citations";
type Engine = "auto" | "syn" | "rhythm" | "structure" | "blend";

const LABEL_FR: Record<string, string> = {
  "AI-Generated": "IA-généré",
  "AI-Assisted": "IA-assisté",
  "Human": "Humain",
};

const ENGINE_LABELS: Record<Engine, string> = {
  auto: "Auto · meilleur score IA",
  syn: "Synonymes · remplacement lexical",
  rhythm: "Rythme · ouvreurs LLM supprimés",
  structure: "Structure · acteur/action",
  blend: "Blend · sélection phrase par phrase",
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

  const [paraInput, setParaInput] = useState("");
  const [paraEngine, setParaEngine] = useState<Engine>("auto");
  const [paraResult, setParaResult] = useState<(EngineResult & { signal?: number }) | null>(null);
  const [paraError, setParaError] = useState<string | null>(null);

  const [detectInput, setDetectInput] = useState(
    "L'intelligence artificielle transforme l'éducation en permettant une personnalisation de l'apprentissage pour chaque étudiant. Cette évolution permet aux enseignants de mieux suivre les progrès."
  );
  const [detectResult, setDetectResult] = useState<DetectionResult | null>(null);
  const [autoResult, setAutoResult] = useState<AutoHumanizeResult | null>(null);
  const [detectError, setDetectError] = useState<string | null>(null);

  const [essayResult, setEssayResult] = useState<EssayResult | null>(null);
  const [essayLoading, setEssayLoading] = useState(false);
  const [essayError, setEssayError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [useCrossref, setUseCrossref] = useState(false);
  const [essayStyle, setEssayStyle] = useState<Style>("APA");

  const [citeSource, setCiteSource] = useState<Source>({ author: "Dupont, Marie", year: "2024", title: "L'intelligence artificielle dans l'éducation moderne", container: "Revue des Sciences de l'Éducation" });
  const [citeStyles, setCiteStyles] = useState<Record<string, string> | null>(null);
  const [citeError, setCiteError] = useState<string | null>(null);
  const [citeQuery, setCiteQuery] = useState("");
  const [citeResults, setCiteResults] = useState<(Source & { typeFR?: string })[]>([]);
  const [citeLoading, setCiteLoading] = useState(false);
  const [citeSearchError, setCiteSearchError] = useState<string | null>(null);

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
    setParaError(null);
    try {
      setParaResult(runEngine(paraInput, paraEngine));
    } catch (e) {
      setParaError(e instanceof Error ? e.message : "Erreur lors de la paraphrase.");
    }
  };

  const handleDetect = () => {
    if (!detectInput.trim()) return;
    setDetectError(null);
    try {
      setDetectResult(detectAiText(detectInput));
      setAutoResult(null);
    } catch (e) {
      setDetectError(e instanceof Error ? e.message : "Erreur lors de la détection.");
    }
  };

  const handleSendParaToDetector = () => {
    if (!paraInput.trim()) return;
    setParaError(null);
    setDetectError(null);
    try {
      const result = runEngine(paraInput, paraEngine);
      setDetectInput(result.text);
      setDetectResult(detectAiText(result.text));
      setAutoResult(null);
    } catch (e) {
      setParaError(e instanceof Error ? e.message : "Erreur lors de l'envoi au détecteur.");
    }
  };

  const handleAutoHumanize = () => {
    if (!detectInput.trim()) return;
    setDetectError(null);
    try {
      const r = autoHumanize(detectInput);
      setDetectInput(r.text);
      setDetectResult(r.after);
      setAutoResult(r);
    } catch (e) {
      setDetectError(e instanceof Error ? e.message : "Erreur lors de l'humanisation automatique.");
    }
  };

  const handleGenerateEssay = async () => {
    if (!subject.trim()) return;
    setEssayLoading(true);
    setEssayError(null);
    try {
      const r = await generateEssay({ topic: subject, type, length, tone, style: essayStyle, useCrossref });
      setEssayResult(r);
    } catch (e) {
      setEssayError(e instanceof Error ? e.message : "Erreur lors de la génération de l'essai.");
    } finally {
      setEssayLoading(false);
    }
  };

  const handleFormatCite = () => {
    setCiteError(null);
    try {
      setCiteStyles(formatAllStyles(citeSource));
    } catch (e) {
      setCiteError(e instanceof Error ? e.message : "Erreur lors du formatage des citations.");
    }
  };

  const handleCiteSearch = async () => {
    if (!citeQuery.trim()) return;
    setCiteSearchError(null);
    setCiteLoading(true);
    try {
      const results = await searchWorks(citeQuery, 5);
      setCiteResults(results);
    } catch (e) {
      setCiteSearchError(e instanceof Error ? e.message : "Erreur lors de la recherche Crossref.");
    } finally {
      setCiteLoading(false);
    }
  };

  const diffMark = (orig: string, rev: string): string => {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const norm = (s: string) => s.toLowerCase().replace(/[^\wà-ÿ]/g, "");
    const revSet = new Set(rev.split(/\s+/).map(norm));
    return orig.split(/(\s+)/).map((w) => (w.trim() && !revSet.has(norm(w)) ? `<mark>${esc(w)}</mark>` : esc(w))).join("");
  };

  const hasAiSegments = detectResult?.segments.some((s) => s.label !== "Human") ?? false;

  return (
    <div className="space-y-3">
      <div className="flex gap-1 border-b border-border pb-px">
        {(["outline", "paraphrase", "detector", "citations"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
              tab === t
                ? "border-[var(--color-signal)] text-[var(--color-signal)]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "outline" ? "Outline" : t === "paraphrase" ? "Paraphraseur" : t === "detector" ? "Détecteur" : "Citations"}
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
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded border p-2"
              placeholder="Ex: L’impact de l’IA sur l’éducation"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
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
              onChange={(e) => setLength(e.target.value)}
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
              onChange={(e) => setTone(e.target.value)}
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
            {outline.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>
      )}

      {tab === "outline" && (
        <div className="rounded-lg border border-border p-4 bg-card/50 mt-3">
          <h2 className="font-medium mb-3">Générateur d’essai complet</h2>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="text-xs text-muted-foreground block">Style de citation</label>
            <select
              value={essayStyle}
              onChange={(e) => setEssayStyle(e.target.value as Style)}
              className="w-full rounded border p-2"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 mb-3">
            <input
              id="cx"
              type="checkbox"
              checked={useCrossref}
              onChange={(e) => setUseCrossref(e.target.checked)}
            />
            <label htmlFor="cx" className="text-xs text-muted-foreground m-0">
              Sources réelles via Crossref (réseau)
            </label>
          </div>
          <Button onClick={handleGenerateEssay} className="w-full mt-2" variant="outline" disabled={essayLoading}>
            {essayLoading ? "Génération…" : "✨ Générer essai + bibliographie"}
          </Button>
          {essayError && (
            <div className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
              {essayError}
            </div>
          )}
          {essayResult && (
            <div className="mt-4 space-y-3">
              <div className="text-xs text-muted-foreground">
                {essayResult.stats.words} mots • {essayResult.stats.paragraphs} paragraphes • {essayResult.stats.readTime} • {essayResult.sources.length} sources • {essayResult.sourceMode === "crossref" ? "Crossref" : "démo"}
              </div>
              <textarea
                value={essayResult.essay}
                onChange={(e) => setEssayResult({ ...essayResult, essay: e.target.value })}
                className="w-full rounded border p-2 min-h-[120px]"
              />
              <div>
                <b className="text-xs">Bibliographie — {essayStyle}</b>
                <pre className="text-xs mt-1 whitespace-pre-wrap p-2 rounded border border-border bg-muted/30">{essayResult.bibliography}</pre>
              </div>
              <Button
                onClick={async () => {
                  try {
                    await downloadEssayPDF(essayResult, subject);
                    setPdfError(null);
                    toast.success("Essai PDF téléchargé");
                  } catch (e) {
                    const msg = e instanceof Error ? e.message : "Erreur lors de l'export PDF.";
                    setPdfError(msg);
                    toast.error(msg);
                  }
                }}
                className="w-full mt-2"
                variant="outline"
              >
                📄 Exporter en PDF
              </Button>
              {pdfError && (
                <div role="alert" className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                  {pdfError}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "paraphrase" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border p-4 bg-card/50">
            <h2 className="font-medium mb-3">Paraphraseur multi-moteurs</h2>
            <label className="text-xs text-muted-foreground block">Moteur</label>
            <select
              value={paraEngine}
              onChange={(e) => setParaEngine(e.target.value as Engine)}
              className="w-full rounded border p-2 mb-3"
            >
              {(Object.keys(ENGINE_LABELS) as Engine[]).map((k) => (
                <option key={k} value={k}>
                  {ENGINE_LABELS[k]}
                </option>
              ))}
            </select>
            <textarea
              value={paraInput}
              onChange={(e) => setParaInput(e.target.value)}
              className="w-full rounded border p-2 min-h-[100px]"
              placeholder="Texte à paraphraser…"
            />
            <Button onClick={handleParaphrase} className="w-full mt-2" variant="outline">
              Paraphraser
            </Button>
            {paraError && (
              <div className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                {paraError}
              </div>
            )}
          </div>
          {paraResult && (
            <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
              <p className="text-sm mb-2">
                <b>Résultat — {paraResult.stats}</b>
                {paraResult.signal != null && (
                  <span className="text-muted-foreground">
                    {" "}(signal IA pondéré : {Math.round(paraResult.signal * 100)}%)
                  </span>
                )}
              </p>
              <div className="text-sm space-y-2">
                <div>
                  <b className="text-xs">Original</b>
                  <div className="text-sm p-2 rounded border border-border bg-muted/30">{paraInput}</div>
                </div>
                <div>
                  <b className="text-xs">Révisé</b>
                  <div
                    className="text-sm p-2 rounded border border-border bg-muted/30"
                    dangerouslySetInnerHTML={{ __html: diffMark(paraInput, paraResult.text) }}
                  />
                </div>
              </div>
              <div className="btn-row mt-2">
                <Button onClick={handleSendParaToDetector} className="w-full" variant="outline">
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
              onChange={(e) => setDetectInput(e.target.value)}
              className="w-full rounded border p-2 min-h-[100px]"
              placeholder="Texte à analyser…"
            />
            <Button onClick={handleDetect} className="w-full mt-2" variant="outline">
              🔬 Analyser par segments
            </Button>
            {hasAiSegments && (
              <Button onClick={handleAutoHumanize} className="w-full mt-2" variant="outline">
                ⚡ AutoHumanizer — réécrire les segments IA
              </Button>
            )}
            {detectError && (
              <div className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                {detectError}
              </div>
            )}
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
          {autoResult && (
            <div className="mt-4 p-3 rounded-lg border border-border bg-card/50">
              <b className="text-sm">⚡ AutoHumanizer — rapport</b>
              <p className="text-xs text-muted-foreground mt-1">
                Signal IA pondéré : {autoResult.report.beforeSignal}% → {autoResult.report.afterSignal}%{" "}
                ({autoResult.report.delta >= 0 ? "−" : "+"}
                {Math.abs(autoResult.report.delta)} pts) • {autoResult.report.rewrittenCount} segment(s) réécrit(s) •
                segments humains intacts : {autoResult.report.humanSegmentsUntouched}
              </p>
              {autoResult.report.diffs.map((d, i) => (
                <div key={i} className="mt-2 p-2 rounded border border-border bg-muted/30">
                  <b className="text-xs">
                    Segment {i + 1} ({d.oldLabel} {d.oldScore} → {d.newScore})
                  </b>
                  <div className="text-xs text-muted-foreground line-through opacity-70 mt-1">
                    {d.before.slice(0, 120)}
                  </div>
                  <div className="text-xs mt-1">{d.after.slice(0, 120)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "citations" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-border p-4 bg-card/50">
            <h2 className="font-medium mb-3">Formateur de citations</h2>
            <div className="mb-4 p-3 rounded border border-border bg-muted/20">
              <label className="text-xs text-muted-foreground block mb-1">Rechercher une source (Crossref)</label>
              <div className="flex gap-2">
                <input
                  value={citeQuery}
                  onChange={(e) => setCiteQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCiteSearch(); }}
                  className="flex-1 rounded border p-2"
                  placeholder="Titre, auteur, mot-clé…"
                />
                <Button onClick={handleCiteSearch} variant="outline" disabled={citeLoading}>
                  {citeLoading ? "Recherche…" : "Rechercher"}
                </Button>
              </div>
              {citeSearchError && (
                <div className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                  {citeSearchError}
                </div>
              )}
              {citeResults.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {citeResults.map((r, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => { setCiteSource(r); setCiteStyles(null); setCiteError(null); }}
                        className="w-full text-left text-xs p-2 rounded border border-border hover:bg-muted/50"
                      >
                        <b>{r.title}</b>
                        <span className="text-muted-foreground"> — {r.author} ({r.year})</span>
                        {r.typeFR && <span className="text-muted-foreground"> · {r.typeFR}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="text-xs text-muted-foreground block">Source</label>
              <input
                value={citeSource.author ?? ""}
                onChange={(e) => setCiteSource({ ...citeSource, author: e.target.value })}
                className="w-full rounded border p-2"
                placeholder="Auteur(s)"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="text-xs text-muted-foreground block">Année</label>
              <input
                value={citeSource.year ?? ""}
                onChange={(e) => setCiteSource({ ...citeSource, year: e.target.value })}
                className="w-full rounded border p-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="text-xs text-muted-foreground block">Titre</label>
              <input
                value={citeSource.title ?? ""}
                onChange={(e) => setCiteSource({ ...citeSource, title: e.target.value })}
                className="w-full rounded border p-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="text-xs text-muted-foreground block">Revue / Éditeur</label>
              <input
                value={citeSource.container ?? ""}
                onChange={(e) => setCiteSource({ ...citeSource, container: e.target.value })}
                className="w-full rounded border p-2"
              />
            </div>
            <Button onClick={handleFormatCite} className="w-full mt-2" variant="outline">
              Formatter dans les 6 styles
            </Button>
            {citeError && (
              <div className="mt-2 p-2 rounded border border-destructive/30 bg-destructive/10 text-xs text-destructive">
                {citeError}
              </div>
            )}
            {citeStyles && (
              <div className="mt-4 space-y-2">
                {Object.entries(citeStyles).map(([st, txt]) => (
                  <div key={st} className="p-2 rounded border border-border bg-muted/30"><b>{st}</b><br />{txt}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
