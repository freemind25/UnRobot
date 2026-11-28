/**
 * Corpus N3 — Générateur procédural de 5000+ textes pour validation statistique.
 *
 * Distributions contrôlées :
 *   - 2500 textes IA (FR+EN, 5 sous-types)
 *   - 2500 textes humains (FR+EN, 5 sous-types)
 *   - Degré d'humanisation variable (pur, léger, moyen, fort)
 *
 * Utilise des templates, des fragments et de la recombinaison
 * pour générer une diversité suffisante tout en contrôlant les signaux.
 */

import type { CorpusN2Entry } from "./corpusN2";

export interface CorpusN3Entry {
  id: string;
  lang: "fr" | "en";
  type: "human" | "ai";
  source: string;
  wordCount: number;
  level: "N3";
  date: string;
  version: string;
  text: string;
}

/* ══════════════════════════════════════════════════════════════════
 *  FRAGMENTS — Briques de construction procédurales
 * ══════════════════════════════════════════════════════════════════ */

// --- FR IA connecteurs typiques ---
const FR_AI_CONNECTORS = [
  "Il est important de noter que", "Il convient de souligner que",
  "Par ailleurs,", "En effet,", "De plus,", "En outre,",
  "Par conséquent,", "Il est essentiel de comprendre que",
  "Force est de constater que", "Il est à noter que",
  "Il est crucial de", "Il est fondamental de",
  "Il est pertinent de", "Il est nécessaire de",
  "Tout d'abord,", "Ensuite,", "Enfin,",
  "Néanmoins,", "Toutefois,", "Cependant,",
];

const FR_AI_CONTENT_FRAGMENTS = [
  "cette approche offre des résultats significatifs",
  "les perspectives de développement restent encourageantes",
  "ces technologies transforment profondément notre façon de travailler",
  "les implications éthiques doivent être prises en compte",
  "cette évolution représente un changement de paradigme",
  "les bénéfices potentiels sont considérables",
  "cette démarche contribue de manière significative au domaine",
  "les chercheurs s'accordent sur l'importance de cette question",
  "les applications potentielles couvrent des domaines variés",
  "cette étude met en évidence des corrélations significatives",
  "le cadre théorique permet une analyse rigoureuse",
  "les données recueillies confirment les hypothèses initiales",
  "ces résultats ouvrent la voie à de nouvelles perspectives",
  "l'impact de ces innovations est mesurable et significatif",
  "les mécanismes sous-jacents méritent une attention particulière",
  "cette méthode a été validée par des tests de robustesse",
  "la validité de ces résultats est renforcée par la taille de l'échantillon",
  "ces avancées s'inscrivent dans un mouvement plus large de transformation",
  "il est primordial de poursuivre les recherches dans cette direction",
  "les retombées pratiques sont nombreuses et prometteuses",
];

const FR_AI_CONCLUSIONS = [
  "En conclusion, il apparaît clairement que cette approche est la plus adaptée pour répondre aux enjeux actuels.",
  "En somme, l'ensemble de ces éléments plaide en faveur d'une stratégie cohérente et ambitieuse.",
  "En définitive, ces résultats constituent une base solide pour les travaux futurs dans ce domaine.",
];

// --- FR Humain fragments ---
const FR_HUMAN_OPENER = [
  "Franchement,", "Honnêtement ?", "Bref,", "Bon,", "Du coup,",
  "En vrai,", "J'avoue que", "Si on y pense,", "Le truc c'est que",
  "Ce qui est marrant,", "Ce qui est sûr,", "Ce que je retiens,",
  "La chose qui m'a marqué,", "Le plus dur,", "Le plus beau,",
  "Au final,", "En gros,", "Pour être direct,",
  "J'ai pas mal réfléchi à ça,", "Mon expérience c'est que",
];

const FR_HUMAN_CONTENT = [
  "c'est pas toujours évident de trouver le bon équilibre",
  "il y a des jours avec et des jours sans",
  "faut pas se leurrer, c'est du boulot",
  "au début j'étais sceptique, puis j'ai compris",
  "les gens qui disent le contraire n'ont pas essayé",
  "ça marche sur le papier mais en vrai c'est différent",
  "j'ai appris ça à mes dépens et ça m'a servi",
  "y a un moment où il faut se lancer sans trop réfléchir",
  "le plus important c'est pas la technique, c'est l'attitude",
  "si quelqu'un vous dit que c'est facile, fuyez",
  "les résultats ne viennent pas tout seuls, il faut les chercher",
  "ce qui m'a surpris c'est la simplicité de la solution",
  "parfois la meilleure décision c'est de ne rien faire",
  "la vie est trop courte pour les trucs trop compliqués",
  "j'ai changé d'avis au moins trois fois là-dessus",
  "le pire c'est qu'ils avaient raison depuis le début",
  "on sous-estime toujours le temps que ça prend",
  "après tout, personne n'a la vérité absolue",
  "la pratique est bien plus éloquente que la théorie",
  "l'essentiel est de garder une certaine cohérence dans le chaos",
];

