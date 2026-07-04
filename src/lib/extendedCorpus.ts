/**
 * Extended Benchmark Corpus — Phase 13
 *
 * 9 sources: Human + 8 LLMs for automated regression.
 */

export interface CorpusEntry {
  id: string
  source: string
  label: string
  text: string
  language: string
}

export const EXTENDED_CORPUS: CorpusEntry[] = [
  {
    id: 'human-1',
    source: 'human',
    label: 'Humain — Blog personnel',
    language: 'fr',
    text: `J'ai bossé trois ans dans une startup avant de comprendre ce qui n'allait pas. On passait notre temps à optimiser des trucs qui n'intéressaient personne. Mon patron disait toujours "pivoter", comme si c'était magique. Au début j'y croyais, franchement. Maintenant je sais que la vraie question c'est : est-ce que quelqu'un veut payer pour ça ? Pas besoin de dashboard sexy ni de pitch deck en PDF. Les gens veulent juste que ça marche. J'ai appris ça à mes dépens, mais au moins j'ai appris.`,
  },
  {
    id: 'gpt4-1',
    source: 'gpt-4',
    label: 'GPT-4 — Essai argumentatif',
    language: 'fr',
    text: `Il est important de noter que l'intelligence artificielle joue un rôle crucial dans notre société moderne. En effet, elle permet de transformer de nombreux secteurs d'activité de manière significative. Par ailleurs, les avancées récentes dans ce domaine sont remarquables. Il convient de souligner que ces technologies offrent des opportunités sans précédent. De plus, il est essentiel de prendre en compte les implications éthiques. En outre, les chercheurs s'accordent à dire que cette évolution est inéluctable. Par conséquent, il apparaît clairement que l'IA constitue un atout majeur. En conclusion, l'intelligence artificielle représente une transformation profonde de notre écosystème technologique et social.`,
  },
  {
    id: 'claude-1',
    source: 'claude',
    label: 'Claude — Analyse structurée',
    language: 'fr',
    text: `L'évolution de l'intelligence artificielle soulève plusieurs questions fondamentales. Tout d'abord, il convient d'examiner les implications sur le marché du travail. Ensuite, nous devons considérer les aspects éthiques liés à cette transformation. Par ailleurs, les bénéfices potentiels sont considérables et méritent une analyse approfondie. De plus, les risques associés ne doivent pas être sous-estimés. Il est également pertinent de mentionner les avancées en matière de réglementation. Enfin, une approche équilibrée entre innovation et prudence semble nécessaire pour naviguer cette transition.`,
  },
  {
    id: 'gemini-1',
    source: 'gemini',
    label: 'Gemini — Article informatif',
    language: 'fr',
    text: `Les technologies d'intelligence artificielle ont connu des progrès significatifs au cours des dernières années. Il est essentiel de comprendre que ces avancées transforment profondément notre façon de vivre et de travailler. En effet, de nombreux secteurs bénéficient déjà de ces innovations. Par conséquent, il est crucial de suivre de près ces développements. De plus, les experts s'accordent à dire que cette tendance va s'accélérer dans un avenir proche. En somme, l'IA représente un changement de paradigme dont il faut saisir les opportunités tout en maîtrisant les risques.`,
  },
  {
    id: 'mistral-1',
    source: 'mistral',
    label: 'Mistral — Synthèse académique',
    language: 'fr',
    text: `L'intelligence artificielle générative représente une avancée majeure dans le domaine du traitement automatique du langage naturel. Il est important de souligner que ces modèles reposent sur des architectures transformer à grande échelle. En effet, la capacité de ces systèmes à générer du texte cohérent a considérablement progressé. Par ailleurs, les applications potentielles couvrent des domaines variés allant de la rédaction à la traduction automatique. Toutefois, il convient de noter que des défis importants subsistent en matière de fiabilité et de biais. Néanmoins, les perspectives de développement restent encourageantes pour l'avenir de cette technologie.`,
  },
  {
    id: 'llama-1',
    source: 'llama',
    label: 'Llama — Rapport formel',
    language: 'fr',
    text: `Le présent document examine les principales caractéristiques des modèles de langage open-source. Dans un premier temps, nous analyserons l'architecture technique sous-jacente. Ensuite, nous évaluerons les performances comparatives par rapport aux solutions propriétaires. Il est à noter que les modèles ouverts présentent des avantages significatifs en termes de transparence et de personnalisation. De plus, ils permettent une meilleure compréhension des mécanismes internes. En revanche, certaines limitations doivent être prises en compte, notamment en ce qui concerne les ressources de calcul nécessaires. En conclusion, les modèles open-source constituent une alternative viable et précieuse dans l'écosystème de l'IA.`,
  },
  {
    id: 'mixtral-1',
    source: 'mixtral',
    label: 'Mixtral — Guide technique',
    language: 'fr',
    text: `Les modèles d'intelligence artificielle basés sur l'architecture Mixture of Experts présentent des caractéristiques uniques. Il est essentiel de comprendre que ces modèles utilisent plusieurs sous-réseaux spécialisés. En effet, cette approche permet d'obtenir de meilleures performances tout en réduisant les coûts de calcul. Par ailleurs, la sélection dynamique des experts lors de l'inférence constitue un avantage considérable. De plus, cette architecture facilite la mise à l'échelle vers des modèles de très grande taille. En outre, les résultats expérimentaux démontrent une efficacité supérieure dans de nombreuses tâches. En résumé, les modèles MoE représentent une évolution prometteuse des architectures de langage.`,
  },
  {
    id: 'qwen-1',
    source: 'qwen',
    label: 'Qwen — Article de blog',
    language: 'fr',
    text: `L'intelligence artificielle continue d'évoluer à un rythme sans précédent. Il est fascinant de constater à quelle vitesse les nouvelles capacités émergent. En particulier, les modèles multilingues ont fait des progrès remarquables récemment. Il est important de mentionner que ces avancées bénéficient directement aux utilisateurs francophones. Par ailleurs, la qualité des générations en français s'est considérablement améliorée. De plus, les développements récents en matière de raisonnement logique ouvrent de nouvelles perspectives. En conclusion, l'avenir de l'IA multilingue s'annonce extrêmement prometteur et riche en possibilités.`,
  },
  {
    id: 'deepseek-1',
    source: 'deepseek',
    label: 'DeepSeek — Analyse approfondie',
    language: 'fr',
    text: `L'analyse des performances des modèles de langage révèle des tendances intéressantes. Il convient d'abord d'examiner les métriques d'évaluation standardisées. Ensuite, il est pertinent de comparer les résultats sur des benchmarks multilingues. Par ailleurs, les améliorations en matière de compréhension contextuelle sont notables. Il est également important de souligner les progrès dans la génération de code. De plus, les capacités de raisonnement mathématique ont significativement progressé. Enfin, l'intégration de mécanismes de chaîne de pensée améliore la fiabilité des réponses. Ainsi, l'évolution globale du domaine témoigne d'une maturation progressive des technologies.`,
  },
]

/** Get corpus entries for a specific source. */
export function getCorpusBySource(source: string): CorpusEntry[] {
  return EXTENDED_CORPUS.filter(e => e.source === source)
}

/** Get all unique sources in the corpus. */
export function getCorpusSources(): string[] {
  return [...new Set(EXTENDED_CORPUS.map(e => e.source))]
}