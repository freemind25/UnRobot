/**
 * llmHumanizer.ts — Humanisation de texte par LLM via OmniRoute.
 *
 * Complément du moteur regex local (humanizer.ts). Quand OmniRoute est
 * disponible, ce module envoie les phrases suspectes à un LLM pour
 * une réécriture de qualité supérieure. Le moteur regex reste le
 * fallback si OmniRoute est indisponible.
 *
 * Stratégie :
 * 1. Le moteur local (targetedHumanizer) identifie les phrases à réécrire
 * 2. Si OmniRoute est actif, on envoie chaque phrase au LLM pour 1 à 3 variantes
 * 3. On vérifie chaque variante avec le score heuristique + ML
 * 4. On garde la meilleure variante (ou le regex fallback)
 *
 * Avantages OmniRoute :
 * - 236 providers, auto-fallback en ~8ms
 * - ~1.6B tokens gratuits/mois
 * - Compression 15-95% des tokens
 * - Modèle "auto" qui choisit le meilleur provider
 */

import { getGateway, type ChatMessage, type ChatCompletionResult } from "./llmGateway";
import { analyzeText } from "./textAnalysis";
import { quickHeuristicScore } from "./targetedHumanizer";
import type { TargetedMode, RewriteProposal, ChangeLogEntry } from "./targetedHumanizer";
import type { HumanizeIntensity } from "./humanizer";

// ── Types ──────────────────────────────────────────────────────────

export interface LLMHumanizeOptions {
  /** Mode de réécriture (détermine le prompt) */
  mode: TargetedMode;
  /** Intensité (light/moderate/aggressive) */
  intensity: HumanizeIntensity;
  /** Nombre de variantes LLM à générer (1-3, default 2) */
  variantCount?: number;
  /** Langue du texte (détectée automatiquement si non fournie) */
  language?: "fr" | "en" | "ar" | "auto";
  /** Compression OmniRoute (standard = bon compromis) */
  compression?: "none" | "lite" | "standard" | "aggressive" | "ultra";
  /** Modèle OmniRoute (default: "auto") */
  model?: string;
  /** Callback de progression (optionnel, pour l'UI) */
  onProgress?: (current: number, total: number, sentence: string) => void;
}

export interface LLMRewriteResult {
  sentenceId: number;
  originalText: string;
  originalScore: number;
  proposals: RewriteProposal[];
  /** "llm" | "fallback" */
  source: "llm" | "fallback";
  /** Provider OmniRoute utilisé (si LLM) */
  provider?: string;
  /** Tokens utilisés (si LLM) */
  tokensUsed?: number;
}

// ── Mapping mode → prompt system ───────────────────────────────────

const MODE_PROMPTS: Record<TargetedMode, { fr: string; en: string; ar: string }> = {
  naturel: {
    fr: "Tu es un écrivain naturel. Réécris la phrase pour qu'elle ressemble exactement à ce qu'un humain écrirait spontanément. Évite toute forme académique ou rigide. Utilise des tournures courantes, des contractions naturelles et un vocabulaire du quotidien.",
    en: "You are a natural writer. Rewrite the sentence so it reads exactly like something a human would write spontaneously. Avoid any academic or rigid tone. Use common phrasing, natural contractions, and everyday vocabulary.",
    ar: "أنت كاتب طبيعي. أعد كتابة الجملة لتبدو تماماً كما يكتبها الإنسان عفوياً. تجنب أي أسلوب أكاديمي أو صارم.",
  },
  professionnel: {
    fr: "Tu es un rédacteur professionnel. Réécris la phrase dans un registre de travail formel mais fluide. Le ton doit être poli, structuré et adapté au contexte professionnel, sans être rigide ni bureaucratique.",
    en: "You are a professional writer. Rewrite the sentence in a formal yet fluid business register. The tone should be polite, structured, and suitable for professional contexts without being rigid or bureaucratic.",
    ar: "أنت كاتب محترف. أعد كتابة الجملة بأسلوب رسمي وسلس مناسب لبيئة العمل.",
  },
  academique: {
    fr: "Tu es un chercheur universitaire. Réécris la phrase dans un style académique rigoureux, avec une syntaxe complexe mais claire, un vocabulaire précis et des connecteurs logiques appropriés.",
    en: "You are a university researcher. Rewrite the sentence in rigorous academic style, with complex yet clear syntax, precise vocabulary, and appropriate logical connectors.",
    ar: "أنت باحث جامعي. أعد كتابة الجملة بأسلوب أكاديمي دقيق.",
  },
  scientifique: {
    fr: "Tu es un chercheur scientifique. Réécris la phrase avec la précision et l'objectivité requises en sciences. Utilise la terminologie appropriée et une structure logique rigoureuse.",
    en: "You are a scientific researcher. Rewrite the sentence with the precision and objectivity required in science. Use appropriate terminology and rigorous logical structure.",
    ar: "أنت باحث علمي. أعد كتابة الجملة بدقة وموضوعية علمية.",
  },
  marketing: {
    fr: "Tu es un copywriter marketing. Réécris la phrase pour être convaincante, engageante et orientée vers l'action. Utilise des mots percutants, des phrases courtes et un ton dynamique.",
    en: "You are a marketing copywriter. Rewrite the sentence to be compelling, engaging, and action-oriented. Use punchy words, short sentences, and a dynamic tone.",
    ar: "أنت كاتب تسويقي. أعد كتابة الجملة لتكون مقنعة وجذابة وموجهة نحو العمل.",
  },
  conversationnel: {
    fr: "Tu es quelqu'un qui discute avec un ami. Réécris la phrase exactement comme tu la dirais à l'oral dans une conversation décontractée. Tournures familières acceptées, fautes de frappe non.",
    en: "You are someone chatting with a friend. Rewrite the sentence exactly as you would say it out loud in a casual conversation. Informal phrasing is fine, but no typos.",
    ar: "أنت تتحدث مع صديق. أعد كتابة الجملة كما تقولها شفهياً في محادثة عفوية.",
  },
  personnel: {
    fr: "Tu écris avec ta propre voix. Réécris la phrase en y apportant une touche personnelle unique. Intègre si possible une perspective subjective, une expérience vécue ou une émotion subtile.",
    en: "You are writing in your own voice. Rewrite the sentence with a unique personal touch. Incorporate a subjective perspective, a lived experience, or a subtle emotion if possible.",
    ar: "أنت تكتب بصوتك الخاص. أعد كتابة الجملة بلمسة شخصية فريدة.",
  },
};

