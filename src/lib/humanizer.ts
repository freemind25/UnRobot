import { analyzeText } from "./textAnalysis";
import type { WriterProfile } from "./writerProfile";
import { applyProfile } from "./writerProfile";
import { createSeededRng, randomSeed, type Rng } from "./rng";

export type HumanizeIntensity = "light" | "moderate" | "aggressive";
export type HumanizeMode = "naturel" | "professionnel" | "academique" | "expert" | "personnel" | "persona";

export interface ChangeLog {
  type: string;
  original: string;
  replacement: string;
  reason: string;
}

export interface HumanizeOptions {
  intensity?: HumanizeIntensity;
  mode?: HumanizeMode;
  /**
   * Graine du générateur pseudo-aléatoire (décision D4).
   * Omise = variété conservée d'un appel à l'autre (comportement historique).
   * Fixée = sortie strictement reproductible (tests, replay, A/B) et
   * invariant de monotonie des intensités garanti (cf. rewritePass).
   */
  seed?: number;
  /**
   * Variation explicite de l'opération (décision D5).
   * La graine étant dérivée du texte, du mode et de la variation (jamais de
   * l'intensité, cf. `deriveHumanizeSeed`), incrémenter `variation` produit
   * une autre variante reproductible de la même entrée (action « Varier »).
   * 0 = variante de référence.
   */
  variation?: number;
  /** Boucle "humanize until natural" : score IA cible (0-100). undefined = un seul passage. */
  targetScore?: number;
  /** Sécurité de la boucle. */
  maxPasses?: number;
  /** Profil stylistique optionnel à appliquer (réécriture selon le style de l'utilisateur). */
  profile?: WriterProfile | null;
}

export interface HumanizeStats {
  humanizedText: string;
  modificationsCount: number;
  changeLog: ChangeLog[];
  passes: number;
  scoreBefore: number;
  scoreAfter: number;
  mode: HumanizeMode;
  intensity: HumanizeIntensity;
  /** Telemetry from plume-humaine-v2 integration */
  zipPyEntropy: number;           // LZW compression entropy 0-100
  humanScoreTriColor: 'ia' | 'hybride' | 'humain';  // Tri-color gauge IA/Hybride/Humain
  semanticFidelity: number;     // Cosine TF-IDF fidelity 0-100
  wordDelta: number;            // Exact word count delta after humanization
  fiveGramBreakage: number;     // 5-gram breakage count (k=5, w=4)
}

interface Rule {
  type: string;
  reason: string;
  regex: RegExp;
  /** chaîne de remplacement ou liste (choisie aléatoirement) ou fonction */
  to: string | string[] | ((m: string, ...groups: string[]) => string);
  /** intensité minimale requise pour appliquer la règle */
  minIntensity?: HumanizeIntensity;
  /** modes pour lesquels la règle s'applique (par défaut : tous) */
  modes?: HumanizeMode[];
}

const INTENSITY_RANK: Record<HumanizeIntensity, number> = {
  light: 1,
  moderate: 2,
  aggressive: 3,
};

/**
 * RNG actif du passage en cours. rewritePass l'installe puis le restaure :
 * le JS est mono-thread et rewritePass est synchrone, ce compartiment est
 * donc sûr. Il évite de threaded le rng à travers l'interface Rule.to
 * (les fonctions `to` reçoivent toujours (match, ...groups)).
 */
let activeRng: Rng = createSeededRng(randomSeed());

const pick = (arr: string[]) => arr[Math.floor(activeRng() * arr.length)];

/**
 * Règles de réécriture locales (FR + EN). Chaque règle cible un tic d'IA.
 * Les variantes par mode permettent d'ajuster le registre.
 */
/**
 * Gérondifs superficiels → verbe conjugué. La proposition est conservée et
 * rattachée par « qui » (apposition) ou « ce qui » (proposition détachée) :
 * la supprimer laissait un fragment nominal (« Son engagement, ») qui perdait
 * le lien logique de la phrase.
 */
const GERONDIF_VERBES: Record<string, string> = {
  soulignant: "souligne",
  "mettant en évidence": "met en évidence",
  "mettant en avant": "met en avant",
  reflétant: "reflète",
  symbolisant: "symbolise",
  illustrant: "illustre",
};

/**
 * Participes présents d'emphase → verbe conjugué. Même logique que les
 * gérondifs : la proposition est conservée (sinon la phrase se réduit à un
 * fragment sans prédicat, « Un événement. »).
 */
const PARTICIPE_VERBES: Record<string, string> = {
  "marquant un tournant": "marque un tournant",
  "façonnant le": "façonne le",
  "ouvrant la voie à": "ouvre la voie à",
  "contribuant à": "contribue à",
};

