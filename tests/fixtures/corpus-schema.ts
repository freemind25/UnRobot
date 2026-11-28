/**
 * QAF-0 — Schéma du corpus de référence.
 *
 * Définit la structure normalisée de chaque texte du corpus N1/N2/N3
 * selon le Scientific Validation Protocol (SVP).
 */
import { z } from "zod";

/** Catégories de textes du corpus. */
export const CORPUS_CATEGORIES = [
  "human",
  "ai",
  "hybrid",
  "academic",
  "technical",
  "journalism",
  "seo",
  "legal",
  "medical",
  "literature",
] as const;

export type CorpusCategory = (typeof CORPUS_CATEGORIES)[number];

/** Niveaux de confiance du labelage. */
export const LABEL_LEVELS = ["confirmed", "probable", "synthetic"] as const;
export type LabelLevel = (typeof LABEL_LEVELS)[number];

/** Langues supportées. */
export const CORPUS_LANGUAGES = ["fr", "en"] as const;
export type CorpusLanguage = (typeof CORPUS_LANGUAGES)[number];

/**
 * Schéma Zod d'un texte du corpus.
 * Validation automatique à l'import.
 */
export const CorpusTextSchema = z.object({
  /** Identifiant unique, ex: "fr-ai-academic-001", "en-hybrid-001" */
  id: z.string().regex(/^[a-z]{2}-[a-z]+(-[a-z]+)?-\d{3}$/),

  /** Langue du texte */
  lang: z.enum(CORPUS_LANGUAGES),

  /** Catégorie principale */
  category: z.enum(CORPUS_CATEGORIES),

  /** Label : human, ai, ai_humanized, ai_paraphrased */
  label: z.enum(["human", "ai", "hybrid", "ai_humanized", "ai_paraphrased"]),

  /** Niveau de confiance du label */
  labelLevel: z.enum(LABEL_LEVELS),

  /** Source d'origine (auteur, modèle, URL) */
  source: z.string().min(1),

  /** Nombre de mots (compté automatiquement à l'insertion) */
  wordCount: z.number().int().positive(),

  /** Date de création du texte original (ISO 8601) */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),

  /** Version du corpus (incrémente quand le texte est modifié) */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),

  /** Contenu textuel */
  text: z.string().min(50),

  /** Tags optionnels pour filtrage */
  tags: z.array(z.string()).optional().default([]),
});

export type CorpusText = z.infer<typeof CorpusTextSchema>;

/**
 * Schéma d'un corpus complet.
 */
export const CorpusSchema = z.object({
  /** Nom du corpus */
  name: z.string(),
  /** Version du corpus */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  /** Date de création */
  created: z.string(),
  /** Description */
  description: z.string(),
  /** Textes */
  texts: z.array(CorpusTextSchema),
});

export type Corpus = z.infer<typeof CorpusSchema>;

/**
 * Valide un corpus et retourne les erreurs.
 */
export function validateCorpus(corpus: unknown): { valid: boolean; errors: string[] } {
  const result = CorpusSchema.safeParse(corpus);
  if (result.success) return { valid: true, errors: [] };
  return {
    valid: false,
    errors: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
  };
}

/**
 * Compte le nombre de mots d'un texte (francais + anglais).
 */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}