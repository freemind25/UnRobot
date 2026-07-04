/**
 * Goal Profiles Engine — compare a text fingerprint against writing style targets.
 * UnRobot guides the user WITHOUT generating text, only comparing.
 */

// ── Types ────────────────────────────────────────────────────────────────────

/** The 6 dimensions used across UnRobot fingerprinting */
export interface FingerprintBounds {
  sentenceLength: [number, number];
  vocabularyDensity: [number, number];
  connectorRate: [number, number];
  repetitionRate: [number, number];
  complexity: [number, number];
  personalMarkers: [number, number];
}

export interface GoalProfile {
  id: string;
  label: string;
  description: string;
  icon: string;
  target: FingerprintBounds;
  tips: string[];
}

export interface GoalProfileComparison {
  profile: GoalProfile;
  overallMatch: number;
  dimensions: Array<{
    dimension: keyof FingerprintBounds;
    current: number;
    targetRange: [number, number];
    match: number;
    status: "within_range" | "above" | "below";
    tip: string;
  }>;
  recommendations: string[];
}

// ── Profiles Data ────────────────────────────────────────────────────────────

const PROFILES: GoalProfile[] = [
  {
    id: "chercheur",
    label: "Chercheur",
    description: "Style académique et scientifique, phrases longues et vocabulaire technique",
    icon: "GraduationCap",
    target: {
      sentenceLength: [18, 30],
      vocabularyDensity: [0.55, 0.75],
      connectorRate: [0.08, 0.15],
      repetitionRate: [0.02, 0.08],
      complexity: [5.5, 7.5],
      personalMarkers: [0.01, 0.05],
    },
    tips: [
      "Utilisez des phrases longues et complexes pour exprimer des relations entre les idées.",
      "Privilégiez le vocabulaire technique et les termes spécialisés de votre domaine.",
      "Limitez les pronoms personnels et privilégiez la forme impersonnelle.",
      "Multipliez les connecteurs logiques pour articuler votre raisonnement.",
      "Maintenez une complexité lexicale élevée avec des mots longs et précis.",
    ],
  },
  {
    id: "journaliste",
    label: "Journaliste",
    description: "Style factuel et direct, phrases courtes et claires",
    icon: "Newspaper",
    target: {
      sentenceLength: [10, 18],
      vocabularyDensity: [0.45, 0.60],
      connectorRate: [0.06, 0.12],
      repetitionRate: [0.02, 0.07],
      complexity: [4.0, 5.5],
      personalMarkers: [0.01, 0.05],
    },
    tips: [
      "Allez droit au but : une idée par phrase autant que possible.",
      "Préférez les phrases courtes pour maximiser la lisibilité.",
      "Évitez le jargon technique, optez pour un vocabulaire accessible.",
      "Utilisez la voix active pour dynamiser votre prose.",
      "Réduisez les connecteurs au strict nécessaire pour garder le rythme.",
    ],
  },
  {
    id: "essayiste",
    label: "Essayiste",
    description: "Style réflexif et nuancé, alliant profondeur et fluidité",
    icon: "BookOpen",
    target: {
      sentenceLength: [15, 25],
      vocabularyDensity: [0.50, 0.68],
      connectorRate: [0.08, 0.14],
      repetitionRate: [0.02, 0.08],
      complexity: [5.0, 6.5],
      personalMarkers: [0.04, 0.12],
    },
    tips: [
      "Développez votre pensée en variant les rythmes de phrase.",
      "Utilisez la première personne avec parcimonie pour ancrer le propos.",
      "Mélangez phrases courtes et longues pour créer un effet de respiration.",
      "Employez un vocabulaire riche mais sans ostentation.",
      "Introduisez des nuances et des distinctions subtiles dans votre argumentation.",
    ],
  },
  {
    id: "vulgarisateur",
    label: "Vulgarisateur",
    description: "Style pédagogique, rendant le complexe accessible à tous",
    icon: "Lightbulb",
    target: {
      sentenceLength: [10, 16],
      vocabularyDensity: [0.45, 0.60],
      connectorRate: [0.10, 0.18],
      repetitionRate: [0.02, 0.08],
      complexity: [4.0, 5.0],
      personalMarkers: [0.05, 0.14],
    },
    tips: [
      "Simplifiez le vocabulaire technique ou expliquez-le dès le premier usage.",
      "Utilisez des analogies et des métaphores pour illustrer vos propos.",
      "Faites des phrases courtes et limitez chaque phrase à une seule idée.",
      "Adressez-vous au lecteur avec « vous » pour créer de la proximité.",
      "Multipliez les connecteurs explicatifs (car, donc, par exemple) pour guider la compréhension.",
    ],
  },
  {
    id: "propre-style",
    label: "Propre style",
    description: "Comparez votre texte à votre propre empreinte stylistique enregistrée",
    icon: "Fingerprint",
    target: {
      sentenceLength: [5, 40],
      vocabularyDensity: [0.30, 0.85],
      connectorRate: [0.03, 0.22],
      repetitionRate: [0.01, 0.15],
      complexity: [3.5, 8.0],
      personalMarkers: [0.0, 0.20],
    },
    tips: [
      "Votre style est unique — utilisez cette comparaison pour le préserver.",
      "Conservez votre voix authentique tout en améliorant la cohérence.",
      "Repérez les écarts inhabituels qui pourraient trahir une réécriture externe.",
      "Votre profil sera affiné à mesure que vous enregistrez plus de textes.",
    ],
  },
];

// ── Dimension metadata for French labels ──────────────────────────────────────

