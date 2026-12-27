import { ESSAY_SYNONYMS, SYNONYMS, STOCK_OPENERS, escHtml, splitSentences, detectAiText, weightedAISignal, meanAIScore, type DetectionResult } from "./detector";
export function protectFacts(text: string): { t: string; locked: string[] } {
  const locked: string[] = [];
  const put = (s: string) => { locked.push(s); return `⟦LOCK${locked.length - 1}⟧`; };
  const t = text
    .replace(/«[^»]*»|"[^"]{2,}"/g, put)
    .replace(/\b(?:\d{1,4}(?:[.,]\d+)*|\d{4})\s*(?:%|ans|élèves|étudiants|mots|€|\$)?/g, put);
  return { t, locked };
}
export function restoreFacts(text: string, locked: string[]): string {
  return text.replace(/⟦LOCK(\d+)⟧/g, (_, i) => locked[+i] ?? "");
}
export function lockSpans(s: string): boolean {
  return /«[^»]*»|"[^"]{2,}"|\d/.test(s);
}

// ----- Pipeline 1 : synonymes -----
export interface EngineResult { text: string; stats: string; swaps: number; engine: string; }

export function engineSyn(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  const entries = Object.entries(SYNONYMS);
  const pattern = new RegExp(
    "(?<![A-Za-zÀ-ÿ])(" + entries.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-zÀ-ÿ])",
    "gi"
  );
  let swaps = 0;
  const out = t.replace(pattern, (m) => {
    const hit = entries.find(([k]) => k.toLowerCase() === m.toLowerCase());
    if (hit) { swaps++; return hit[1]; }
    return m;
  });
  return { text: restoreFacts(out, locked), stats: `${swaps} substitution${swaps > 1 ? "s" : ""}`, swaps, engine: "syn" };
}

// ----- Pipeline 2 : rythme & burstiness -----
export function engineRhythm(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let splitCount = 0, openerCount = 0;
  const out = splitSentences(t).map((s) => {
    let txt = s;
    for (const op of STOCK_OPENERS) {
      if (txt.toLowerCase().startsWith(op.toLowerCase())) {
        txt = txt.slice(op.length); openerCount++; break;
      }
    }
    const words = txt.split(/\s+/).filter(Boolean);
    if (words.length > 26 && !lockSpans(txt)) {
      const cut = txt.search(/, (?:mais|donc|et |puis|alors|cependant|car|ainsi)| ; |, qui /);
      if (cut > 20 && cut < txt.length - 30) {
        txt = txt.slice(0, cut + 1).trim() + " " + txt.slice(cut + 2).trim();
        splitCount++;
      }
    }
    return txt;
  }).join("");
  return {
    text: restoreFacts(out, locked),
    stats: `${openerCount} ouvreur${openerCount > 1 ? "s" : ""} supprimé${openerCount > 1 ? "s" : ""}, ${splitCount} phrase${splitCount > 1 ? "s" : ""} scindée${splitCount > 1 ? "s" : ""}`,
    swaps: openerCount + splitCount, engine: "rhythm",
  };
}

