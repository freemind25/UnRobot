/**
 * Corpus de référence pour les tests de non-régression.
 *
 * Chaque texte est choisi pour couvrir un signal spécifique du moteur.
 * Les snapshots garantissent qu'un refactoring ne modifie pas les scores.
 */

// ── Textes FR ──────────────────────────────────────────────────

/** FR — Texte IA typique (connecteurs, emphase, structure parfaite). */
export const FR_AI_TYPICAL =
  "Il est important de noter que l'intelligence artificielle joue un rôle crucial dans notre société moderne. " +
  "En effet, elle permet de transformer de nombreux secteurs d'activité de manière significative. " +
  "Par ailleurs, les avancées récentes dans ce domaine sont remarquables. " +
  "Il convient de souligner que ces technologies offrent des opportunités sans précédent. " +
  "En conclusion, l'IA constitue un atout majeur pour l'avenir de notre économie.";

/** FR — Texte humain naturel (oralité, variations, imperfections). */
export const FR_HUMAN_NATURAL =
  "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. " +
  "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait beaucoup mieux ! " +
  "Enfin bon, c'est pas parfait non plus — j'ai eu un bug bizarre vers 3h du mat. " +
  "Bref, si vous avez le temps, essayez, mais prévoyez quand même un plan B.";

/** FR — Texte court (sous le seuil d'analyse). */
export const FR_SHORT = "Ceci est trop court.";

/** FR — Texte vide. */
export const FR_EMPTY = "";

/** FR — Texte mixte (phrases humaines + quelques tics IA). */
export const FR_MIXED =
  "La réunion de mardi était productive. On a décidé de revoir le planning pour le sprint prochain. " +
  "Il est important de souligner que la communication a été excellente. " +
  "Sophie a proposé une approche intéressante, du coup on va tester ça la semaine prochaine. " +
  "Cette démarche permettra sans doute d'améliorer nos résultats.";

/** FR — Texte académique IA (formel, structure rigide). */
export const FR_ACADEMIC_AI =
  "Il convient de noter que cette approche méthodologique présente plusieurs avantages considérables. " +
  "Tout d'abord, elle permet d'analyser les données de manière systématique et rigoureuse. " +
  "Ensuite, elle offre un cadre théorique solide pour interpréter les résultats obtenus. " +
  "Il est essentiel de comprendre que ces findings ouvrent la voie à de nouvelles perspectives de recherche. " +
  "Force est de constater que cette étude contribue de manière significative au domaine.";

/** FR — Texte IA humanisé (tentative de rendre IA plus naturel). */
export const FR_AI_HUMANIZED =
  "L'IA, c'est vrai, elle change pas mal de choses. Au fond, le truc c'est que " +
  "c'est pas juste de la technologie — c'est surtout les gens qui s'en servent. " +
  "Je pense qu'il faut relativiser. D'après ce que j'ai vu, " +
  "les résultats sont plutôt prometteurs, même si on est encore loin du compte. " +
  "En gros, restons prudents mais ouverts.";

// ── Textes EN ──────────────────────────────────────────────────

/** EN — AI text with classic AI patterns. */
export const EN_AI_TYPICAL =
  "In today's rapidly evolving digital landscape, it is important to leverage cutting-edge solutions " +
  "that drive meaningful transformation. This innovative approach plays a crucial role in shaping " +
  "the future of our industry. It is worth noting that these groundbreaking developments offer " +
  "unprecedented opportunities for growth. Let that sink in. The bottom line is clear: embracing " +
  "this paradigm shift is essential for staying ahead of the curve.";

/** EN — Human text (casual, varied). */
export const EN_HUMAN_NATURAL =
  "So I tried this thing yesterday. Took forever to load at first — honestly almost gave up. " +
  "But then I left it running overnight and when I checked this morning? Way better. " +
  "Still not perfect though, hit some weird bug around 3am. " +
  "Anyway, if you've got time give it a shot. Just maybe have a backup plan ready.";

// ── Corpus complet pour snapshot ────────────────────────────────

export const SNAPSHOT_CORPUS = [
  { id: "fr-ai-typical", text: FR_AI_TYPICAL, lang: "fr" },
  { id: "fr-human-natural", text: FR_HUMAN_NATURAL, lang: "fr" },
  { id: "fr-short", text: FR_SHORT, lang: "fr" },
  { id: "fr-empty", text: FR_EMPTY, lang: "fr" },
  { id: "fr-mixed", text: FR_MIXED, lang: "fr" },
  { id: "fr-academic-ai", text: FR_ACADEMIC_AI, lang: "fr" },
  { id: "fr-ai-humanized", text: FR_AI_HUMANIZED, lang: "fr" },
  { id: "en-ai-typical", text: EN_AI_TYPICAL, lang: "en" },
  { id: "en-human-natural", text: EN_HUMAN_NATURAL, lang: "en" },
] as const;

/** Textes longs pour les tests de performance. */
export const LONG_TEXT = Array.from({ length: 200 }, (_, i) =>
  `Paragraphe numéro ${i + 1}. ${i % 3 === 0 ? "Il est important de noter que" : "On peut dire que"} ` +
  `ce contenu sert à vérifier le bon fonctionnement du moteur d'analyse sur des textes de grande taille.`
).join("\n\n");