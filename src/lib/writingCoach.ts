/**
 * Writing Coach — Moteur de suggestions stylistiques 100% local.
 *
 * Analyse un texte et produit des suggestions basées sur des règles
 * statistiques (pas de LLM). Compare optionnellement à une empreinte
 * de référence pour détecter les écarts de style.
 */
import { splitSentences } from "./utils";
import { WEIGHTED_CONNECTORS } from "./knowledge/phrases";

// ── Types publics ───────────────────────────────────────────────────

export interface CoachSuggestion {
  id: string;
  category: "repetition" | "diversity" | "rhythm" | "voice" | "structure" | "connectors";
  severity: "info" | "suggestion" | "recommendation";
  title: string;
  description: string;
  affectedText?: string;
  alternatives?: string[];
  frequency?: number;
  impact?: "low" | "medium" | "high";
}

export interface CoachReport {
  suggestions: CoachSuggestion[];
  summary: {
    total: number;
    byCategory: Record<string, number>;
    bySeverity: Record<string, number>;
    overallScore: number;
  };
}

// ── Helpers ─────────────────────────────────────────────────────────

function words(text: string): string[] {
  return (text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç']+\b/gi) || []);
}

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 1;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

// ── French past participles commonly used with "est" ────────────────

const FR_PAST_PARTICIPLES = new Set([
  "utilisé", "considéré", "souvent", "important", "nécessaire",
  "possible", "difficile", "utile", "essentiel", "évident",
  "clair", "certain", "probable", "connu", "connue", "établi",
  "établie", "observé", "observée", "réalisé", "réalisée",
  "effectué", "effectuée", "trouvé", "trouvée", "fait", "faite",
  "mis", "mise", "pris", "prise", "écrit", "écrite",
  "perçu", "perçue", "vu", "vue", "venu", "venue",
  "devenu", "devenue", "resté", "restée", "appelé", "appelée",
  "noté", "notée", "associé", "associée", "liée", "lié",
  "composé", "composée", "caractérisé", "caractérisée",
  "défini", "définie", "partagé", "partagée", "accepté", "acceptée",
  "reconnu", "reconnue", "admis", "admise",
]);

// ── English connectors to detect ───────────────────────────────────

const EN_CONNECTORS = [
  "however", "moreover", "furthermore", "therefore",
  "additionally", "consequently", "nevertheless",
  "nonetheless", "thus", "hence", "accordingly",
  "meanwhile", "furthermore", "moreover", "besides",
  "indeed", "specifically", "particularly",
];

// ── Connector alternatives ─────────────────────────────────────────

const CONNECTOR_ALTERNATIVES: Record<string, string[]> = {
  "cependant": ["néanmoins", "toutefois", "en revanche", "pourtant"],
  "en effet": ["car", "parce que", "du fait que"],
  "de plus": ["par ailleurs", "d'ailleurs", "en outre"],
  "en outre": ["par ailleurs", "de surcroît", "d'ailleurs"],
  "par ailleurs": ["de plus", "en outre", "d'ailleurs"],
  "par conséquent": ["dès lors", "par suite", "c'est pourquoi"],
  "néanmoins": ["cependant", "toutefois", "en revanche"],
  "toutefois": ["cependant", "néanmoins", "pourtant"],
  "en conclusion": ["pour conclure", "en fin de compte", "en somme"],
  "however": ["nevertheless", "nonetheless", "yet", "still"],
  "moreover": ["furthermore", "additionally", "besides", "in addition"],
  "furthermore": ["moreover", "additionally", "besides", "in addition"],
  "therefore": ["thus", "hence", "consequently", "accordingly"],
  "additionally": ["moreover", "furthermore", "besides", "also"],
  "consequently": ["therefore", "thus", "hence", "as a result"],
  "in conclusion": ["to summarize", "in summary", "to wrap up", "all in all"],
};

// ── Main analysis function ─────────────────────────────────────────

export function analyzeWritingPatterns(
  text: string,
  referenceFingerprint?: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  },
): CoachReport {
  const suggestions: CoachSuggestion[] = [];
  const sentences = splitSentences(text);
  const allWords = words(text);
  const totalWords = allWords.length;
  const wordCountPer500 = Math.max(1, totalWords / 500);

  // Skip analysis on very short texts
  if (sentences.length < 2 || totalWords < 30) {
    return {
      suggestions: [],
      summary: { total: 0, byCategory: {}, bySeverity: {}, overallScore: 100 },
    };
  }

  // ── 1. Connector repetition ────────────────────────────────────────
  {
    const connectorList = WEIGHTED_CONNECTORS.map((c) => c.connector.toLowerCase());
    const allConnectors = [...new Set([...connectorList, ...EN_CONNECTORS.map((c) => c.toLowerCase())])];

    const connectorCounts = new Map<string, number>();
    const lowerText = text.toLowerCase();

    for (const conn of allConnectors) {
      // Build regex for the connector (handle apostrophes)
      const escaped = conn.replace(/'/g, "['']");
      const regex = new RegExp(`\\b${escaped}\\b`, "gi");
      const matches = lowerText.match(regex);
      if (matches && matches.length > 0) {
        connectorCounts.set(conn, matches.length);
      }
    }

    for (const [connector, count] of connectorCounts) {
      const rate = count / wordCountPer500;
      if (rate > 2) {
        const alts = CONNECTOR_ALTERNATIVES[connector] || [];
        suggestions.push({
          id: crypto.randomUUID(),
          category: "connectors",
          severity: rate > 4 ? "recommendation" : rate > 3 ? "suggestion" : "info",
          title: "Connecteur répété",
          description: `Vous utilisez « ${connector} » ${count} fois (${rate.toFixed(1)}× / 500 mots). Variez vos transitions pour un style plus naturel.`,
          affectedText: connector,
          alternatives: alts.length > 0 ? alts : undefined,
          frequency: count,
          impact: rate > 4 ? "high" : rate > 3 ? "medium" : "low",
        });
      }
    }
  }

  // ── 2. Opening pattern repetition ──────────────────────────────────
  {
    const openingPatterns = new Map<string, number>();
    for (const sentence of sentences) {
      const w = sentence.trim().split(/\s+/).filter(Boolean);
      if (w.length < 2) continue;
      const opening = (w[0].toLowerCase() + " " + w[1].toLowerCase()).replace(/['']/g, "'");
      openingPatterns.set(opening, (openingPatterns.get(opening) || 0) + 1);
    }

    for (const [pattern, count] of openingPatterns) {
      if (count >= 3) {
        suggestions.push({
          id: crypto.randomUUID(),
          category: "structure",
          severity: count >= 5 ? "recommendation" : "suggestion",
          title: "Ouverture de phrase répétée",
          description: `Le motif « ${pattern} » commence ${count} phrases. L'IA a tendance à répéter les mêmes structures d'ouverture.`,
          affectedText: pattern,
          frequency: count,
          impact: count >= 5 ? "high" : "medium",
        });
      }
    }
  }

  // ── 3. Sentence length uniformity (rhythm) ─────────────────────────
  {
    const sentenceLengths = sentences.map(
      (s) => s.split(/\s+/).filter(Boolean).length,
    );
    const cv = coefficientOfVariation(sentenceLengths);

    if (cv < 0.3 && sentenceLengths.length >= 4) {
      const avg = sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length;
      suggestions.push({
        id: crypto.randomUUID(),
        category: "rhythm",
        severity: cv < 0.15 ? "recommendation" : cv < 0.2 ? "suggestion" : "info",
        title: "Rythme trop uniforme",
        description: `La longueur de vos phrases varie peu (CV = ${cv.toFixed(2)}). La moyenne est de ${avg.toFixed(1)} mots/phrase. L'IA produit un rythme très régulier — variez entre phrases courtes et longues.`,
        alternatives: [
          "Intercaler des phrases courtes (5-8 mots) entre les phrases longues",
          "Utiliser des phrases fragmentaires pour l'effet",
          "Combiner deux phrases courtes en une seule plus longue",
        ],
        impact: cv < 0.15 ? "high" : cv < 0.2 ? "medium" : "low",
      });
    }
  }

  // ── 4. Paragraph length uniformity ─────────────────────────────────
  {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    if (paragraphs.length >= 3) {
      const paraLengths = paragraphs.map((p) => p.split(/\s+/).filter(Boolean).length);
      const cv = coefficientOfVariation(paraLengths);

      if (cv < 0.3) {
        const avg = paraLengths.reduce((a, b) => a + b, 0) / paraLengths.length;
        suggestions.push({
          id: crypto.randomUUID(),
          category: "structure",
          severity: cv < 0.15 ? "recommendation" : cv < 0.2 ? "suggestion" : "info",
          title: "Paragraphes trop uniformes",
          description: `Vos paragraphes ont tous une taille similaire (${avg.toFixed(0)} mots en moyenne, CV = ${cv.toFixed(2)}). Variez la longueur des paragraphes pour un rendu plus humain.`,
          alternatives: [
            "Regrouper deux petits paragraphes en un seul plus développé",
            "Scinder un long paragraphe en deux parties",
            "Utiliser des paragraphes d'une seule phrase pour souligner un point",
          ],
          impact: cv < 0.15 ? "high" : cv < 0.2 ? "medium" : "low",
        });
      }
    }
  }

  // ── 5. Vocabulary diversity (TTR) ──────────────────────────────────
  if (totalWords > 100) {
    const uniqueWords = new Set(allWords).size;
    const ttr = uniqueWords / totalWords;

    if (ttr < 0.5) {
      suggestions.push({
        id: crypto.randomUUID(),
        category: "diversity",
        severity: ttr < 0.35 ? "recommendation" : ttr < 0.42 ? "suggestion" : "info",
        title: "Diversité lexicale faible",
        description: `Votre taux de vocabulaire unique est de ${(ttr * 100).toFixed(1)}% (${uniqueWords} mots uniques sur ${totalWords}). En dessous de 50%, le texte paraît répétitif et potentiellement généré par IA.`,
        alternatives: [
          "Utiliser des synonymes pour les mots fréquents",
          "Varier les tournures (nominalisation, verbes différents)",
          "Éviter de répéter le même adjectif ou adverbe",
        ],
        impact: ttr < 0.35 ? "high" : ttr < 0.42 ? "medium" : "low",
      });
    }
  }

  // ── 6. Personal voice (1st person pronouns) ────────────────────────
  {
    const firstPersonRegex = /\b(je|j['']|nous|on|my|i|we|me)\b/gi;
    const firstPersonMatches = text.match(firstPersonRegex) || [];
    const rate = firstPersonMatches.length / sentences.length;

    if (rate < 0.05) {
      suggestions.push({
        id: crypto.randomUUID(),
        category: "voice",
        severity: rate < 0.02 ? "recommendation" : "suggestion",
        title: "Marqueurs personnels absents",
        description: `On ne trouve que ${firstPersonMatches.length} marqueur(s) de 1re personne sur ${sentences.length} phrases (${rate.toFixed(2)}/phrase). L'IA évite systématiquement le « je » — l'ajouter rend votre texte plus authentique.`,
        alternatives: [
          "Commencer quelques phrases par « Je pense que… » ou « J'ai remarqué que… »",
          "Utiliser « nous » pour inclure le lecteur",
          "Exprimer une opinion personnelle plutôt qu'une affirmation générale",
        ],
        impact: rate < 0.02 ? "high" : "medium",
      });
    }
  }

  // ── 7. Passive voice density ───────────────────────────────────────
  {
    // French: "est" + past participle
    const frPassiveRegex = /\best\s+(\w+)\b/gi;
    const frPassiveMatches: string[] = [];
    let match: RegExpExecArray | null;
    const tempRegex = new RegExp(frPassiveRegex.source, "gi");
    while ((match = tempRegex.exec(text)) !== null) {
      if (FR_PAST_PARTICIPLES.has(match[1].toLowerCase())) {
        frPassiveMatches.push(match[0]);
      }
    }

    // English: "is" + past participle (common -ed or -en words)
    const enPassiveRegex = /\bis\s+(\w+(?:ed|en))\b/gi;
    const enPassiveMatches = text.match(enPassiveRegex) || [];

    const totalPassive = frPassiveMatches.length + enPassiveMatches.length;
    const passiveRate = totalPassive / sentences.length;

    if (passiveRate > 0.15) {
      suggestions.push({
        id: crypto.randomUUID(),
        category: "voice",
        severity: passiveRate > 0.3 ? "recommendation" : "suggestion",
        title: "Trop de phrases passives",
        description: `${totalPassive} phrases passives détectées sur ${sentences.length} (${(passiveRate * 100).toFixed(0)}%). La voix passive est un signal typique de l'IA.`,
        affectedText: frPassiveMatches.length > 0
          ? frPassiveMatches.slice(0, 5).join(", ")
          : enPassiveMatches.slice(0, 5).join(", "),
        alternatives: [
          "Remplacer « est + participe passé » par le verbe d'action",
          "Utiliser le sujet réel comme acteur de la phrase",
          "Préférer la forme active : « X fait Y » au lieu de « Y est fait par X »",
        ],
        impact: passiveRate > 0.3 ? "high" : "medium",
      });
    }
  }

  // ── 8. Reference comparison ────────────────────────────────────────
  if (referenceFingerprint) {
    // Compute current text fingerprint dimensions
    const sentenceLengths = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
    const currentAvgSentenceLength = sentenceLengths.reduce((a, b) => a + b, 0) / Math.max(1, sentenceLengths.length);
    const uniqueWords = new Set(allWords).size;
    const currentVocabDensity = uniqueWords / Math.max(1, totalWords);

    // Count connectors per sentence
    const connectorWords = WEIGHTED_CONNECTORS.map((c) => c.connector.toLowerCase());
    const allConnectorSet = new Set([...connectorWords, ...EN_CONNECTORS]);
    let connectorCount = 0;
    const lowerText = text.toLowerCase();
    for (const conn of allConnectorSet) {
      const escaped = conn.replace(/'/g, "['']");
      const re = new RegExp(`\\b${escaped}\\b`, "gi");
      const m = lowerText.match(re);
      if (m) connectorCount += m.length;
    }
    const currentConnectorRate = connectorCount / Math.max(1, sentences.length);

    // Personal markers rate
    const firstPersonMatches = (text.match(/\b(je|j['']|nous|on|my|i|we|me)\b/gi) || []).length;
    const currentPersonalMarkers = firstPersonMatches / Math.max(1, sentences.length);

    // Check each dimension
    const dims: { label: string; current: number; ref: number; key: string; unit: string }[] = [
      { label: "Longueur de phrase", current: currentAvgSentenceLength, ref: referenceFingerprint.sentenceLength, key: "sentenceLength", unit: "mots" },
      { label: "Densité lexicale", current: currentVocabDensity, ref: referenceFingerprint.vocabularyDensity, key: "vocabularyDensity", unit: "" },
      { label: "Taux de connecteurs", current: currentConnectorRate, ref: referenceFingerprint.connectorRate, key: "connectorRate", unit: "/phrase" },
      { label: "Marqueurs personnels", current: currentPersonalMarkers, ref: referenceFingerprint.personalMarkers, key: "personalMarkers", unit: "/phrase" },
    ];

    for (const dim of dims) {
      const diff = Math.abs(dim.current - dim.ref);
      let threshold: number;
      if (dim.key === "sentenceLength") {
        threshold = 5;
      } else if (dim.key === "vocabularyDensity") {
        threshold = 0.05;
      } else {
        threshold = 0.1;
      }

      if (diff > threshold) {
        const direction = dim.current > dim.ref ? "plus élevé" : "plus bas";
        suggestions.push({
          id: crypto.randomUUID(),
          category: "voice",
          severity: diff > threshold * 2 ? "recommendation" : "suggestion",
          title: `Écart de style : ${dim.label}`,
          description: `Votre ${dim.label.toLowerCase()} est ${direction} que votre profil de référence (${dim.current.toFixed(2)} vs ${dim.ref.toFixed(2)} ${dim.unit}).`,
          affectedText: `${dim.current.toFixed(2)} ${dim.unit} (profil : ${dim.ref.toFixed(2)})`,
          alternatives: dim.current > dim.ref
            ? [`Réduire la ${dim.label.toLowerCase()} pour vous rapprocher de votre style`]
            : [`Augmenter la ${dim.label.toLowerCase()} pour vous rapprocher de votre style`],
          impact: diff > threshold * 2 ? "high" : "medium",
        });
      }
    }
  }

  // ── Build summary ──────────────────────────────────────────────────
  const byCategory: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};

  for (const s of suggestions) {
    byCategory[s.category] = (byCategory[s.category] || 0) + 1;
    bySeverity[s.severity] = (bySeverity[s.severity] || 0) + 1;
  }

  const highCount = bySeverity["recommendation"] || 0;
  const total = suggestions.length;
  const overallScore = Math.max(0, Math.min(100, 100 - total * 5 - highCount * 10));

  return {
    suggestions,
    summary: {
      total,
      byCategory,
      bySeverity,
      overallScore,
    },
  };
}