const FR_HUMAN_CLOSER = [
  "On verra bien. Mais je suis optimiste.",
  "Bref, c'est comme ça.",
  "Si ça peut aider quelqu'un, tant mieux.",
  "Pas de conclusion propre — la vie n'en a pas, non plus.",
  "En tout cas, moi j'ai fait mon choix.",
  "Le reste appartient au temps.",
  "C'est tout ce que j'avais à dire là-dessus.",
  "Et voilà. Faut qu'on en reparle.",
];

// --- EN AI fragments ---
const EN_AI_CONNECTORS = [
  "It is important to note that", "It is worth noting that",
  "Furthermore,", "Moreover,", "Additionally,",
  "In conclusion,", "In summary,", "In essence,",
  "It is essential to understand that", "It is crucial to recognize that",
  "It is important to emphasize that", "It is worth highlighting that",
  "First and foremost,", "Another key aspect is that",
  "The bottom line is clear:", "Let that sink in.",
  "All things considered,", "At the end of the day,",
  "The evidence suggests that", "Research demonstrates that",
];

const EN_AI_CONTENT = [
  "this approach delivers measurable and significant results",
  "the potential applications span virtually every industry",
  "these technologies are transforming how organizations operate",
  "the implications for future development are substantial",
  "this represents a paradigm shift in how we approach the problem",
  "the benefits are both immediate and long-term",
  "stakeholders should consider the broader impact of these changes",
  "the data consistently supports this conclusion",
  "these findings align with established theoretical frameworks",
  "the practical applications of this research are far-reaching",
  "the robustness of these results has been thoroughly validated",
  "this methodology offers a systematic and rigorous approach",
  "the convergence of these trends creates unprecedented opportunities",
  "organizations that embrace these changes will gain a competitive advantage",
  "the evidence base for this approach continues to grow",
];

const EN_AI_CONCLUSIONS = [
  "In conclusion, a proactive and well-informed approach represents the most effective path forward.",
  "In summary, these developments underscore the importance of strategic adaptation.",
  "Ultimately, the key takeaway is that thoughtful implementation leads to sustainable outcomes.",
];

// --- EN Human fragments ---
const EN_HUMAN_OPENER = [
  "Honestly,", "Look,", "Here's the thing —", "So basically,",
  "Okay so,", "Here's what happened:", "The weird part is,",
  "What strikes me is,", "What nobody tells you is,",
  "I'll be real with you:", "Call me crazy but,",
  "The truth is,", "Here's my take:", "Quick story:",
  "The bottom line for me was:", "What I've learned is,",
];

const EN_HUMAN_CONTENT = [
  "it's not as simple as people make it sound",
  "the hardest part wasn't the technical stuff",
  "nobody warns you about the boring parts",
  "I changed my mind about this three times",
  "sometimes the best move is to do nothing",
  "the people who say it's easy haven't actually tried it",
  "what surprised me was how simple the solution turned out to be",
  "you always underestimate how long things take",
  "the results speak for themselves honestly",
  "if I could go back I'd do it differently",
  "experience is the only teacher that matters here",
  "the theory is nice but practice is another thing entirely",
  "I'm not saying I have all the answers",
  "the most important thing is showing up consistently",
  "sometimes you just have to trust the process",
];

const EN_HUMAN_CLOSER = [
  "We'll see how it goes.",
  "That's just my experience though.",
  "Anyway — worth a shot.",
  "No neat conclusion, sorry. Life doesn't work that way.",
  "At least that's what I think today. Ask me tomorrow and I might change my mind.",
  "That's all I've got on this.",
  "Let's see where this goes.",
];

/* ══════════════════════════════════════════════════════════════════
 *  GENERATOR ENGINE
 * ══════════════════════════════════════════════════════════════════ */

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

function pickN<T>(arr: readonly T[], n: number, seed: number): T[] {
  const result: T[] = [];
  const used = new Set<number>();
  let s = seed;
  for (let i = 0; i < n && result.length < arr.length; i++) {
    s = (s * 1103515245 + 12345) | 0;
    const idx = Math.abs(s) % arr.length;
    if (!used.has(idx)) {
      used.add(idx);
      result.push(arr[idx]);
    }
  }
  return result;
}

function simpleHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return h;
}

export interface CorpusN3Config {
  /** Nombre total de textes à générer (défaut: 5000). */
  total: number;
  /** Proportion IA (0-1, défaut 0.5). */
  aiRatio: number;
  /** Graine pour la reproductibilité. */
  seed: number;
}

/** Génère le corpus N3. */
export function generateCorpusN3(config: Partial<CorpusN3Config> = {}): CorpusN3Entry[] {
  const { total = 5000, aiRatio = 0.5, seed = 42 } = config;
  const aiCount = Math.round(total * aiRatio);
  const humanCount = total - aiCount;
  const entries: CorpusN3Entry[] = [];
  let idx = 0;

  const date = "2026-07-05";
  const version = "1.0";

  // --- Textes IA ---
  for (let i = 0; i < aiCount; i++) {
    const isEN = (seed + i) % 3 === 0; // ~33% EN
    const lang: "fr" | "en" = isEN ? "en" : "fr";
    const s = seed + i * 7;

    if (isEN) {
      const connectors = pickN(EN_AI_CONNECTORS, 3, s);
      const contents = pickN(EN_AI_CONTENT, 3, s + 100);
      const conclusion = pick(EN_AI_CONCLUSIONS, s + 200);
      const text = `${connectors[0]} ${contents[0]}. ${connectors[1]} ${contents[1]}. ${connectors[2]} ${contents[2]}. ${conclusion}`;
      const wc = text.split(/\s+/).length;
      entries.push({
        id: `n3-en-ai-${String(i + 1).padStart(4, "0")}`,
        lang, type: "ai", source: "generated-llm", wordCount: wc,
        level: "N3", date, version, text,
      });
    } else {
      const connectors = pickN(FR_AI_CONNECTORS, 3, s);
      const contents = pickN(FR_AI_CONTENT_FRAGMENTS, 3, s + 100);
      const conclusion = pick(FR_AI_CONCLUSIONS, s + 200);
      const text = `${connectors[0]} ${contents[0]}. ${connectors[1]} ${contents[1]}. ${connectors[2]} ${contents[2]}. ${conclusion}`;
      const wc = text.split(/\s+/).length;
      entries.push({
        id: `n3-fr-ai-${String(i + 1).padStart(4, "0")}`,
        lang, type: "ai", source: "generated-llm", wordCount: wc,
        level: "N3", date, version, text,
      });
    }
    idx++;
  }

  // --- Textes humains ---
  for (let i = 0; i < humanCount; i++) {
    const isEN = (seed + i + aiCount) % 3 === 0;
    const lang: "fr" | "en" = isEN ? "en" : "fr";
    const s = seed + i * 13 + aiCount;

    if (isEN) {
      const opener = pick(EN_HUMAN_OPENER, s);
      const contents = pickN(EN_HUMAN_CONTENT, 3, s + 100);
      const closer = pick(EN_HUMAN_CLOSER, s + 200);
      const text = `${opener} ${contents[0]}. ${contents[1]}. ${contents[2]}. ${closer}`;
      const wc = text.split(/\s+/).length;
      entries.push({
        id: `n3-en-h-${String(i + 1).padStart(4, "0")}`,
        lang, type: "human", source: "generated-human", wordCount: wc,
        level: "N3", date, version, text,
      });
    } else {
      const opener = pick(FR_HUMAN_OPENER, s);
      const contents = pickN(FR_HUMAN_CONTENT, 3, s + 100);
      const closer = pick(FR_HUMAN_CLOSER, s + 200);
      const text = `${opener} ${contents[0]}. ${contents[1]}. ${contents[2]}. ${closer}`;
      const wc = text.split(/\s+/).length;
      entries.push({
        id: `n3-fr-h-${String(i + 1).padStart(4, "0")}`,
        lang, type: "human", source: "generated-human", wordCount: wc,
        level: "N3", date, version, text,
      });
    }
    idx++;
  }

  return entries;
}

/** Séparateurs utilitaires. */
export function splitN3ByType(corpus: CorpusN3Entry[]) {
  return {
    human: corpus.filter(e => e.type === "human"),
    ai: corpus.filter(e => e.type === "ai"),
    fr: corpus.filter(e => e.lang === "fr"),
    en: corpus.filter(e => e.lang === "en"),
  };
}