const RULES: Rule[] = [
  // ── MOTIFS DE CONTENU (skill #1-7) ───────────────────────────────

  // #1 Emphase artificielle
  {
    type: "emphase",
    reason: "Remplacement d'une formule d'emphase artificielle (#1)",
    // Le verbe est conservé : supprimer toute la fin de phrase laissait un
    // sujet orphelin (« Cette technologie. ») et perdait le complément.
    regex: /\b(joue un rôle (vital|significatif|crucial|déterminant))\b/gi,
    to: "intervient",
    minIntensity: "light",
  },
  {
    type: "emphase",
    reason: "Reconjugaison d'un participe en apposition (#1)",
    regex: /\s*,\s*(marquant un tournant|façonnant le|ouvrant la voie à|contribuant à)\s+([^,.]*?)\s*,/gi,
    to: (m, participe, complement) =>
      `, qui ${PARTICIPE_VERBES[participe.toLowerCase()] ?? participe} ${complement.trim()},`,
    minIntensity: "light",
  },
  {
    type: "emphase",
    reason: "Reconjugaison d'un participe détaché en fin de proposition (#1)",
    regex: /\s*,\s*(marquant un tournant|façonnant le|ouvrant la voie à|contribuant à)\s+([^.,]+)([.]|$)/gi,
    to: (m, participe, complement, ponctuation) =>
      `, ce qui ${PARTICIPE_VERBES[participe.toLowerCase()] ?? participe} ${complement.trim()}${ponctuation}`,
    minIntensity: "light",
  },
  {
    type: "emphase",
    reason: "Reconjugaison d'un participe épithète (#1)",
    regex: /\b(marquant un tournant|façonnant le|ouvrant la voie à|contribuant à)\s+([^,.]*?)([.]|$)/gi,
    to: (m, participe, complement, ponctuation) =>
      `${PARTICIPE_VERBES[participe.toLowerCase()] ?? participe} ${complement.trim()}${ponctuation}`,
    minIntensity: "light",
  },

  // #2 Notoriété
  {
    type: "notoriete",
    reason: "Remplacement d'une affirmation de notoriété sans source (#2)",
    // Le verbe est conservé : supprimer la proposition laissait « Cette
    // entreprise,. » (virgule orpheline, sujet sans prédicat).
    regex: /\b(elle|il) maintien(?:t|ent)? une présence active sur les réseaux sociaux\b/gi,
    to: (m, subj) =>
      `${subj} est ${subj.toLowerCase() === "elle" ? "présente" : "présent"} sur les réseaux sociaux`,
    minIntensity: "moderate",
  },

  // #3 Gérondifs superficiels
  {
    type: "gerondif",
    reason: "Reconjugaison d'un gérondif en apposition (#3)",
    regex: /\s*,\s*(soulignant|mettant en (?:évidence|avant)|reflétant|symbolisant|illustrant)\s+([^,.]*?)\s*,/gi,
    to: (m, gerondif, complement) =>
      `, qui ${GERONDIF_VERBES[gerondif.toLowerCase()] ?? gerondif} ${complement.trim()},`,
    minIntensity: "light",
  },
  {
    type: "gerondif",
    reason: "Reconjugaison d'un gérondif détaché en fin de proposition (#3)",
    regex: /\s*,\s*(soulignant|mettant en (?:évidence|avant)|reflétant|symbolisant|illustrant)\s+([^.,]+)([.]|$)/gi,
    to: (m, gerondif, complement, ponctuation) =>
      `, ce qui ${GERONDIF_VERBES[gerondif.toLowerCase()] ?? gerondif} ${complement.trim()}${ponctuation}`,
    minIntensity: "light",
  },

  // #4 Langage promotionnel
  {
    type: "promo",
    reason: "Suppression d'un qualificatif promotionnel (#4)",
    regex: /\b(vibrant|somptueux|à couper le souffle|incontournable)\b/gi,
    to: ["reconnu", "connu", "célèbre", "apprécié"],
    minIntensity: "light",
  },
  {
    type: "promo",
    reason: "Suppression « illustre parfaitement » (#4)",
    regex: /\billustre parfaitement /gi,
    to: "montre ",
    minIntensity: "light",
  },

  // #5 Attributions vagues
  {
    type: "attribution",
    reason: "Remplacement d'une attribution vague par une formulation plus honnête (#5)",
    regex: /\b(des experts estiment|des observateurs ont relevé|des rapports sectoriels|plusieurs sources)\b/gi,
    // Le remplacement doit conserver un verbe : « selon des travaux récents »
    // laissait « selon des travaux récents que cette méthode… », sans principal
    // (AUD-LING-001). « des travaux récents indiquent que… » reste grammatical.
    to: "des travaux récents indiquent",
    minIntensity: "moderate",
  },

  // #6 Section « Défis et perspectives »
  {
    type: "squelette",
    reason: "Suppression d'une section stéréotypée « défis » (#6)",
    regex: /Malgré (ces défis|son|sa|les)\s+\w+[^.]*(?:prospérer|croître|poursuivre)/gi,
    to: "",
    minIntensity: "light",
  },

  // ── MOTIFS DE LANGUE (#8-15) ──────────────────────────────────────

  // #8 Équilibre forcé
  {
    type: "equilibre",
    reason: "Suppression de la fausse symétrie « d'un côté... de l'autre » (#8)",
    regex: /\bD'un côté[^.]+,\s*de l'autre côté[^.]*\./gi,
    to: (m) => {
      const parts = m.split(/de l'autre côté/i);
      return parts[1] ? parts[1].trim().replace(/^\s*,\s*/, "") : m;
    },
    minIntensity: "moderate",
  },

  // #9 Vocabulaire typique IA
  {
    type: "vocab-ia",
    reason: "Remplacement d'un mot typique IA (#9)",
    // La virgule existante est absorbée, sinon « Par ailleurs, » donne « En plus,, ».
    regex: /\bpar ailleurs\b,?\s*/gi,
    to: ["En plus, ", "Aussi, ", "De plus, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "vocab-ia",
    reason: "Suppression « renforcer » (#9)",
    regex: /\brenforcer\b/gi,
    to: ["améliorer", "consolider", "soutenir"],
    minIntensity: "moderate",
  },
  {
    type: "vocab-ia",
    reason: "Suppression « favoriser » (#9)",
    regex: /\bfavoriser\b/gi,
    to: ["aider", "permettre", "encourager"],
    minIntensity: "moderate",
  },
  {
    type: "vocab-ia",
    reason: "Suppression « pérenne » (#9)",
    regex: /\bpérenn(?:e|es)\b/gi,
    to: "durable",
    minIntensity: "light",
  },

  // #10 Vocabulaire soutenu
  {
    type: "soutenu",
    reason: "Remplacement d'une tournure soutenue par un mot simple (#10)",
    regex: /\bs'avérer nécessaire\b/gi,
    to: ["faut", "il faut"],
    minIntensity: "light",
  },
  {
    type: "soutenu",
    reason: "Remplacement d'une tournure soutenue (#10)",
    regex: /\bs'efforcer de\b/gi,
    to: "essayer de",
    minIntensity: "light",
  },
  {
    type: "soutenu",
    reason: "Remplacement d'une tournure soutenue (#10)",
    regex: /\bpréalablement à\b/gi,
    to: "avant",
    minIntensity: "light",
  },
  {
    type: "soutenu",
    reason: "Remplacement d'une tournure soutenue (#10)",
    regex: /\bpostérieurement à\b/gi,
    to: "après",
    minIntensity: "light",
  },
  {
    type: "soutenu",
    reason: "Remplacement d'une tournure soutenue (#10)",
    regex: /\bà proximité immédiate de\b/gi,
    to: "près de",
    minIntensity: "light",
  },

  // #11 Contournement de « être »
  {
    type: "etre",
    reason: "Remplacement de « se présente comme » par « est » (#11)",
    regex: /\bse présente comme\b/gi,
    to: "est",
    minIntensity: "light",
  },
  {
    type: "etre",
    reason: "Remplacement de « constitue un(e) » par « est un(e) » (#11)",
    regex: /\bconstitue (un|une)\b/gi,
    to: (m) => `est ${m.split(" ").pop()}`,
    minIntensity: "light",
  },

  // #12 Parallélisme négatif
  {
    type: "parallele",
    reason: "Suppression du parallélisme négatif (#12)",
    regex: /\bIl ne s'agit pas (seulement|juste) de\s+[^,.\-–—]+?\s*[-–—,]\s*(c'est|il s'agit)/gi,
    to: (m) => {
      const after = m.match(/[-–—,]\s*(?:c'est|il s'agit)\s+(.+)/i);
      return after ? after[1].trim() : m;
    },
    minIntensity: "light",
  },

  // #26 Locutions de remplissage
  {
    type: "remplissage",
    reason: "Suppression d'une locution de remplissage (#26)",
    regex: /\bAfin d'atteindre cet objectif\b/gi,
    to: "Pour y arriver",
    minIntensity: "light",
  },
  {
    type: "remplissage",
    reason: "Suppression d'une locution de remplissage (#26)",
    regex: /\bÀ l'heure actuelle\b/gi,
    to: "Maintenant",
    minIntensity: "light",
  },
  {
    type: "remplissage",
    reason: "Suppression d'une locution de remplissage (#26)",
    regex: /\bDans l'éventualité où\b/gi,
    to: "Si",
    minIntensity: "light",
  },
  {
    type: "remplissage",
    reason: "Suppression d'une locution de remplissage (#26)",
    regex: /\bil convient de noter que\b/gi,
    to: "",
    minIntensity: "light",
    modes: ["professionnel", "expert", "academique"],
  },
  {
    type: "remplissage",
    reason: "Suppression d'une locution de remplissage (#26)",
    regex: /\bil est (important|essentiel) de (souligner|noter|retenir) que?\s*/gi,
    to: "",
    minIntensity: "light",
    modes: ["professionnel", "expert", "academique"],
  },
  {
    type: "remplissage",
    reason: "Suppression « au cœur/sein du sujet » (#26)",
    regex: /\bAu (cœur|sein) du sujet\b/gi,
    to: "",
    minIntensity: "light",
  },

  // #27 Atténuation excessive
  {
    type: "attenuation",
    reason: "Réduction de l'atténuation excessive (#27)",
    regex: /\b(potentiellement\s+avancer que|pourrait\s+éventuellement)\b/gi,
    to: "pourrait",
    minIntensity: "moderate",
  },
  {
    type: "attenuation",
    reason: "Réduction de l'atténuation excessive (#27)",
    regex: /\bon pourrait (potentiellement\s+)?penser que\b/gi,
    to: "on pense que",
    minIntensity: "moderate",
  },

  // #28 Conclusion générique
  {
    type: "conclusion",
    reason: "Suppression d'une conclusion générique (#28)",
    regex: /\bL'avenir s'annonce (radieux|prometteur)\b[^.]*\./gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "conclusion",
    reason: "Suppression d'une conclusion générique (#28)",
    regex: /\bDes temps passionnants nous attendent\b[^.]*\./gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "conclusion",
    reason: "Suppression d'une conclusion générique (#28)",
    regex: /\bpoursuit (sa|son) chemin vers l'excellence\b[^.]*\./gi,
    to: "",
    minIntensity: "light",
  },

  // #29 Traits d'union abusifs
  {
    type: "traits-union",
    reason: "Correction d'un mot composé mal hyphéné (#29)",
    regex: /\bmulti-fonctionnel(le)?\b/gi,
    to: (m) => m.includes("le") ? "pluridisciplinaire" : "pluridisciplinaire",
    minIntensity: "light",
  },
  {
    type: "traits-union",
    reason: "Correction d'un mot composé mal hyphéné (#29)",
    regex: /\ben temps-réel\b/gi,
    to: "en temps réel",
    minIntensity: "light",
  },
  {
    type: "traits-union",
    reason: "Correction d'un mot composé mal hyphéné (#29)",
    regex: /\bà long-terme\b/gi,
    to: "à long terme",
    minIntensity: "light",
  },
  {
    type: "traits-union",
    reason: "Correction d'un mot composé mal hyphéné (#29)",
    regex: /\bde bout-en-bout\b/gi,
    to: "de bout en bout",
    minIntensity: "light",
  },
  {
    type: "traits-union",
    reason: "Correction d'un mot composé mal hyphéné (#29)",
    regex: /\bhaute-qualité\b/gi,
    to: "haute qualité",
    minIntensity: "light",
  },

  // ── MOTIFS DE COMMUNICATION (#23-25) ──────────────────────────────

  // #23 Artefacts de chatbot
  {
    type: "chatbot",
    reason: "Suppression d'un artefact de conversation chatbot (#23)",
    regex: /\bJ'?espère que (ça|cela) (vous )?aide\s*!?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "chatbot",
    reason: "Suppression d'un artefact de conversation chatbot (#23)",
    regex: /\bN'?hésitez pas (à me (le faire savoir|dire)|à me contacter)\s*!?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "chatbot",
    reason: "Suppression d'un artefact de conversation chatbot (#23)",
    regex: /\b(Voici (un|une)\s)/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "chatbot",
    reason: "Suppression « bien sûr ! » (#23)",
    regex: /\bBien sûr\s*!?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "chatbot",
    reason: "Suppression « certainement ! » (#23)",
    regex: /\bCertainement\s*!?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "chatbot",
    reason: "Suppression « vous avez tout à fait raison » (#23)",
    regex: /\bVous avez tout à fait raison[^.]*\.\s*/gi,
    to: "",
    minIntensity: "light",
  },

  // #24 Avertissements temporels
  {
    type: "temporel",
    reason: "Suppression d'un avertissement temporel de l'IA (#24)",
    regex: /\b(?:À|à) la date de\s+[^.]*\.\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "temporel",
    reason: "Suppression d'un avertissement temporel de l'IA (#24)",
    regex: /\bLes informations (spécifiques|disponibles) sont (limitées|rares)[^.]*\.\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "temporel",
    reason: "Suppression d'un avertissement temporel de l'IA (#24)",
    regex: /\bD'après les informations disponibles[^.]*\.\s*/gi,
    to: "",
    minIntensity: "light",
  },

  // #25 Ton servile
  {
    type: "servile",
    reason: "Suppression d'une flatterie servile (#25)",
    regex: /\bExcellente question\s*!?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "servile",
    reason: "Suppression d'une flatterie servile (#25)",
    regex: /\bVous avez (tout à fait )?raison (de dire que|de souligner que)\s*/gi,
    to: "",
    minIntensity: "light",
  },

  // ── RÈGLES EXISTANTES (conservées) ────────────────────────────────

  {
    type: "ouverture",
    reason: "Suppression d'une ouverture générique d'IA",
    regex: /\b(in today's fast-paced world|in the ever-evolving world of [\w\s]+|dans un monde en constante évolution|à l'ère du numérique),?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "rhetorique",
    reason: "Suppression d'une phrase rhétorique interdite",
    regex: /\b(let that sink in|here's the thing|let's be honest|at the end of the day|the secret\??|the best part\??|soyons honnêtes|au final)[.:!]?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  {
    type: "correlatif",
    reason: "Réécriture de la construction corrélative « pas juste... mais »",
    // « isn't just about X - it's about Y » → « is about X and Y ».
    // L'ancienne réécriture gardait le « about » d'origine et en ajoutait un
    // second : « is about about X and about Y » (AUD-LING-001). Le « about »
    // est désormais absorbé des deux côtés, et l'auxiliaire est réaccordé.
    regex: /\b(isn't|aren't|wasn't|weren't)\s+just\s+(?:about\s+)?([^,.\-–—]+?)\s*[-–—,]\s*(?:it's|they're|it was|they were|it is|they are)\s+(?:about\s+)?([^,.!?]+)/gi,
    to: (_m, aux, left, right) => {
      const be: Record<string, string> = {
        "isn't": "is",
        "aren't": "are",
        "wasn't": "was",
        "weren't": "were",
      };
      return `${be[aux.toLowerCase()] ?? "is"} about ${left.trim()} and ${right.trim()}`;
    },
    minIntensity: "light",
  },
  {
    type: "hesitation",
    reason: "Suppression d'un atténuateur inutile",
    regex: /\b(perhaps|possibly|peut-être|sans doute)\s+/gi,
    to: "",
    minIntensity: "light",
    modes: ["naturel", "professionnel", "expert", "personnel"],
  },
  {
    type: "adoucisseur",
    reason: "Suppression d'un adoucisseur (« just » / « en fait »)",
    regex: /\b(just|actually|en fait|tout simplement)\s+/gi,
    to: "",
    minIntensity: "moderate",
  },

  // Jargon corporate
  {
    type: "jargon",
    reason: "Remplacement de jargon corporate par un mot concret",
    regex: /\bleveraging\b/gi,
    to: "using",
    minIntensity: "moderate",
  },
  {
    type: "jargon",
    reason: "Remplacement de jargon corporate par un mot concret",
    regex: /\boptimize engagement metrics\b/gi,
    to: "get people paying attention",
    minIntensity: "moderate",
  },

  // Transitions
  {
    type: "transition",
    reason: "Variation d'une transition mécanique",
    regex: /\bEn effet,\s*/gi,
    to: ["D'ailleurs, ", "En fait, ", "À vrai dire, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "transition",
    reason: "Variation d'une transition mécanique",
    regex: /\bCependant,\s*/gi,
    to: ["Mais ", "Par contre, ", "Pourtant, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "transition",
    reason: "Variation d'une transition mécanique",
    regex: /\bDe plus,\s*/gi,
    to: ["Aussi, ", "Et puis, ", "En plus, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },

  // Mode personnel : oralité
  {
    type: "oralite",
    reason: "Ajout d'une marque d'oralité (mode personnel)",
    regex: /\bIl est important de\b/gi,
    to: ["Franchement, il faut", "Honnêtement, il faut"],
    minIntensity: "moderate",
    modes: ["personnel"],
  },

  // Mode professionnel / expert : concision
  {
    type: "concision",
    reason: "Suppression d'une formule passe-partout (registre pro)",
    regex: /\b(il convient de noter que|il est essentiel de noter que|it is important to note that)\s*/gi,
    to: "",
    minIntensity: "light",
    modes: ["professionnel", "expert", "academique"],
  },

  // #16 Tirets cadratins abusifs
  {
    type: "tirets",
    reason: "Remplacement du deuxième tiret cadratin par une virgule (#16)",
    // La virgule déjà présente avant le tiret est absorbée. Le lookbehind
    // évite de toucher un tiret en début de phrase (« Il avance. — Enfin »).
    regex: /(?<=[^\s.!?…])\s*,?\s*—\s*/g,
    to: ", ",
    minIntensity: "aggressive",
  },

  // #30 Aggressive: Suppress 'en fait' intensifier (already light-level in some modes,
  // but as aggressive it applies to ALL modes and ALL occurrences)
  {
    type: "attenuation-renforce",
    reason: "Suppression renforcée d'intensificateurs IA (niveau agressif)",
    regex: /\b(en\s+fait|de\s+facto)\b\s*/gi,
    to: "",
    minIntensity: "aggressive",
  },

  // #31 Aggressive: 'Il est important de' → direct formulation (all modes)
  {
    type: "persona-fr-casual",
    reason: "Formulation directe à niveau agressif (tous modes)",
    regex: /\bil\s+est\s+important\s+de\s/gi,
    to: ["il faut ", "cela nécessite ", "il importe de "],
    minIntensity: "aggressive",
  },

  // #32 Aggressive: 'Il convient de noter que' → suppression (all modes)
  {
    type: "remplissage",
    reason: "Suppression d'un connecteur IA (niveau agressif, tous modes)",
    regex: /\bil\s+convient\s+de\s+noter\s+que\s*/gi,
    to: "",
    minIntensity: "aggressive",
  },

  // #33 Aggressive: 'En effet' → 'À vrai dire' (varies per application)
  {
    type: "transition",
    reason: "Variation d'une transition mécanique (niveau agressif)",
    regex: /\bEn\s+effet,\s*/gi,
    to: ["À vrai dire, ", "En fait, ", "D'ailleurs, "],
    minIntensity: "aggressive",
  },

  // #20 Émojis décoratifs
  {
    type: "emoji",
    reason: "Suppression des émojis décoratifs (#20)",
    regex: /(?:^|\n|\s)[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]\s*/gu,
    to: "",
    minIntensity: "light",
  },

  // #19 Title Case
  {
    type: "titlecase",
    reason: "Correction du Title Case en français (#19)",
    regex: /(##?\s+)([A-ZÀÂÉÈÊÏÔÙÛÜŒ][a-zàâéèêëîïôöùûüçÿ]+)\s+([A-ZÀÂÉÈÊÏÔÙÛÜŒ][a-zàâéèêëîïôöùûüçÿ]+)/g,
    to: (m, p1, w1, w2) => p1 + w1 + " " + w2.toLowerCase(),
    minIntensity: "light",
  },

  // ── ENGLISH-SPECIFIC HUMANIZER RULES ────────────────────────────

  // EN-H1: "Delve into" replacement
  {
    type: "en-overused",
    reason: "Replacing AI's #1 overused phrase \"delve into\"",
    regex: /\b(delve (?:into|deeper)|delving (?:into|deeper))\b/gi,
    to: ["explore", "examine", "look at", "dig into", "analyze"],
    minIntensity: "light",
  },
  // EN-H2: "It's worth noting" removal
  {
    type: "en-filler",
    reason: "Removing filler phrase \"it's worth noting\"",
    regex: /\b(it'?s? worth (?:noting|mentioning|pointing out))\s*,?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  // EN-H3: "Tapestry" / "symphony" metaphor removal
  {
    type: "en-metaphor",
    reason: "Replacing overblown AI metaphors",
    regex: /\b(a rich tapestry|tapestry of|a symphony of)\s+/gi,
    to: "a mix of ",
    minIntensity: "light",
  },
  // EN-H4: "A testament to" replacement
  {
    type: "en-metaphor",
    reason: "Replacing \"testament to\" with plain English",
    regex: /\b(serves?|stands?) as a testament to\b/gi,
    to: ["shows", "proves", "demonstrates"],
    minIntensity: "light",
  },
  // EN-H5: "Navigating the landscape" replacement
  {
    type: "en-jargon",
    reason: "Replacing AI's favorite metaphor for dealing with complexity",
    regex: /\bnavigat(?:e|ing) (?:the|a|our|their) (?:complexities?|landscape|terrain|world)\b/gi,
    to: ["handling", "dealing with", "managing", "tackling"],
    minIntensity: "light",
  },
  // EN-H6: "A myriad of" / "plethora of" replacement
  {
    type: "en-filler",
    reason: "Replacing fancy quantifiers with simple ones",
    regex: /\b(a myriad of|an array of|a multitude of|a plethora of)\b/gi,
    to: ["many", "various", "lots of", "dozens of"],
    minIntensity: "light",
  },
  // EN-H7: "Sheds light on" replacement
  {
    type: "en-overused",
    reason: "Replacing AI cliché \"sheds light on\"",
    regex: /\bsheds? (?:light|insight|clarity) on\b/gi,
    to: ["explains", "reveals", "shows", "clarifies"],
    minIntensity: "light",
  },
  // EN-H8: "Paramount importance" replacement
  {
    type: "en-vocab",
    reason: "Replacing overused AI word \"paramount\"",
    regex: /\bof paramount (?:importance|concern)\b/gi,
    to: ["essential", "crucial", "very important"],
    minIntensity: "light",
  },
  // EN-H9: "Foster" / "Cultivate" / "Nurture" replacement
  {
    type: "en-vocab",
    reason: "Replacing AI verbs for \"encourage\"",
    regex: /\b(fostering?|cultivating?|nurturing?)\s+/gi,
    to: ["supporting ", "building ", "growing ", "encouraging "],
    minIntensity: "moderate",
  },
  // EN-H10: "In an era where" opening removal
  {
    type: "en-opening",
    reason: "Removing cliché AI era/world opening",
    regex: /\bIn (?:an|this) (?:era|age|world|landscape) (?:where|of)[^.]*,\s*/gi,
    to: "",
    minIntensity: "light",
  },
  // EN-H11: "Transformative" / "Revolutionary" / "Groundbreaking"
  {
    type: "en-promo",
    reason: "Replacing hyperbolic adjectives",
    regex: /\b(transformative|groundbreaking|game-changing|paradigm-shift(?:ing)?)\b/gi,
    to: ["new", "important", "significant", "notable"],
    minIntensity: "moderate",
  },
  // EN-H12: "Holistic approach" / "Comprehensive solution"
  {
    type: "en-jargon",
    reason: "Replacing empty buzzwords with nothing specific",
    regex: /\b(?:a\s+)?holistic (?:approach|view|perspective|strategy)\b/gi,
    to: ["broad approach", "complete approach", "full approach"],
    minIntensity: "moderate",
  },
  // EN-H13: "Seamless" / "Seamlessly" replacement
  {
    type: "en-jargon",
    reason: "Replacing AI's favorite adjective",
    regex: /\bseamless(?:ly)?\b/gi,
    to: ["smooth", "easy", "integrated"],
    minIntensity: "moderate",
  },
  // EN-H14: "Demystify" / "Unpack" replacement
  {
    type: "en-overused",
    reason: "Removing meta-verbs that announce explanations",
    regex: /\b(demystif(?:y|ying)|unpack(?:ing|s)?)\s+/gi,
    to: "",
    minIntensity: "light",
  },
  // EN-H15: "It goes without saying" / "Needless to say" removal
  {
    type: "en-filler",
    reason: "Removing contradictory filler phrases",
    regex: /\b(it goes without saying|needless to say|as one might expect|it stands to reason),?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  // EN-H16: "Paving the way" replacement
  {
    type: "en-metaphor",
    reason: "Replacing AI's go-to progress metaphor",
    regex: /\bpaving? the way (?:for|forward|to)\b/gi,
    to: ["leading to", "making possible", "enabling"],
    minIntensity: "light",
  },
  // EN-H17: "In conclusion" / "To sum up" removal
  {
    type: "en-ending",
    reason: "Removing AI's formal conclusion announcements",
    regex: /\b(in conclusion|to sum up|to summarize|wrapping up|bringing it all together|as we've (?:seen|explored|discussed)),?\s*/gi,
    to: "",
    minIntensity: "light",
  },
  // EN-H18: "In essence" / "At its core" / "Fundamentally" removal
  {
    type: "en-filler",
    reason: "Removing empty intensifier prefices",
    regex: /\b(in essence|at its (?:core|heart)|fundamentally)\s*,?\s*/gi,
    to: "",
    minIntensity: "moderate",
  },
  // EN-H19: "Key takeaway" replacement
  {
    type: "en-jargon",
    reason: "Replacing corporate speak",
    regex: /\b(?:the )?(?:main|primary|key) takeaway(?:s)?\b/gi,
    to: ["main points", "important points", "key points"],
    minIntensity: "light",
  },
  // EN-H20: "Leverage" / "Utilize" replacement
  {
    type: "en-jargon",
    reason: "Replacing fancy words for \"use\"",
    regex: /\b(leverage|utilize|utilise)\b/gi,
    to: ["use", "apply", "work with"],
    minIntensity: "light",
  },
  // EN-H21: "Not only... but also" simplification
  {
    type: "en-structure",
    reason: "Simplifying overused correlative conjunction",
    regex: /\bnot only\s+(.{5,50}?)\s+but\s+(also\s+|even\s+)(.{5,50}?)([.,]|$)/gi,
    to: (m, p1, _p2, p3, p4) => `${p1.trim()}. Also, ${p3.trim()}${p4}`,
    minIntensity: "moderate",
  },
  // EN-H22: "Robust" / "Scalable" replacement
  {
    type: "en-jargon",
    reason: "Replacing tech buzzwords in non-tech contexts",
    regex: /\b(robust|scalable|extensible)\b/gi,
    to: ["strong", "reliable", "flexible"],
    minIntensity: "light",
  },
  // EN-H23: "Drive innovation/growth/engagement" replacement
  {
    type: "en-jargon",
    reason: "Replacing overused AI causative verb pattern",
    regex: /\bdriv(?:e|es|en|ing)\s+(innovation|growth|engagement|success|results|change|value|adoption|efficiency|impact)\b/gi,
    to: (m) => {
      const noun = m.replace(/^driv\w*\s+/i, "");
      const replacements: Record<string, string> = {
        innovation: "spur innovation",
        growth: "fuel growth",
        engagement: "boost engagement",
        success: "lead to success",
        results: "produce results",
        change: "create change",
        value: "deliver value",
        adoption: "encourage adoption",
        efficiency: "improve efficiency",
        impact: "make an impact",
      };
      return replacements[noun] || m;
    },
    minIntensity: "moderate",
  },
  // EN-H24: "In this space/realm" replacement
  {
    type: "en-jargon",
    reason: "Replacing vague spatial metaphors with concrete field names",
    regex: /\bin (?:this|the|that) (?:space|realm)\b/gi,
    to: ["in this field", "in this area", "in this industry"],
    minIntensity: "light",
  },
  // EN-H25: "Elevate" replacement
  {
    type: "en-jargon",
    reason: "Replacing fancy AI verb for \"improve\"",
    regex: /\belevat(?:e|es|ed|ing)\s/gi,
    to: ["improve ", "enhance ", "upgrade "],
    minIntensity: "moderate",
  },
  // EN-H26: "Stark contrast/reminder" replacement
  {
    type: "en-overused",
    reason: "Replacing AI's favorite intensifier",
    regex: /\bstark (?:contrast|reminder|difference|reality)\b/gi,
    to: (m) => m.replace("stark ", ""),
    minIntensity: "light",
  },
  // EN-H27: "Resonate" / "Strikes a chord" replacement
  {
    type: "en-metaphor",
    reason: "Replacing emotional AI metaphors",
    regex: /\b(resonat(?:es?|ing)|strikes? a chord (?:with)?)\b/gi,
    to: ["appeals to", "connects with", "matters to"],
    minIntensity: "light",
  },
  // EN-H28: "Charting a course" replacement
  {
    type: "en-metaphor",
    reason: "Replacing AI's course/path metaphor",
    regex: /\bcharting? (?:a|its|the) (?:course|path|way)\b/gi,
    to: ["planning", "setting a direction for", "mapping out"],
    minIntensity: "light",
  },
  // EN-H29: "Embody" replacement
  {
    type: "en-metaphor",
    reason: "Replacing profound-sounding AI verb",
    regex: /\bembod(?:y|ies|ied|ying)\b/gi,
    to: ["represent", "show", "express", "demonstrate"],
    minIntensity: "light",
  },

  // ── MODULE PERSONA (Turing Test Insights — Jones & Bergen 2025) ────

  // Persona: inject controlled informality and human personality traits.
  // Based on the PERSONA prompt that achieved 73% human-judged rate.

  // P1: Shorten overly long sentences by splitting at weak points (persona mode)
  {
    type: "persona-split",
    reason: "Découpage d'une phrase longue en deux phrases courtes (persona #P1)",
    regex: /([.!?])\s+([A-ZÀÂÉÈÊÏÔÙÛÜŒ][a-zàâéèêëîïôöùûüçÿæœ]{20,60},\s+)([A-ZÀÂÉÈÊÏÔÙÛÜŒ])/g,
    to: (m, _p, mid, after) => `${mid.charAt(0).toUpperCase() + mid.slice(1)}${after}`,
    minIntensity: "aggressive",
    modes: ["persona"],
  },

  // P2: Add hedging markers (humans express uncertainty)
  {
    type: "persona-hedge",
    reason: "Ajout d'un marqueur d'incertitude (persona #P2)",
    regex: /\b(?:Il|Elle|C')?\s*est\s+(certain|vrai|sûr|évident|clair)\s+que\s/gi,
    to: ["je pense que ", "en gros, ", "j'ai l'impression que ", "à vue de nez, "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P3: Add dry humor / personality
  {
    type: "persona-humor",
    reason: "Ajout d'un ton sec/personnel (persona #P3)",
    regex: /\b(?:Il|Elle|C')?\s*est\s+(?:intéressant|important|notable)\s+de\s+(?:noter|souligner|constater)\s+que\s/gi,
    to: () => {
      const options = ["Le truc amusant c'est que ", "Ce qui est pas mal, c'est que ", "Bon, faut admettre que "];
      return pick(options);
    },
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P4: Add casual opinion markers
  {
    type: "persona-opinion",
    reason: "Ajout d'une marque d'opinion personnelle (persona #P4)",
    regex: /\ben effet,\s*/gi,
    to: ["en vrai, ", "franchement, ", "pour moi, "],
    minIntensity: "light",
    modes: ["persona"],
  },

  // P5: EN — Add hedging/informality
  {
    type: "persona-en-hedge",
    reason: "Adding hedging marker (persona #P5-EN)",
    regex: /\b(it is (?:clear|obvious|evident) that)\b/gi,
    to: ["I think ", "from what I can tell, ", "I'd say "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P6: EN — Casual opinion insertion
  {
    type: "persona-en-opinion",
    reason: "Adding casual opinion (persona #P6-EN)",
    regex: /\b(Furthermore|Moreover|Additionally),\s*/gi,
    to: ["Also, ", "Plus, ", "And tbh, "],
    minIntensity: "light",
    modes: ["persona"],
  },

  // P7: EN — Dry humor marker
  {
    type: "persona-en-humor",
    reason: "Adding dry humor (persona #P7-EN)",
    regex: /\bIt (?:is worth|should be) (?:noting|mentioned) that\b/gi,
    to: ["Funny thing is, ", "The thing is, ", "Here's the thing — "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P8: FR — Contractions informelles (missing apostrophes, like the paper)
  {
    type: "persona-fr-contraction",
    reason: "Contractions informelles (persona #P8-FR)",
    regex: /\bje ne\s/gi,
    to: "j'pas ",
    minIntensity: "aggressive",
    modes: ["persona"],
  },
  {
    type: "persona-fr-contraction",
    reason: "Contractions informelles (persona #P8b-FR)",
    regex: /\btu ne\s/gi,
    to: "tu ",
    minIntensity: "aggressive",
    modes: ["persona"],
  },

  // P9: FR — Add "enfin" / "bon" for casual tone
  {
    type: "persona-fr-casual",
    reason: "Ajout d'un marqueur casual (persona #P9-FR)",
    regex: /\bEn conclusion,\s*/gi,
    to: ["Bon pour finir, ", "Enfin bref, ", "Bref, "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P10: FR — "il faut" → "faut"
  {
    type: "persona-fr-drop",
    reason: "Suppression du pronom sujet (persona #P10-FR)",
    regex: /\bil faut\b/gi,
    to: "faut",
    minIntensity: "light",
    modes: ["persona"],
  },

  // P11: EN — "I do not" → "I don't" (ensure contractions exist)
  {
    type: "persona-en-contract",
    reason: "Ensuring contractions are used (persona #P11-EN)",
    regex: /\b(I|you|we|they) (do not|can not|are not|is not|have not|has not|would not|could not|should not|will not|did not)\b/gi,
    to: (m, subj, phrase) => {
      const contractions: Record<string, string> = {
        "do not": "don't", "can not": "can't", "are not": "aren't",
        "is not": "isn't", "have not": "haven't", "has not": "hasn't",
        "would not": "wouldn't", "could not": "couldn't",
        "should not": "shouldn't", "will not": "won't", "did not": "didn't",
      };
      return `${subj} ${contractions[phrase.toLowerCase()] || phrase}`;
    },
    minIntensity: "light",
    modes: ["persona"],
  },

  // P12: Counter "knowledge breadth" — add "I'm not sure about this but..."
  {
    type: "persona-uncertainty",
    reason: "Ajout d'incertitude pour simuler l'ignorance humaine (persona #P12)",
    regex: /\bIl est (?:évident|certain|indéniable|incontestable) que\b/gi,
    to: ["Je crois que ", "Si j'ai bien compris, ", "Enfin si j'me trompe pas, "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P13: FR — "il est important de" → casual recommendation
  {
    type: "persona-fr-casual",
    reason: "Recommandation dédramatisée (persona #P13-FR)",
    regex: /\bil est (?:important|nécessaire|essentiel|crucial) de?\s/gi,
    to: ["ça serait bien de ", "faudrait peut-être ", "si on pouvait ", "je dirais qu'il faut "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P14: FR — "permet de" → more casual phrasing
  {
    type: "persona-fr-casual",
    reason: "Formulation plus fluide (persona #P14-FR)",
    regex: /\bpermet (?:de|d'|aux?|la|les?|l')/gi,
    to: ["ça permet de ", "du coup on peut ", "ça fait qu'on peut ", "avec ça on peut "],
    minIntensity: "light",
    modes: ["persona"],
  },

  // P15: FR — Downgrade certainty: "nécessairement/certainement/systématiquement"
  {
    type: "persona-hedge",
    reason: "Atténuation de la certitude (persona #P15-FR)",
    regex: /\b(nécessairement|certainement|systématiquement|inévitablement|indiscutablement)\b/gi,
    to: ["probablement", "en gros", "a priori", "normalement", "en principe"],
    minIntensity: "light",
    modes: ["persona"],
  },

  // P16: FR — Add casual sentence-enders (aggressive persona)
  {
    type: "persona-fr-casual",
    reason: "Ajout d'un marqueur oral en fin de phrase (persona #P16-FR)",
    regex: /(?:c'est|c'\s*est|ce\s+est)\s+(?:un\s+point|une\s+question|un\s+sujet)\s+(?:important|central|majeur|clé)\s*\./gi,
    to: (m) => {
      const endings = [" enfin.", ", quoi.", " en gros.", " si on veut."];
      return m.replace(/\.\s*$/, pick(endings));
    },
    minIntensity: "aggressive",
    modes: ["persona"],
  },

  // P17: FR — "plusieurs/nombreux" → vague casual quantities
  {
    type: "persona-fr-casual",
    reason: "Quantités vagues (persona #P17-FR)",
    regex: /\b(?:plusieurs|nombreux|divers|diverses)\s+(?:auteurs|experts|études|chercheurs|sources)\b/gi,
    to: ["pas mal de gens", "quelques chercheurs", "certains experts", "des gens qui travaillent là-dessus"],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P18: EN — "It is crucial/essential/vital" → casual recommendation
  {
    type: "persona-en-casual",
    reason: "Casual recommendation (persona #P18-EN)",
    regex: /\bIt is (?:crucial|essential|vital|imperative|paramount) (?:to|that)\b/gi,
    to: ["It'd be good to", "We should probably", "Makes sense to", "Would be smart to"],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P19: EN — "enables/allows/facilitates + to" → casual verb (only before "to")
  {
    type: "persona-en-casual",
    reason: "Simpler verb form (persona #P19-EN)",
    regex: /\b(enable|allow|facilitate|empower)s?\s+to\b/gi,
    to: ["let you", "help you", "make it easy to", "mean you can"],
    minIntensity: "light",
    modes: ["persona"],
  },

  // P20: EN — "numerous/various/multiple" → vague
  {
    type: "persona-en-casual",
    reason: "Vague quantities (persona #P20-EN)",
    regex: /\b(?:numerous|various|multiple|several)\s+(?:studies|experts|researchers|sources|approaches)\b/gi,
    to: ["a bunch of studies", "some researchers", "a few experts", "quite a few approaches"],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // P21: EN — "significant/substantial/considerable" → casual adjective
  {
    type: "persona-en-casual",
    reason: "Downgraded adjective (persona #P21-EN)",
    regex: /\b(significant|substantial|considerable|remarkable|noteworthy)\s+(impact|effect|change|improvement|difference)\b/gi,
    to: (_m, _adj, noun) => {
      const opts = [`real ${noun}`, `big ${noun}`, `pretty big ${noun}`, `solid ${noun}`];
      return pick(opts);
    },
    minIntensity: "light",
    modes: ["persona"],
  },

  // P22: EN — "In conclusion/To summarize" → casual closer
  {
    type: "persona-en-casual",
    reason: "Casual conclusion (persona #P22-EN)",
    regex: /\b(?:In conclusion|To summarize|To conclude|In summary),?\s*/gi,
    to: ["So yeah, ", "Anyway, ", "Long story short — ", "At the end of the day, "],
    minIntensity: "moderate",
    modes: ["persona"],
  },

  // ── MODULE 5 : PHRASES GÉNÉRIQUES (AI_PHRASES) ─────────────────

  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bapproche innovante\b/gi,
    to: ["approche nouvelle", "nouvelle méthode", "façon de faire"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bsolution pertinente\b/gi,
    to: ["bonne solution", "réponse adaptée", "solution efficace"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\benjeux majeurs\b/gi,
    to: ["défis importants", "problèmes clés", "enjeux centraux"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bimpact significatif\b/gi,
    to: ["impact réel", "effet concret", "changements notables"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bcontexte en constante évolution\b/gi,
    to: ["contexte actuel", "environnement changeant", "situation d'aujourd'hui"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bperspectives prometteuses\b/gi,
    to: ["bonnes perspectives", "résultats encourageants", "avenir positif"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bavancée majeure\b/gi,
    to: ["progrès notable", "avancée réelle", "amélioration importante"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Remplacement d'une phrase générique IA (#5)",
    regex: /\bpotentiel considérable\b/gi,
    to: ["potentiel important", "fort potentiel", "capacité réelle"],
    minIntensity: "light",
  },
  {
    type: "generic-phrase",
    reason: "Suppression « Cette solution représente une avancée majeure » (#5)",
    regex: /\b(cette|cet|ce)\s+(solution|approche|méthode|technologie)\s+représente (une )?avancée (majeure|importante|significative)\b/gi,
    to: (m) => {
      const subj = m.match(/(cette|cet|ce)\s+(\w+)/i)?.[0] || "Ce";
      return `${subj} apporte surtout une amélioration sur`;
    },
    minIntensity: "moderate",
  },

  // ── MODULE 8 : PARAPHRASE IA — simplification ──────────────────

  {
    type: "paraphrase-simplify",
    reason: "Simplification d'une nominalisation artificielle (#8)",
    regex: /\bcontribue(?:nt)? à optimiser\b/gi,
    to: ["améliore", "permet d'améliorer", "aide à améliorer"],
    minIntensity: "light",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'une nominalisation artificielle (#8)",
    regex: /\bpermet(?:tent)? d'améliorer\b/gi,
    // « rend meilleur les résultats » / « simplifie les résultats » étaient
    // agrammaticaux ou changeaient le sens (AUD-LING-001) : seules des formes
    // transitives qui acceptent le complément d'origine sont conservées.
    to: ["améliore", "fait progresser"],
    minIntensity: "light",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'une nominalisation artificielle (#8)",
    regex: /\bvise(?:nt)? à renforcer\b/gi,
    to: ["renforce", "consolide", "soutient"],
    minIntensity: "light",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'une nominalisation artificielle (#8)",
    regex: /\bfacilite(?:nt)? la mise en œuvre\b/gi,
    to: ["facilite l'application", "simplifie la mise en place", "rend l'application plus simple"],
    minIntensity: "moderate",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'une nominalisation artificielle (#8)",
    regex: /\bla mise en (œuvre|place) de\b/gi,
    to: ["l'application de", "le déploiement de", "installer"],
    minIntensity: "moderate",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'un verbe faible + complément abstrait (#8)",
    regex: /\bcontribuer à l'amélioration de\b/gi,
    to: ["améliorer", "faire progresser"],
    minIntensity: "light",
  },
  {
    type: "paraphrase-simplify",
    reason: "Simplification d'un verbe faible + complément abstrait (#8)",
    regex: /\bavoir pour (but|objectif) de\b/gi,
    to: ["vise à", "cherche à", "doit"],
    minIntensity: "light",
  },
  {
    type: "paraphrase-simplify",
    reason: "Suppression d'une formule de reformulation inutile (#8)",
    regex: /\bautrement dit,\s*/gi,
    to: "",
    minIntensity: "moderate",
  },
  {
    type: "paraphrase-simplify",
    reason: "Suppression d'une formule de reformulation inutile (#8)",
    regex: /\ben d'autres termes,\s*/gi,
    to: "",
    minIntensity: "moderate",
  },

  // ── MODULE 3 : VARIATION STRUCTURELLE ──────────────────────────

  {
    type: "structure-enum",
    reason: "Remplacement d'un marqueur d'énumération rigide (#3)",
    regex: /\bPremi[eè]rement,?\s*/gi,
    to: ["Pour commencer, ", "D'abord, ", "Tout d'abord, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "structure-enum",
    reason: "Remplacement d'un marqueur d'énumération rigide (#3)",
    regex: /\bDeuxièmement,?\s*/gi,
    to: ["Ensuite, ", "De plus, ", "Par ailleurs, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "structure-enum",
    reason: "Remplacement d'un marqueur d'énumération rigide (#3)",
    regex: /\bTroisièmement,?\s*/gi,
    to: ["Et puis, ", "Enfin, ", "Autre chose : "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "structure-connector",
    reason: "Remplacement d'un connecteur à fort risque (#4)",
    regex: /\bEn outre,?\s*/gi,
    to: ["Aussi, ", "En plus, ", "Par ailleurs, "],
    minIntensity: "light",
    modes: ["naturel", "personnel"],
  },
  {
    type: "structure-connector",
    reason: "Suppression d'un connecteur à fort risque (#4)",
    regex: /\bIl convient de noter que\s*/gi,
    to: "",
    minIntensity: "light",
    modes: ["professionnel", "expert", "academique"],
  },

  // ── MODULE 7 : AJOUT DE CONTEXTE (humanization) ────────────────

  {
    type: "personalization-context",
    reason: "Ajout de contexte concret pour impersonnalisation (#7)",
    regex: /\b(Cette technologie|Cette méthode|Ces outils|Ces résultats)\s+(améliore|transforme|permet d'améliorer|aide)\s+(les entreprises|les organisations|les processus|les résultats)\b/gi,
    to: (m) => {
      const subj = m.match(/(Cette technologie|Cette méthode|Ces outils|Ces résultats)/i)?.[1] || "Cette méthode";
      const verb = m.match(/(améliore|transforme|permet d'améliorer|aide)/i)?.[1] || "améliore";
      const obj = m.match(/(les entreprises|les organisations|les processus|les résultats)/i)?.[1] || "les résultats";
      return `Dans ce cas précis, ${subj.toLowerCase()} ${verb} surtout ${obj}`;
    },
    minIntensity: "moderate",
    modes: ["naturel", "personnel", "professionnel"],
  },
  {
    type: "personalization-precision",
    reason: "Remplacement d'une formulation vague par une version plus précise (#7)",
    regex: /\bdes améliorations significatives\b/gi,
    to: ["des améliorations mesurables", "des progrès concrets", "des résultats tangibles"],
    minIntensity: "moderate",
  },
];

/**
 * Un seul passage de réécriture. Retourne le texte + le journal.
 *
 * Décision D4 (bug de monotonie) : deux changements structurels.
 * 1. Les règles applicables sont triées STABLEMENT par palier d'intensité
 *    (light → moderate → aggressive), l'ordre de déclaration étant conservé
 *    à l'intérieur d'un palier. Le sous-ensemble « light » est donc appliqué
 *    de façon bit-identique quelle que soit l'intensité demandée (même texte
 *    de départ + même graine) — l'invariant aggressive ≥ moderate ≥ light
 *    devient vrai PAR CONSTRUCTION au lieu de dépendre du hasard.
 * 2. Le générateur est injectable (rng) : même graine = sortie reproductible.
 *    Avant : Math.random() non seedé à 5 endroits + règles intercalées dont
 *    les draws décalaient le flux aléatoire des paliers inférieurs.
 */
export function rewritePass(
  text: string,
  intensity: HumanizeIntensity,
  mode: HumanizeMode,
  rng: Rng = createSeededRng(randomSeed()),
): { text: string; changeLog: ChangeLog[] } {
  let result = text;
  const changeLog: ChangeLog[] = [];
  const rank = INTENSITY_RANK[intensity];

  const applicable = RULES
    .filter((rule) => {
      if (rule.minIntensity && INTENSITY_RANK[rule.minIntensity] > rank) return false;
      if (rule.modes && !rule.modes.includes(mode)) return false;
      return true;
    })
    // Array.prototype.sort est stable (ES2019+) : l'ordre de déclaration
    // est préservé à l'intérieur d'un même palier.
    .sort(
      (a, b) =>
        INTENSITY_RANK[a.minIntensity ?? "light"] - INTENSITY_RANK[b.minIntensity ?? "light"],
    );

  const previousRng = activeRng;
  activeRng = rng;
  try {
    for (const rule of applicable) {
      result = result.replace(rule.regex, (match, ...groups) => {
        let replacement: string;
        if (typeof rule.to === "function") replacement = rule.to(match, ...groups);
        else if (Array.isArray(rule.to)) replacement = pick(rule.to);
        else replacement = rule.to;
        if (replacement === match) return match;
        changeLog.push({ type: rule.type, original: match.trim(), replacement: replacement.trim(), reason: rule.reason });
        return replacement;
      });
    }
  } finally {
    activeRng = previousRng;
  }

  // Nettoyage des espaces résiduels après suppressions.
  result = result.replace(/\s{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1");
  // Recapitalisation en début de phrase et après un saut de paragraphe.
  result = result.replace(/([.!?]\s+)([a-zà-ÿÀ-Ý])/g, (_m, p1, p2) => p1 + p2.toUpperCase());
  result = result.replace(/(\n\n+\s*)([a-zà-ÿÀ-Ý])/g, (_m, p1, p2) => p1 + p2.toUpperCase());
  result = result.replace(/^([a-zà-ÿÀ-Ý])/, (_m, c) => c.toUpperCase());

  return { text: result, changeLog };
}

/**
 * Télémétrie plume-humaine-v2 — calculs locaux et déterministes.
 * Chaque métrique est dérivée du texte réel : aucune valeur codée en dur.
 */

/** Découpe en mots (espaces), sans tokens fantômes pour les entrées vides. */
function tokenizeWords(text: string): string[] {
  const trimmed = text.trim();
  return trimmed.length === 0 ? [] : trimmed.split(/\s+/);
}

/**
 * Entropie de compression LZW normalisée 0-100.
 * `codes / caractères` : proche de 100 = texte peu compressible (imprévisible),
 * proche de 0 = texte très redondant. Déterministe, indépendant de la graine.
 */
function lzwEntropy(text: string): number {
  const chars = Array.from(text);
  const n = chars.length;
  if (n < 2) return 0;
  const table = new Map<string, number>();
  let nextId = 0x110000; // au-delà du dernier point de code Unicode
  let w = chars[0].codePointAt(0) as number;
  let codes = 0;
  for (let i = 1; i < n; i++) {
    const c = chars[i].codePointAt(0) as number;
    const key = `${w}:${c}`;
    const existing = table.get(key);
    if (existing !== undefined) {
      w = existing;
    } else {
      codes++;
      table.set(key, nextId++);
      w = c;
    }
  }
  codes++; // dernier motif
  return Math.max(0, Math.min(100, Math.round((codes / n) * 100)));
}

/** Fréquences de termes (mots Unicode, minuscules) pour le cosinus TF-IDF. */
function termFrequencies(text: string): Map<string, number> {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const tf = new Map<string, number>();
  for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
  return tf;
}

/**
 * Fidélité sémantique 0-100 : cosinus TF-IDF entre le texte d'entrée et le
 * texte humanisé. 100 = vocabulaire et proportions identiques.
 */
function computeSemanticFidelity(before: string, after: string): number {
  const a = termFrequencies(before);
  const b = termFrequencies(after);
  if (a.size === 0 && b.size === 0) return 100;
  const terms = new Set([...a.keys(), ...b.keys()]);
  const N = 2;
  const idf = (term: string): number => {
    const df = (a.has(term) ? 1 : 0) + (b.has(term) ? 1 : 0);
    return Math.log((N + 1) / (df + 1)) + 1;
  };
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const term of terms) {
    const weight = idf(term);
    const va = (a.get(term) ?? 0) * weight;
    const vb = (b.get(term) ?? 0) * weight;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.round(Math.max(0, Math.min(1, cosine)) * 100);
}

/**
 * Nombre de 5-grammes (k=5) du texte d'entrée absents du texte humanisé.
 * Fenêtres échantillonnées tous les w=4 mots (chevauchement d'un mot).
 */
function countFiveGramBreakage(before: string, after: string, k = 5, w = 4): number {
  const source = tokenizeWords(before).map((token) => token.toLowerCase());
  const target = tokenizeWords(after).map((token) => token.toLowerCase());
  if (source.length < k) return 0;
  const targetGrams = new Set<string>();
  for (let i = 0; i + k <= target.length; i++) {
    targetGrams.add(target.slice(i, i + k).join(" "));
  }
  const stride = Math.max(1, Math.min(w, k));
  let broken = 0;
  for (let i = 0; i + k <= source.length; i += stride) {
    if (!targetGrams.has(source.slice(i, i + k).join(" "))) broken++;
  }
  return broken;
}

/**
 * Graine déterministe d'une opération d'humanisation (décision D5).
 *
 * Même texte + même mode + même variation ⇒ même sortie, à l'octet près. La
 * graine ne dépend plus de l'horloge : c'est ce qui rend l'invariant de
 * monotonie vérifiable (et vérifié par test de propriété), et ce qui permet
 * l'action « Varier » sans perdre la reproductibilité.
 *
 * L'intensité n'entre **pas** dans la graine, volontairement. L'y inclure a
 * été testé : le sous-ensemble de règles « léger », appliqué aux paliers
 * supérieurs, tirait alors d'autres variantes que le palier léger lui-même,
 * et le test de propriété a trouvé un contre-exemple dès corpus[0]/
 * variation 0 (agressif < modéré). L'intensité ne doit choisir que le jeu de
 * règles, pas le flux aléatoire.
 *
 * FNV-1a 32 bits : rapide, sans dépendance, bien dispersé pour des chaînes
 * de texte arbitraires.
 */
export function deriveHumanizeSeed(
  text: string,
  mode: HumanizeMode,
  variation = 0,
): number {
  const input = `${mode}|${variation}|${text}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Pipeline complet : Analyse → Réécriture → Vérification → Correction (boucle).
 * 100% local, sans réseau.
 */
export function performHumanize(inputText: string, options: HumanizeOptions = {}): HumanizeStats {
  const intensity = options.intensity ?? "moderate";
  const mode = options.mode ?? "naturel";
  const maxPasses = options.maxPasses ?? 5;
  // Un seul flux RNG pour tout l'appel (toutes les passes). Graine fournie =
  // reproductibilité totale ; sinon graine dérivée de l'entrée (déterminisme),
  // `variation` permettant d'obtenir une autre variante de la même entrée.
  const rng = createSeededRng(
    options.seed ?? deriveHumanizeSeed(inputText, mode, options.variation ?? 0),
  );

  // 0. Protection LaTeX / Code (plume-humaine-v2 feature #5)
  // Verrouille strictement les formules mathématiques et blocs code avant humanisation
  let protectedText = inputText;
  // Display ($$…$$) est protégé AVANT l'inline : sinon les délimiteurs "$$"
  // sont consommés par la règle inline comme une formule vide, ce qui
  // détruit la formule display.
  // Inline ($…$) suit la convention des maths en Markdown : le contenu ne
  // commence ni ne finit par un espace, ce qui écarte les prix
  // (« $5, soit $10 ») sans exclure « $a + b$ ». Un dollar échappé (« \$ »)
  // n'ouvre ni ne ferme jamais une formule.
  const latexDisplayRegex = /(?<!\\)\$\$[\s\S]*?\$\$/g;
  const latexInlineRegex = /(?<!\\)\$(?!\$)(?!\s)[^$\n]+?(?<!\s)(?<!\\)\$/g;
  const codeBlockRegex = /\`\`\`[\s\S]*?\`\`\`/g;
  const citationsRegex = /\\cite\{[^}]+\}/g;

  // Un texte peut contenir littéralement « __LATEX_… » : un jeton fixe serait
  // alors remplacé à tort à la restauration, avant le vrai placeholder.
  // On choisit un préfixe garanti absent de l'entrée (déterministe).
  let placeholderPrefix = "__LATEX_";
  while (inputText.includes(placeholderPrefix)) {
    placeholderPrefix = "_" + placeholderPrefix;
  }

  // Enregistrer les positions protégées avec leurs remplacements
  const protectedPlaceholders = new Map<string, string>();
  let latexInlineCount = 0;
  let latexDisplayCount = 0;
  let codeBlockCount = 0;
  let citationsCount = 0;

  // Remplacer les formules display par des placeholders (avant l'inline)
  protectedText = protectedText.replace(latexDisplayRegex, (match) => {
    const placeholder = placeholderPrefix + "DISPLAY_" + (latexDisplayCount++);
    protectedPlaceholders.set(placeholder, match);
    return placeholder;
  });

  // Remplacer les formules inline par des placeholders
  protectedText = protectedText.replace(latexInlineRegex, (match) => {
    const placeholder = placeholderPrefix + "INLINE_" + (latexInlineCount++);
    protectedPlaceholders.set(placeholder, match);
    return placeholder;
  });

  // Remplacer les blocs code par des placeholders
  protectedText = protectedText.replace(codeBlockRegex, (match) => {
    const placeholder = placeholderPrefix + "CODE_BLOCK_" + (codeBlockCount++);
    protectedPlaceholders.set(placeholder, match);
    return placeholder;
  });

  // Remplacer les citations par des placeholders
  protectedText = protectedText.replace(citationsRegex, (match) => {
    const placeholder = placeholderPrefix + "CITATION_" + (citationsCount++);
    protectedPlaceholders.set(placeholder, match);
    return placeholder;
  });

  // 1. Analyse initiale
  const scoreBefore = analyzeText(protectedText).score;

  let current = protectedText;
  const changeLog: ChangeLog[] = [];
  let passes = 0;

  // Application optionnelle du profil stylistique avant la réécriture.
  if (options.profile) {
    const applied = applyProfile(current, options.profile);
    current = applied.text;
    changeLog.push(...applied.changeLog);
  }

  // 2-4. Boucle Réécriture → Vérification → Correction
  const target = options.targetScore;
  const loopLimit = target !== undefined ? maxPasses : 1;

  for (let i = 0; i < loopLimit; i++) {
    const { text, changeLog: passLog } = rewritePass(current, intensity, mode, rng);
    passes++;
    current = text;
    changeLog.push(...passLog);

    if (target === undefined) break;

    const verify = analyzeText(current).score;
    if (verify <= target) break;
    // Correction : si pas de modification ce tour, on arrête (pas de progrès possible).
    if (passLog.length === 0) break;
  }

  const scoreAfter = analyzeText(current).score;

  // Restore protected LaTeX / Code / Citations (plume-humaine-v2 feature #5)
  // Rétore le contenu préservé dans l'ordre inverse du remplacement
  const restorationOrder = [...protectedPlaceholders.entries()].reverse();
  let restoredText = current;
  for (let i = 0; i < restorationOrder.length; i++) {
    const [placeholder, original] = restorationOrder[i];
    // Remplacement via fonction : une chaîne de remplacement interprète "$"
    // ("$$" → "$", "$&" → le motif…), ce qui corromprait le LaTeX restitué.
    restoredText = restoredText.replace(placeholder, () => original);
  }

  // Score final du texte restauré : une seule analyse pour le gauge tricolore.
  const finalScore = analyzeText(restoredText).score;

  return {
    humanizedText: restoredText,
    modificationsCount: changeLog.length,
    changeLog,
    passes,
    scoreBefore,
    scoreAfter,
    mode,
    intensity,
    /** Télémétrie plume-humaine-v2 (calculée, déterministe) */
    zipPyEntropy: lzwEntropy(restoredText),
    humanScoreTriColor: finalScore < 30 ? "humain" : finalScore < 70 ? "hybride" : "ia",
    semanticFidelity: computeSemanticFidelity(inputText, restoredText),
    wordDelta: tokenizeWords(restoredText).length - tokenizeWords(inputText).length,
    fiveGramBreakage: countFiveGramBreakage(inputText, restoredText),
  };
}