const DIM_LABELS: Record<keyof FingerprintBounds, { name: string; unit: string }> = {
  sentenceLength: { name: "longueur de phrase", unit: "mots" },
  vocabularyDensity: { name: "densité lexicale", unit: "TTR" },
  connectorRate: { name: "taux de connecteurs", unit: "" },
  repetitionRate: { name: "taux de répétition", unit: "" },
  complexity: { name: "complexité lexicale", unit: "caractères" },
  personalMarkers: { name: "marqueurs personnels", unit: "" },
};

// ── Public API ────────────────────────────────────────────────────────────────

/** Get all available goal profiles */
export function getGoalProfiles(): GoalProfile[] {
  return [...PROFILES];
}

/** Get a single profile by id */
export function getGoalProfile(id: string): GoalProfile | undefined {
  return PROFILES.find((p) => p.id === id);
}

/** Compare a text's fingerprint against a goal profile */
export function compareToGoal(
  currentFingerprint: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  },
  profile: GoalProfile,
): GoalProfileComparison {
  const dimKeys = Object.keys(profile.target) as (keyof FingerprintBounds)[];

  const dimensions = dimKeys.map((dim) => {
    const [min, max] = profile.target[dim];
    const current = currentFingerprint[dim];
    const range = max - min || 1;

    let match: number;
    let status: "within_range" | "above" | "below";

    if (current >= min && current <= max) {
      match = 100;
      status = "within_range";
    } else if (current > max) {
      match = Math.max(0, 100 - ((current - max) / range) * 100);
      status = "above";
    } else {
      match = Math.max(0, 100 - ((min - current) / range) * 100);
      status = "below";
    }

    const tip = buildDimensionTip(dim, current, [min, max], status);
    const targetRange: [number, number] = [min, max];

    return { dimension: dim, current, targetRange, match, status, tip };
  });

  const overallMatch =
    dimensions.reduce((sum, d) => sum + d.match, 0) / dimensions.length;

  const recommendations = buildRecommendations(dimensions);

  return { profile, overallMatch, dimensions, recommendations };
}

// ── Internal helpers ──────────────────────────────────────────────────────────

function buildDimensionTip(
  dim: keyof FingerprintBounds,
  current: number,
  [min, max]: [number, number],
  status: "within_range" | "above" | "below",
): string {
  const { name, unit } = DIM_LABELS[dim];

  if (status === "within_range") {
    return `Votre ${name} (${current}${unit ? " " + unit : ""}) est dans la cible [${min}, ${max}].`;
  }

  if (status === "above") {
    return `Votre ${name} est trop élevée (${current} vs max ${max}${unit ? " " + unit : ""}).`;
  }

  return `Votre ${name} est trop faible (${current} vs min ${min}${unit ? " " + unit : ""}).`;
}

function buildRecommendations(
  dimensions: GoalProfileComparison["dimensions"],
): string[] {
  const sorted = [...dimensions].sort((a, b) => a.match - b.match);
  const worst = sorted.filter((d) => d.match < 100).slice(0, 3);

  return worst.map((d) => {
    const { name, unit } = DIM_LABELS[d.dimension];

    if (d.status === "above") {
      switch (d.dimension) {
        case "sentenceLength":
          return `Vos phrases sont plus longues que la cible (moy. ${d.current} vs max ${d.targetRange[1]}). Essayez de découper certaines phrases.`;
        case "vocabularyDensity":
          return `Votre densité lexicale est trop forte (${(d.current * 100).toFixed(0)}% vs max ${(d.targetRange[1] * 100).toFixed(0)}%). Utilisez des mots plus courants ponctuellement.`;
        case "connectorRate":
          return `Vous utilisez trop de connecteurs (${(d.current * 100).toFixed(1)}% vs max ${(d.targetRange[1] * 100).toFixed(1)}%). Allégez vos transitions.`;
        case "repetitionRate":
          return `Votre taux de répétition est élevé (${(d.current * 100).toFixed(1)}% vs max ${(d.targetRange[1] * 100).toFixed(1)}%). Variez votre vocabulaire.`;
        case "complexity":
          return `Votre complexité lexicale est trop forte (moy. ${d.current} vs max ${d.targetRange[1]}). Simplifiez certains termes.`;
        case "personalMarkers":
          return `Vos marqueurs personnels sont trop fréquents (${(d.current * 100).toFixed(1)}% vs max ${(d.targetRange[1] * 100).toFixed(1)}%). Réduisez l'usage de la première personne.`;
      }
    }

    if (d.status === "below") {
      switch (d.dimension) {
        case "sentenceLength":
          return `Vos phrases sont trop courtes (moy. ${d.current} vs min ${d.targetRange[0]}). Enrichissez-les en ajoutant des subordonnées ou des précisions.`;
        case "vocabularyDensity":
          return `Votre densité lexicale est faible (${(d.current * 100).toFixed(0)}% vs min ${(d.targetRange[0] * 100).toFixed(0)}%). Diversifiez votre vocabulaire.`;
        case "connectorRate":
          return `Vous utilisez peu de connecteurs (${(d.current * 100).toFixed(1)}% vs min ${(d.targetRange[0] * 100).toFixed(1)}%). Ajoutez des transitions pour lier vos idées.`;
        case "repetitionRate":
          return `Votre taux de répétition est faible — c'est généralement positif. Continuez à varier votre vocabulaire.`;
        case "complexity":
          return `Votre complexité lexicale est faible (moy. ${d.current} vs min ${d.targetRange[0]}). Introduisez des termes plus précis ou spécialisés.`;
        case "personalMarkers":
          return `Vos marqueurs personnels sont rares (${(d.current * 100).toFixed(1)}% vs min ${(d.targetRange[0] * 100).toFixed(1)}%). N'hésitez pas à introduire davantage de subjectivité si le style le permet.`;
      }
    }

    return `Ajustez votre ${name} (${d.current} → cible [${d.targetRange[0]}, ${d.targetRange[1]}]).`;
  });
}