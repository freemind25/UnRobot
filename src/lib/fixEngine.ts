/**
 * Suggested Fix Engine — Suggestions de correction ciblées.
 *
 * Transforme les AnalysisDetail bruts en suggestions exploitables
 * avec explications, exemples avant/après et impact estimé.
 *
 * Le mapping catégorie → fix est piloté par un tableau de configs
 * internes (pas dans le LIC car ce sont des templates de texte,
 * pas des seuils métier).
 *
 * Sprint 10 — PR1.
 */

import type { AnalysisDetail, AIAnalysisResult, Severity } from "./textAnalysis";
import type { SuggestedFix, FixExample, FixEngineResult } from "./knowledge/types";

// ── Mapping catégorie → config de fix ──────────────────────────────────

interface FixTemplate {
  explanation: string;
  suggestions: string[];
  examples: FixExample[];
  humanizerRuleType?: string;
  impact: Record<Severity, "high" | "medium" | "low">;
}

const FIX_TEMPLATES: Record<string, FixTemplate> = {
  "Burstiness": {
    explanation: "L'IA génère des phrases de longueur très régulière (souvent 15-25 mots), créant un rythme monotone. Un humain alterne naturellement entre phrases courtes, moyennes et longues.",
    suggestions: [
      "Coupez certaines phrases longues en deux phrases plus courtes.",
      "Ajoutez 2-3 phrases très courtes (5-8 mots) pour briser le rythme.",
      "Fusionnez deux phrases courtes consécutives en une seule plus longue.",
      "Utilisez des fragments ou des phrases nominales pour varier.",
    ],
    examples: [
      { before: "Il est important de noter que cette approche permet de maximiser les résultats tout en minimisant les coûts associés au projet.", after: "Cette approche maximise les résultats. Et réduit les coûts." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Vocabulaire": {
    explanation: "Un taux de renouvellement lexical (TTR) faible indique que le même vocabulaire est réutilisé de façon répétitive, typique des LLMs qui favorisent les mots fréquents.",
    suggestions: [
      "Remplacez les répétitions par des synonymes ou des expressions équivalentes.",
      "Introduisez des termes plus spécifiques ou techniques quand le contexte le permet.",
      "Utilisez des métaphores ou des analogies pour varier le vocabulaire.",
    ],
    examples: [
      { before: "Cette solution est importante pour améliorer les résultats.", after: "Cette solution s'avère déterminante pour rehausser les résultats." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Transitions": {
    explanation: "Un excès de connecteurs logiques (en effet, par conséquent, de plus) est un signal fort de l'IA. Les humains laissent le sens émerger par juxtaposition plutôt que par connexion explicite.",
    suggestions: [
      "Supprimez la moitié des connecteurs logiques, laissez le lien implicite.",
      "Remplacez les connecteurs lourds par un simple point ou un retour à la ligne.",
      "Utilisez des pronoms ou des anaphores au lieu de connecteurs explicites.",
    ],
    examples: [
      { before: "De plus, cette approche est efficace. En effet, les résultats montrent une amélioration.", after: "Cette approche est efficace. Les résultats le confirment." },
    ],
    humanizerRuleType: "connecteur",
    impact: { high: "high", medium: "high", low: "medium" },
  },
  "Perfection": {
    explanation: "Un texte sans aucune imperfection (pas de tournures familières, pas de ruptures, pas d'hésitations) est suspect. Les humains laissent des traces d'oralité naturelle.",
    suggestions: [
      "Ajoutez une tournure familière ou une expression idiomatique.",
      "Introduisez une légère rupture de ton ou une aside.",
      "Utilisez « en fait », « du coup », ou d'autres marqueurs d'oralité (avec modération).",
    ],
    examples: [
      { before: "Cette méthodologie garantit des résultats optimaux.", after: "Cette méthodologie — enfin, c'est mon avis — garantit de bons résultats." },
    ],
    impact: { high: "low", medium: "low", low: "low" },
  },
  "Voix générique": {
    explanation: "Les formulations passe-partout (Il est important de, Il convient de, Dans le cadre de) sont caractéristiques de l'IA. Elles manquent de la voix personnelle d'un auteur humain.",
    suggestions: [
      "Remplacez « Il est important de » par « Je pense qu'il faut » ou supprimez-le.",
      "Remplacez « Dans le cadre de » par un indicateur de temps ou de lieu précis.",
      "Utilisez le « je » ou le « nous » pour ancrer le propos dans une perspective.",
    ],
    examples: [
      { before: "Il est important de souligner que cette tendance est significative.", after: "Je le souligne : cette tendance est significative." },
      { before: "Dans le cadre de ce projet, nous avons identifié trois axes.", after: "Pour ce projet, nous avons ciblé trois axes." },
    ],
    humanizerRuleType: "promo",
    impact: { high: "high", medium: "medium", low: "medium" },
  },
  "Structure IA": {
    explanation: "Les textes IA suivent une structure trop symétrique : paragraphes de taille égale, énumérations rigides, progression linéaire. Un humain brise naturellement cette régularité.",
    suggestions: [
      "Fusionnez deux petits paragraphes en un seul plus développé.",
      "Ajoutez un paragraphe court (2-3 phrases) entre deux longs paragraphes.",
      "Brisez une énumération en insérant un exemple ou une anecdote.",
      "Variez l'ordre : mettez la conclusion avant les détails dans une section.",
    ],
    examples: [
      { before: "Premièrement, X. Deuxièmement, Y. Troisièmement, Z.", after: "D'abord X. Y vient renforcer ce constat. Z, enfin, confirme la tendance." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Profondeur": {
    explanation: "L'absence de détails concrets (chiffres, noms propres, dates, exemples spécifiques) est un signal fort de génération IA. Les humains ancrent leurs propos dans des faits précis.",
    suggestions: [
      "Ajoutez au moins un chiffre précis (pourcentage, montant, date).",
      "Citez un nom propre (personne, lieu, organisation).",
      "Incluez un exemple concret tiré d'une expérience réelle.",
    ],
    examples: [
      { before: "Cette méthode a montré des résultats significatifs.", after: "Cette méthode a réduit le temps de traitement de 34% en 6 mois." },
    ],
    impact: { high: "medium", medium: "low", low: "low" },
  },
  "Répétition sémantique": {
    explanation: "Des phrases consécutives qui disent la même chose avec des mots légèrement différents sont caractéristiques de l'IA qui « padding » pour atteindre une longueur cible.",
    suggestions: [
      "Supprimez la phrase répétitive et gardez uniquement la plus précise.",
      "Fusionnez les deux phrases en une seule plus dense.",
      "Ajoutez une information nouvelle plutôt que de reformuler.",
    ],
    examples: [
      { before: "Cette approche est efficace. Elle permet d'obtenir de bons résultats.", after: "Cette approche est efficace et produit des résultats mesurables." },
    ],
    impact: { high: "high", medium: "medium", low: "medium" },
  },
  "Personnalisation": {
    explanation: "L'absence de marques de personnalisation (je, nous, opinions, anecdotes) rend le texte impersonnel et typique de l'IA qui adopte une voix neutre.",
    suggestions: [
      "Introduisez un « je » ou un « nous » pour prendre position.",
      "Ajoutez une anecdote personnelle ou une référence à une expérience vécue.",
      "Exprimez une opinion subjective (je pense, à mon sens, il me semble).",
    ],
    examples: [
      { before: "Les données montrent une tendance claire.", after: "Les données montrent une tendance claire, et franchement, ça ne m'étonne pas." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Paraphrase IA": {
    explanation: "Les reformulations artificielles (plutôt que, en d'autres termes, c'est-à-dire) sont des marqueurs typiques des outils de paraphrase (QuillBot, etc.).",
    suggestions: [
      "Supprimez la reformulation et gardez uniquement l'idée originale.",
      "Réécrivez directement au lieu de reformuler avec des connecteurs.",
      "Utilisez un exemple concret au lieu d'une paraphrase abstraite.",
    ],
    examples: [
      { before: "Cette stratégie, autrement dit cette approche, permet de...", after: "Cette stratégie permet de..." },
    ],
    humanizerRuleType: "paraphrase",
    impact: { high: "high", medium: "medium", low: "medium" },
  },
  "Style LLM": {
    explanation: "L'empreinte de style globale correspond au pattern statistique typique d'un modèle de langage (GPT, Claude, etc.) : vocabulaire prévisible, structure régulière, ton neutre.",
    suggestions: [
      "Adoptez un ton plus affirmé ou plus nuancé selon le sujet.",
      "Introduisez des tournures originales ou des expressions inhabituelles.",
      "Brisez le ton monocorde en alternant entre formel et informel.",
    ],
    examples: [
      { before: "Il est essentiel de comprendre que cette question est complexe.", after: "Comprendre cette question, c'est déjà la moitié du travail." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Équilibre paragraphes": {
    explanation: "Des paragraphes de taille trop uniforme (tous entre 40-60 mots) créent une symétrie suspecte caractéristique de l'IA.",
    suggestions: [
      "Faites un paragraphe d'une seule phrase pour marquer une idée forte.",
      "Développez un paragraphe à 80+ mots avec un exemple détaillé.",
      "Regroupez deux petits paragraphes et scindez un grand en deux.",
    ],
    examples: [
      { before: "§1 (45 mots). §2 (42 mots). §3 (48 mots).", after: "§1 (45 mots). §2 (12 mots — une idée forte). §3 (78 mots — avec exemple)." },
    ],
    impact: { high: "high", medium: "medium", low: "low" },
  },
  "Entropie lexicale": {
    explanation: "Une entropie faible signifie que la distribution des mots est trop prévisible. Le texte manque de surprises lexicales.",
    suggestions: [
      "Introduisez des mots inattendus ou rares dans votre domaine.",
      "Utilisez des néologismes, des termes techniques ou des expressions imagées.",
      "Variez les registres de langue dans le même texte.",
    ],
    examples: [
      { before: "Cette solution est très efficace et permet d'obtenir de bons résultats.", after: "Cette solution est redoutablement efficace et déploie des résultats tangibles." },
    ],
    impact: { high: "medium", medium: "medium", low: "low" },
  },
  "Perplexité": {
    explanation: "Un texte avec trop de mots très courants (le, la, un, être, avoir) est prévisible. Les humains utilisent des mots plus rares et variés.",
    suggestions: [
      "Remplacez les verbes génériques (faire, être, avoir) par des verbes plus précis.",
      "Introduisez des adjectifs ou des adverbes moins courants.",
      "Utilisez des expressions figurées ou des idiomes.",
    ],
    examples: [
      { before: "Il faut faire attention à cette question.", after: "Il faut scruter cette question avec attention." },
    ],
    impact: { high: "medium", medium: "medium", low: "low" },
  },
  "Voix passive": {
    explanation: "Un taux élevé de constructions passives est typique de l'IA qui préfère la forme impersonnelle à la voix active personnelle.",
    suggestions: [
      "Réécrivez les phrases passives en voix active avec un sujet explicite.",
      "Utilisez « on » ou « nous » au lieu de la forme passive impersonnelle.",
      "Supprimez le « il est » + participe passé et reformulez directement.",
    ],
    examples: [
      { before: "Il a été décidé de reporter la réunion.", after: "Nous avons décidé de reporter la réunion." },
    ],
    humanizerRuleType: "passive",
    impact: { high: "medium", medium: "medium", low: "low" },
  },
  "Ratio de compression": {
    explanation: "Un ratio de compression élevé indique que le texte contient beaucoup de n-grammes redondants, typique de l'IA qui répète les mêmes tournures.",
    suggestions: [
      "Variez vos tournures : remplacez les expressions répétées par des équivalents.",
      "Évitez de répéter le même sujet ou le même verbe dans des phrases proches.",
      "Utilisez des pronoms au lieu de répéter les noms complets.",
    ],
    examples: [
      { before: "Cette approche permet de... Cette approche garantit que...", after: "Cette approche permet de... En outre, elle garantit que..." },
    ],
    impact: { high: "medium", medium: "medium", low: "low" },
  },
  "Loi de Zipf": {
    explanation: "Une distribution des mots qui suit trop parfaitement la loi de Zipf est suspecte. Les humains ont des « écarts » naturels dans la fréquence des mots.",
    suggestions: [
      "Introduisez des mots rares qui sortent de la distribution attendue.",
      "Répétez intentionnellement un mot-clé plus souvent que la distribution normale.",
      "Utilisez des néologismes ou des termes très spécifiques au domaine.",
    ],
    examples: [
      { before: "Le projet, le développement, le système, le processus...", after: "Le projet, l'initiative, le déploiement, le process..." },
    ],
    impact: { high: "medium", medium: "low", low: "low" },
  },
};

// ── Impact sur le score par sévérité ────────────────────────────────────

const SEVERITY_PRIORITY: Record<Severity, number> = { high: 1, medium: 2, low: 3 };

const SEVERITY_SCORE_IMPACT: Record<Severity, number> = {
  high: 8,
  medium: 4,
  low: 1,
};

// ── API publique ────────────────────────────────────────────────────────

/**
 * Génère des suggestions de correction à partir des détails d'analyse.
 * Pure, déterministe.
 */
export function generateFixes(result: AIAnalysisResult): FixEngineResult {
  const fixes: SuggestedFix[] = [];
  const details = result.details;
  const seen = new Set<string>();

  // Déduplication par catégorie (garder la sévérité la plus haute)
  const bestByCategory = new Map<string, AnalysisDetail>();
  for (const d of details) {
    const existing = bestByCategory.get(d.category);
    if (!existing || SEVERITY_PRIORITY[d.severity] < SEVERITY_PRIORITY[existing.severity]) {
      bestByCategory.set(d.category, d);
    }
  }

  let priority = 1;
  let totalEstimatedReduction = 0;

  for (const [category, detail] of bestByCategory) {
    const template = FIX_TEMPLATES[category];
    if (!template) continue;
    if (seen.has(category)) continue;
    seen.add(category);

    // Combiner les suggestions du template avec celles du detail
    const combinedSuggestions = [
      ...(template.suggestions || []),
      ...(detail.suggestions || []),
    ].filter((v, i, a) => a.indexOf(v) === i);

    const fix: SuggestedFix = {
      detailId: `${category}-${detail.severity}`,
      category,
      priority,
      problem: detail.issue,
      explanation: template.explanation,
      suggestions: combinedSuggestions,
      examples: template.examples,
      estimatedImpact: template.impact[detail.severity],
      humanizerRuleType: template.humanizerRuleType,
    };

    fixes.push(fix);
    totalEstimatedReduction += SEVERITY_SCORE_IMPACT[detail.severity];
    priority++;
  }

  // Ajouter les indicateurs forensiques déclenchés comme suggestions supplémentaires
  if (result.forensics?.triggered) {
    for (const ind of result.forensics.triggered) {
      if (seen.has(ind.label)) continue;
      seen.add(ind.label);
      fixes.push({
        detailId: `forensics-${ind.id}`,
        category: ind.category,
        priority,
        problem: ind.label,
        explanation: ind.description + (ind.explanation ? " " + ind.explanation : ""),
        suggestions: generateForensicSuggestions(ind.id),
        estimatedImpact: ind.value >= 80 ? "high" : "medium",
      });
      totalEstimatedReduction += ind.value >= 80 ? 6 : 3;
      priority++;
    }
  }

  const estimatedAfter = Math.max(0, result.score - totalEstimatedReduction);

  return {
    fixes,
    totalIssues: details.length + (result.forensics?.triggeredCount ?? 0),
    currentScore: result.score,
    estimatedScoreAfter: estimatedAfter,
  };
}

/** Suggestions génériques pour les indicateurs forensiques. */
function generateForensicSuggestions(indicatorId: string): string[] {
  const map: Record<string, string[]> = {
    punctuationUniformity: [
      "Ajoutez des points d'exclamation ou des points-virgules pour varier la ponctuation.",
      "Utilisez des tirets ou des parenthèses pour les aside.",
    ],
    sentenceStartDiversity: [
      "Variez les premiers mots de vos phrases (évitez de toujours commencer par « Le », « Les », « Il »).",
      "Commencez quelques phrases par un adverbe, un complément ou une conjonction.",
    ],
    wordLengthVariance: [
      "Introduisez des mots courts familiers à côté de termes techniques plus longs.",
      "Utilisez des abréviations ou des sigles pour varier les longueurs.",
    ],
    paragraphOpeningUniformity: [
      "Variez les structures d'ouverture de vos paragraphes.",
      "Commencez un paragraphe par une question, un chiffre ou une citation.",
    ],
    conjunctionDensity: [
      "Supprimez la moitié des connecteurs logiques.",
      "Laissez le lien entre les idées émerger naturellement sans connecteur.",
    ],
    humanizerConnectorTraces: [
      "Supprimez les connecteurs injectés par l'outil d'humanisation.",
      "Réécrivez les phrases avec des transitions plus naturelles.",
    ],
    phraseLengthClusters: [
      "Ajoutez des phrases très courtes (5-8 mots) et une ou deux phrases très longues (35+ mots).",
      "Brisez la monotonie rythmique avec des fragments ou des questions.",
    ],
    abstractVsConcreteRatio: [
      "Ajoutez des chiffres, des dates, des noms propres ou des exemples concrets.",
      "Remplacez les termes abstraits par des exemples spécifiques.",
    ],
  };
  return map[indicatorId] ?? ["Révisez cette section pour plus de naturalité."];
}