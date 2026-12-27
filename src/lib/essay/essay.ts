import { Source, Style, formatCitation, searchWorks } from "./citations";

export const DEMO_SOURCES = (topic: string): Source[] => [
  { author: "Dupont, Marie", year: 2024, title: `${topic.charAt(0).toUpperCase() + topic.slice(1)} : enjeux et perspectives`, container: "Revue des Sciences de l'Éducation", type: "Article de revue" },
  { author: "Martin, Jean & Lefèvre, Sophie", year: 2023, title: `Comprendre ${topic.toLowerCase()} dans le contexte actuel`, container: "Éditions Universitaires", type: "Livre" },
  { author: "Bernard, Karim", year: 2024, title: `Étude empirique sur ${topic.toLowerCase()}`, container: "Journal de Recherche Appliquée", type: "Article de revue" },
  { author: "Moreau, Claire", year: 2022, title: `${topic.charAt(0).toUpperCase() + topic.slice(1)} : revue de littérature`, container: "Rapport de recherche", type: "Rapport" },
];

export interface OutlineItem { title: string; desc: string; }

export function buildOutline(topic: string, type: string): OutlineItem[] {
  return [
    { title: "Introduction", desc: `Présentation du sujet : ${topic}. Problématique et annonce du plan.` },
    { title: "Partie 1 — Contexte et définitions", desc: `Définir les concepts clés liés à ${topic.toLowerCase()} et situer le débat.` },
    { title: "Partie 2 — Analyse et arguments", desc: "Développer les arguments principaux, avec exemples et données." },
    { title: "Partie 3 — Limites et perspectives", desc: "Discuter les limites, contre-arguments et pistes futures." },
    { title: "Conclusion", desc: "Synthèse, réponse à la problématique et ouverture." },
  ];
}

export function buildEssay(topic: string): string {
  const t = topic || "le sujet étudié";
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const lc = (s: string) => s.toLowerCase();
  const intro = `Introduction\n\n${cap(t)} constitue un sujet central dans le débat actuel. Ce travail vise à analyser le sujet de manière structurée et documentée. La problématique qui se pose est la suivante : dans quelle mesure ${lc(t)} influence-t-il les pratiques et les résultats observés ? Pour répondre, nous définirons d'abord le contexte, puis nous analyserons les arguments principaux avant d'envisager les limites et les perspectives. [1]`;
  const p1 = `1. Contexte et définitions\n\nPour comprendre ${lc(t)}, il est nécessaire de clarifier les termes employés. Le contexte actuel est marqué par une évolution rapide, qui rend l'analyse d'autant plus importante. Les travaux récents montrent que ${lc(t)} ne peut être réduit à une seule dimension : il recouvre des enjeux à la fois pratiques, théoriques et sociaux. [2] Cette clarification permet de poser des bases solides pour la suite de l'analyse.`;
  const p2 = `2. Analyse et arguments\n\nL'analyse révèle plusieurs arguments convergents. D'une part, ${lc(t)} présente des avantages mesurables, notamment en termes d'efficacité et d'accessibilité. D'autre part, il soulève des questions de qualité, d'équité et de durabilité qui méritent une attention particulière. Les études empiriques confirment que les effets observés varient selon les contextes, ce qui invite à une approche nuancée plutôt qu'à un jugement définitif. [3]`;
  const p3 = `3. Limites et perspectives\n\nToutefois, cette analyse comporte des limites. Les données disponibles restent partielles et les résultats peuvent dépendre des méthodes employées. Il serait donc imprudent de généraliser sans précaution. Néanmoins, les perspectives ouvertes par ${lc(t)} sont prometteuses : une recherche plus approfondie, des données plus robustes et une évaluation continue permettront d'affiner notre compréhension. [4]`;
  const concl = `Conclusion\n\nEn conclusion, ${lc(t)} apparaît comme un sujet complexe et évolutif. L'analyse menée montre que ses effets sont réels mais contextuels, et que seule une approche rigoureuse et documentée permet d'en tirer des conclusions fiables. Ce travail ouvre la voie à de futures recherches et invite à poursuivre la réflexion de manière critique et constructive.`;
  return [intro, p1, p2, p3, concl].join("\n\n");
}

export interface EssayResult {
  outline: OutlineItem[];
  essay: string;
  stats: { words: number; paragraphs: number; readTime: string };
  sources: (Source & { typeFR?: string })[];
  bibliography: string;
  sourceMode: "crossref" | "demo";
}


export async function generateEssay(opts: {
  topic: string;
  type: string;
  length: string;
  tone: string;
  style: Style;
  useCrossref: boolean;
}): Promise<EssayResult> {
  const outline = buildOutline(opts.topic, opts.type);
  const essay = buildEssay(opts.topic);

  let sources: (Source & { typeFR?: string })[] = [];
  let sourceMode: "crossref" | "demo" = "demo";
  if (opts.useCrossref) {
    sources = await searchWorks(opts.topic, 4);
    if (sources.length >= 2) sourceMode = "crossref";
    else sources = [];
  }
  if (!sources.length) sources = DEMO_SOURCES(opts.topic);

  const bibliography = sources.map((s, i) => `[${i + 1}] ${formatCitation(s, opts.style)}`).join("\n\n");
  const words = essay.split(/\s+/).filter(Boolean).length;
  return {
    outline, essay,
    stats: { words, paragraphs: 5, readTime: `${Math.max(1, Math.round(words / 200))} min` },
    sources, bibliography, sourceMode,
  };
}