// ----- Pipeline 3 : structure acteur/action -----
export function engineStructure(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let flips = 0, clefts = 0, timeMoves = 0;
  const verbs: Record<string, string> = {
    "permet": "permis", "transforme": "transformé", "modifie": "modifié",
    "facilite": "facilité", "renforce": "renforcé", "produit": "produit",
    "crée": "créé", "génère": "généré",
  };
  const ppToPresent: Record<string, string> = Object.fromEntries(
    Object.entries(verbs).map(([pres, pp]) => [pp, pres])
  );
  const out = splitSentences(t).map((s) => {
    let txt = s;
    if (lockSpans(txt)) return txt;
    for (const [v, pp] of Object.entries(verbs)) {
      const re = new RegExp(
        "(\\b[A-Za-zÀ-ÿ' ]{3,40}?)\\s+" + v + "\\s+(l'|la |le |les |un |une |des |au |aux )?" +
        "([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{2,40}?)\\s*(?=\\s+(?:en\\s|pour\\s|de\\s|dans\\s|qui\\s|afin\\s|grâce\\s)|[,.;:]|$)",
        "i"
      );
      const m = txt.match(re);
      if (m && !/ est | sont /.test(txt)) {
        const lower = (w: string) => w.charAt(0).toLowerCase() + w.slice(1);
        txt = txt.replace(re, (_all, subj, det, obj) => {
          flips++;
          return `${(det ?? "")}${obj.trim()} est ${pp} par ${lower(subj.trim())}`;
        });
        break;
      }
    }
    if (flips === 0) {
      const rePass = /\b([\wÀ-ÿ' -]{2,40}?)\s+(?:est|sont)\s+([\wÀ-ÿ]+)\s+par\s+([\wÀ-ÿ' ]{3,40})/i;
      const mPass = txt.match(rePass);
      const ppRaw = mPass?.[2]?.toLowerCase() ?? "";
      const ppKey = ppToPresent[ppRaw] ? ppRaw : ppRaw.replace(/e$/, "");
      if (mPass && ppToPresent[ppKey]) {
        txt = txt.replace(rePass, (_all, obj, _pp, subj) => {
          flips++;
          return `${subj.trim()} ${ppToPresent[ppKey]} ${obj.trim()}`;
        });
      }
    }
    const reCleft = /\bIl y a\s+(l'|la |le |les |un |une |des )?([\wÀ-ÿ' -]{3,40})\s+qui\s+([\wÀ-ÿ][\wÀ-ÿ' -]{2,})/i;
    const mCleft = txt.match(reCleft);
    if (mCleft) {
      txt = txt.replace(reCleft, (_all, _d, subj, verb) => { clefts++; return `${subj.trim()} ${verb.trim()}`; });
    }
    const mTime = txt.match(/^(.+?)(,\s*(?:aujourd'hui|actuellement|désormais|de nos jours))(\.|$)/i);
    if (mTime) {
      txt = `${mTime[2].replace(/^,\s*/, "")}, ${mTime[1].trim()}${txt.endsWith(".") ? "." : ""}`;
      timeMoves++;
    }
    return txt;
  }).join("");
  return {
    text: restoreFacts(out, locked),
    stats: `${flips} inversion${flips > 1 ? "s" : ""} acteur/action, ${clefts} présentatif${clefts > 1 ? "s" : ""} réduit${clefts > 1 ? "s" : ""}, ${timeMoves} complément${timeMoves > 1 ? "s" : ""} déplacé${timeMoves > 1 ? "s" : ""}`,
    swaps: flips + clefts + timeMoves, engine: "structure",
  };
}

// ----- Pipeline 4 : blend -----
export function engineBlend(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let picked = 0;
  const out = splitSentences(t).map((s) => {
    if (lockSpans(s)) return s;
    const cands = [engineSyn(s).text, engineRhythm(s).text, engineStructure(s).text];
    const baseScore = detectAiText(s).segments[0]?.ai_assistance_score ?? 1;
    let bestText = s, bestScore = baseScore, bestName = "original";
    for (const [name, c] of [["synonymes", cands[0]], ["rythme", cands[1]], ["structure", cands[2]]] as const) {
      const sc = detectAiText(c).segments[0]?.ai_assistance_score ?? 1;
      if (sc < bestScore) { bestScore = sc; bestText = c; bestName = name; }
    }
    if (bestName !== "original") picked++;
    return bestText;
  }).join("");
  return { text: restoreFacts(out, locked), stats: `${picked} phrase${picked > 1 ? "s" : ""} améliorée${picked > 1 ? "s" : ""} par sélection du meilleur candidat`, swaps: picked, engine: "blend" };
}

// ----- Orchestrateur -----
export function runEngine(input: string, engine: string): EngineResult & { signal?: number } {
  if (engine === "syn") return engineSyn(input);
  if (engine === "rhythm") return engineRhythm(input);
  if (engine === "structure") return engineStructure(input);
  if (engine === "blend") return engineBlend(input);
  const cands: [string, EngineResult][] = [
    ["Synonymes", engineSyn(input)], ["Rythme", engineRhythm(input)],
    ["Structure", engineStructure(input)], ["Blend", engineBlend(input)],
  ];
  let best = cands[0][1], bestScore = Infinity, bestName = "Synonymes";
  for (const [name, c] of cands) {
    const score = weightedAISignal(detectAiText(c.text));
    if (score < bestScore) { bestScore = score; best = c; bestName = name; }
  }
  return { ...best, stats: `${best.stats} — moteur retenu : ${bestName} (signal IA le plus bas)`, signal: +bestScore.toFixed(3) };
}

// ----- AutoHumanizer -----
export interface AutoHumanizeDiff {
  before: string;
  after: string;
  oldLabel: string;
  oldScore: number;
  newScore: number;
}

export interface AutoHumanizeReport {
  beforeSignal: number;
  afterSignal: number;
  delta: number;
  rewrittenCount: number;
  diffs: AutoHumanizeDiff[];
  humanSegmentsUntouched: number;
  predictionBefore: string;
  predictionAfter: string;
}

export interface AutoHumanizeResult {
  text: string;
  report: AutoHumanizeReport;
  after: DetectionResult;
}

export function autoHumanize(text: string): AutoHumanizeResult {
  const before = detectAiText(text);
  const diffs: AutoHumanizeDiff[] = [];
  const segs = before.segments;
  const sentences = splitSentences(text);
  const out = sentences.map((s, i) => {
    const seg = segs[i];
    if (!seg || seg.label === "Human") return s;
    let bestText = s, bestScore = seg.ai_assistance_score;
    for (const c of [engineSyn(s).text, engineRhythm(s).text, engineStructure(s).text]) {
      const sc = detectAiText(c).segments[0];
      if (sc && sc.ai_assistance_score < bestScore) { bestScore = sc.ai_assistance_score; bestText = c; }
    }
    if (bestText !== s) {
      diffs.push({ before: s.trim(), after: bestText.trim(), oldLabel: seg.label, oldScore: seg.ai_assistance_score, newScore: bestScore });
    }
    return bestText;
  }).join("");

  const after = detectAiText(out);
  const beforeMean = Math.round(meanAIScore(before) * 100);
  const afterMean = Math.round(meanAIScore(after) * 100);
  return {
    text: out,
    report: {
      beforeSignal: beforeMean,
      afterSignal: afterMean,
      delta: beforeMean - afterMean,
      rewrittenCount: diffs.length,
      diffs,
      humanSegmentsUntouched: before.segments.filter((s) => s.label === "Human").length,
      predictionBefore: before.prediction_short,
      predictionAfter: after.prediction_short,
    },
    after,
  };
}

// ----- Paraphrase (compatibilité existante) -----

// ----- Paraphrase (compatibilité existante) -----
export function paraphraseText(input: string): { out: string; swaps: number } {
  const entries = Object.entries(ESSAY_SYNONYMS);
  const pattern = new RegExp(
    "(?<![A-Za-zÀ-ÿ])(" + entries.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-zÀ-ÿ])",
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
  const out = escHtml(marked).replace(/⟦/g, "<mark>").replace(/⟧/g, "</mark>");
  return { out, swaps };
}