// ── Intensité → instructions ───────────────────────────────────────

const INTENSITY_INSTRUCTIONS: Record<HumanizeIntensity, string> = {
  light: "Fais des modifications légères et subtiles. Change seulement 2-3 mots maximum. Garde la structure presque intacte.",
  moderate: "Réécris la phrase avec des changements notables mais naturels. Change la structure si nécessaire tout en gardant le sens exact.",
  aggressive: "Réécris complètement la phrase avec une structure et un vocabulaire très différents. Le sens doit rester identique mais la forme doit être totalement nouvelle.",
};

// ── Détection de langue simplifiée ─────────────────────────────────

function detectLanguage(text: string): "fr" | "en" | "ar" {
  // Caractères arabes
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) return "ar";
  // Mots français courants
  const frMarkers = /\b(le|la|les|de|des|du|un|une|et|est|que|qui|dans|pour|pas|sur|ce|il|elle|nous|vous|ils|elles|mais|ou|donc|ni|car|par|avec|tout|plus|très|fait|être|avoir|cette|aussi|comme)\b/i;
  const enMarkers = /\b(the|is|are|was|were|and|or|but|in|on|at|to|for|of|with|this|that|it|they|we|you|have|has|been|will|would|could|should|not|can|do|did|been|being)\b/i;
  const frCount = (text.match(frMarkers) ?? []).length;
  const enCount = (text.match(enMarkers) ?? []).length;
  return frCount > enCount ? "fr" : "en";
}

// ── Construction du prompt ─────────────────────────────────────────

function buildMessages(
  sentence: string,
  options: LLMHumanizeOptions,
  variantCount: number,
  lang: "fr" | "en" | "ar",
): ChatMessage[] {
  const modePrompt = MODE_PROMPTS[options.mode][lang];
  const intensityInstr = INTENSITY_INSTRUCTIONS[options.intensity];

  const systemMsg: ChatMessage = {
    role: "system",
    content: [
      modePrompt,
      "",
      intensityInstr,
      "",
      variantCount > 1
        ? `Génère exactement ${variantCount} variantes de cette phrase, séparées par "---VARIANT---". Chaque variante doit être visiblement différente des autres.`
        : "Génère une seule variante réécrite de cette phrase.",
      "",
      "IMPORTANT : Réponds UNIQUEMENT avec le texte réécrit. Pas d'explication, pas de guillemets, pas de préfixe. Juste le texte.",
    ].join("\n"),
  };

  const userMsg: ChatMessage = {
    role: "user",
    content: sentence,
  };

  return [systemMsg, userMsg];
}

// ── Parsing de la réponse LLM ──────────────────────────────────────

function parseLLMResponse(raw: string, variantCount: number): string[] {
  // Séparer par le délimiteur si plusieurs variantes
  if (variantCount > 1 && raw.includes("---VARIANT---")) {
    return raw
      .split("---VARIANT---")
      .map(v => v.trim())
      .filter(v => v.length > 0)
      .slice(0, variantCount);
  }

  // Sinon, on a soit une seule variante, soit le LLM a ignoré le format
  if (variantCount === 1) {
    return [raw.trim()];
  }

  // Tenter de séparer par lignes vides ou numérotation
  const lines = raw.split(/\n/).filter(l => l.trim().length > 0);
  if (lines.length >= variantCount) {
    return lines.slice(0, variantCount).map(l => l.replace(/^\d+[\.\)]\s*/, "").trim());
  }

  // Fallback : une seule variante
  return [raw.trim()];
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Réécrit une phrase via LLM (OmniRoute).
 * Retourne les variantes LLM + les métadonnées.
 *
 * @throws Error si OmniRoute est indisponible
 */
export async function humanizeSentenceWithLLM(
  sentenceId: number,
  sentenceText: string,
  sentenceScore: number,
  options: LLMHumanizeOptions,
): Promise<LLMRewriteResult> {
  const gateway = getGateway();

  // Vérifier la disponibilité
  const status = await gateway.checkStatus();
  if (!status.available) {
    throw new Error(`OmniRoute indisponible: ${status.error ?? "connection refusée"}`);
  }

  const variantCount = Math.min(Math.max(options.variantCount ?? 2, 1), 3);
  const lang = options.language === "auto" || !options.language
    ? detectLanguage(sentenceText)
    : options.language;

  const messages = buildMessages(sentenceText, options, variantCount, lang);

  let completion: ChatCompletionResult;
  try {
    completion = await gateway.chatCompletion({
      model: options.model ?? "auto",
      messages,
      temperature: 0.8,
      max_tokens: 512,
      compression: options.compression ?? "standard",
    });
  } catch (err) {
    throw new Error(`Erreur LLM: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Parser les variantes
  const variants = parseLLMResponse(completion.content, variantCount);

  // Construire les RewriteProposal (même format que le moteur local)
  const proposals: RewriteProposal[] = variants.map((variant, idx) => {
    const score = quickHeuristicScore(variant);
    return {
      version: String.fromCharCode(65 + idx), // A, B, C
      text: variant,
      changes: [] as ChangeLogEntry[], // LLM ne fournit pas de changelog détaillé
      estimatedScore: score,
    };
  });

  // Trier par score croissant (meilleur en premier)
  proposals.sort((a, b) => a.estimatedScore - b.estimatedScore);

  return {
    sentenceId,
    originalText: sentenceText,
    originalScore: sentenceScore,
    proposals,
    source: "llm",
    provider: completion.provider,
    tokensUsed: completion.usage?.total_tokens,
  };
}

/**
 * Humanise un lot de phrases via LLM.
 * Traite les phrases en parallèle (max 3 concurrent).
 * Inclut un callback de progression pour l'UI.
 */
export async function humanizeBatchWithLLM(
  sentences: { id: number; text: string; score: number }[],
  options: LLMHumanizeOptions,
): Promise<LLMRewriteResult[]> {
  const results: LLMRewriteResult[] = [];
  const CONCURRENCY = 3;

  for (let i = 0; i < sentences.length; i += CONCURRENCY) {
    const batch = sentences.slice(i, i + CONCURRENCY);

    const batchResults = await Promise.allSettled(
      batch.map(s =>
        humanizeSentenceWithLLM(s.id, s.text, s.score, options)
          .then(r => {
            options.onProgress?.(i + batch.indexOf(s) + 1, sentences.length, s.text);
            return r;
          })
      ),
    );

    for (const br of batchResults) {
      if (br.status === "fulfilled") {
        results.push(br.value);
      }
      // Les échecs sont silencieusement ignorés — le fallback regex s'occupera du reste
    }
  }

  return results;
}

/**
 * Vérifie si OmniRoute est disponible pour l'humanisation LLM.
 * Rapide (utilise le cache de statut).
 */
export async function isLLMAvailable(): Promise<boolean> {
  const status = await getGateway().checkStatus();
  return status.available;
}

/**
 * Retourne des statistiques sur l'utilisation OmniRoute
 * pour affichage dans l'UI.
 */
export interface OmniRouteStats {
  available: boolean;
  modelCount?: number;
  latencyMs?: number;
  error?: string;
}

export async function getOmniRouteStats(): Promise<OmniRouteStats> {
  return getGateway().checkStatus();
}