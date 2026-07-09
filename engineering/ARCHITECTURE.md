# UnRobot — Spécification d'Architecture

## 1. Vue d'ensemble

UnRobot est une application web monopage dédiée à l'analyse linguistique forensique : détection d'IA, humanisation de texte, profilage stylistique et suivi de l'évolution de l'écriture. L'architecture repose sur trois piliers complémentaires :

```
UnRobot
├── LIC (Linguistic Intelligence Core)
│   ├── 20 modules d'analyse (17 pondérés + 3 observation)
│   ├── Moteur de motifs (regex + staccato)
│   ├── Système de preuves (détails, checklist, SUCKS)
│   └── Moteur forensique (8 indicateurs)
├── LKE (Linguistic Knowledge Engine)
│   ├── Knowledge Packs (import / export)
│   ├── Poids par mode (académique, créatif, journalistique, technique)
│   └── Mode Recherche
└── PLI (Personal Linguistic Intelligence)
    ├── Empreinte stylistique (6 dimensions)
    ├── Profils d'objectif (5 profils)
    ├── Moteur d'évolution (suivi temporel)
    ├── Dérive de signature (analyse de dérive)
    └── Gestionnaire d'empreintes (IndexedDB)
```

Le **LIC** fournit le cœur algorithmique, le **LKE** gère la connaissance linguistique configurable, et le **PLI** assure la personnalisation et le suivi longitudinal de l'écriture.

---

## 2. Stack technique

| Couche | Technologie | Rôle |
|---|---|---|
| Framework | React 19 | Rendu UI, composants fonctionnels |
| Langage | TypeScript (strict) | Typage statique, sécurité à la compilation |
| Build | Vite | Bundling rapide, HMR, optimisation de production |
| Styles | Tailwind CSS 4 | Utilitaires CSS, thème personnalisé |
| Composants UI | shadcn/ui (Radix UI) | Composants accessibles et composables |
| Icônes | Lucide React | Icônes vectorielles |
| Routage | React Router v6 | Navigation SPA |
| État | React Context + `useState` | État global de l'analyse |
| Stockage | IndexedDB + localStorage | Empreintes (IndexedDB), historique et mode recherche (localStorage) |
| ML | ONNX Runtime Web | Modèles de détection optionnels |
| Notifications | Sonner | Toasts non intrusifs |
| Requêtes | TanStack Query | Cache, déduplication, revalidation |
| Tests | Vitest | Tests unitaires et benchmarks |

---

## 3. Structure du code

```
src/
├── components/
│   ├── AppShell.tsx                 # Layout principal + barre latérale
│   ├── ErrorBoundary.tsx            # Capture d'erreurs réactive
│   ├── ui/                          # Composants shadcn/ui
│   └── TextCleaner/                 # Composants métier (36 fichiers)
│       ├── AIAnalysis.tsx           # Affichage des résultats d'analyse
│       ├── StyleDistancePanel.tsx    # Visualisation distance stylistique
│       ├── ConsistencyLabPanel.tsx   # Laboratoire de cohérence
│       ├── WritingCoachPanel.tsx     # Coach d'écriture
│       ├── GoalProfilesPanel.tsx     # Profils d'objectif
│       ├── EvolutionPanel.tsx        # Suivi temporel
│       ├── SignatureDriftPanel.tsx   # Analyse de dérive
│       ├── FingerprintManager.tsx    # Gestion des empreintes IndexedDB
│       ├── SentenceTimeline.tsx      # Timeline des phrases
│       ├── EvidenceGraph.tsx         # Graphique de preuves
│       └── ResearchModeToggle.tsx    # Bascule mode recherche
├── contexts/
│   └── AnalysisContext.tsx           # État global d'analyse partagé
├── hooks/
│   ├── useAIDetector.ts             # Hook de détection IA
│   ├── useMLDetector.ts             # Hook du modèle ONNX
│   └── usePlagiarism.ts             # Hook de détection de plagiat
├── lib/
│   ├── textAnalysis.ts              # Orchestrateur principal
│   ├── analysisRegistry.ts          # Registre des 20 modules LIC
│   ├── AnalysisModule.ts            # Contrat d'interface des modules
│   ├── mod*.ts                      # 20 modules d'analyse
│   ├── styleDistance.ts             # Moteur de distance stylistique
│   ├── consistencyLab.ts            # Moteur de cohérence
│   ├── writingCoach.ts              # Moteur du coach d'écriture
│   ├── goalProfiles.ts              # 5 profils d'objectif
│   ├── evolutionEngine.ts           # Suivi d'évolution temporel
│   ├── signatureDrift.ts            # Explications de dérive
│   ├── modStyleDrift.ts             # Comparaison empreintes × dérive
│   ├── researchMode.ts              # Mode académique
│   ├── fingerprintDB.ts             # Stockage IndexedDB
│   ├── humanizationV2.ts            # Moteur d'humanisation v2
│   ├── humanizationDetector.ts      # Détection d'humanisation (12 sous-scores)
│   ├── forensicsEngine.ts           # Moteur forensique (8 indicateurs)
│   ├── knowledgeEngine.ts           # Moteur de Knowledge Packs
│   ├── patternEngine.ts             # Détection de motifs IA
│   ├── plagiarism/                  # Détection de plagiat (MinHash)
│   ├── ml/                          # Service de modèle ONNX
│   ├── knowledge/                   # Packs de connaissance LIC
│   │   ├── registry.ts              # API singleton LIC
│   │   ├── metrics.ts               # Configurations des métriques
│   │   ├── evidence.ts              # Règles de détail, checklist, forensique
│   │   ├── humanization.ts          # Connaissance d'humanisation
│   │   ├── phrases.ts               # Expressions IA + connecteurs pondérés
│   │   ├── patterns-fr.ts           # Motifs IA français
│   │   ├── patterns-en.ts           # Motifs IA anglais
│   │   └── types.ts                 # Types TypeScript
│   └── __tests__/                   # Tests et benchmarks
└── pages/
    ├── Analyse.tsx                  # 5 onglets : Analyse, Métriques, Preuves, Checklist, SUCKS
    ├── Intelligence.tsx             # 7+ sections : Humanize, Profile, Coach, Fingerprints, Goals, Evolution
    ├── Forensics.tsx                # 7 onglets : Corrections, Plagiariat, Timeline, Simulation, Heatmap, Distance, Dérive
    ├── Labs.tsx                     # 4 onglets : Dashboard, History, Profile
    └── InnovationCenter.tsx         # Gestion des Knowledge Packs
```

---

## 4. Patterns architecturaux

### 4.1 Interface AnalysisModule

Chaque module d'analyse implémente un contrat uniforme :

```typescript
interface AnalysisModule {
  id: string;           // Identifiant unique, ex. "burstiness", "vocabulary"
  label: string;        // Intitulé français, ex. "Variation des phrases"
  weight: number;       // Pondération 0–1 dans le score composite
  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult;
}
```

Cette interface permet l'enregistrement dynamique dans le registre, l'itération séquentielle et l'agrégation pondérée. Les 20 modules sont enregistrés dans `analysisRegistry.ts` et exécutés par `textAnalysis.ts`.

### 4.2 Contexte d'analyse partagé

Un `AnalysisContext` est calculé une seule fois puis passé à chaque module, évitant les recalculs redondants :

```typescript
interface AnalysisContext {
  sentences: string[];            // Phrases segmentées
  words: string[];                // Mots tokenisés
  sentenceLengths: number[];      // Longueur de chaque phrase
  wordFreq: Map<string, number>;  // Fréquence lexicale
  uniqueWords: Set<string>;       # Vocabulaire unique
  textLength: number;             # Longueur totale en caractères
}
```

### 4.3 Singleton LIC

Le registre de connaissance (`src/lib/knowledge/registry.ts`) exporte un singleton `knowledge` qui centralise tous les seuils, poids et règles. L'algorithme n'accède jamais à des valeurs en dur : il interroge `knowledge.metric(id)`, `knowledge.weight(id)`, `knowledge.details(id)` ou `knowledge.forensics()`. Les sous-registres (`metrics.ts`, `evidence.ts`, `humanization.ts`, `phrases.ts`, `patterns-fr.ts`, `patterns-en.ts`) alimentent ce singleton au chargement.

---

## 5. Moteurs d'analyse

### 5.1 Modules LIC (20 modules)

Dix-sept modules pondérés alimentent le score composite (burstiness, vocabulaire, longueur de phrases, connecteurs, répétitions, complexité, marqueurs personnels, etc.). Trois modules d'observation fournissent des données sans influencer le score final.

### 5.2 Moteur de motifs (`patternEngine.ts`)

Exécute des expressions régulières ciblées et l'algorithme *staccato* pour détecter les constructions syntaxiques caractéristiques de l'IA. Les motifs sont définis dans `patterns-fr.ts` et `patterns-en.ts` et injectés via le LIC.

### 5.3 Moteur forensique (`forensicsEngine.ts`)

Produit huit indicateurs forensiques : corrections typographiques, ratio de ponctuation, distribution des longueurs de phrases, uniformité lexicale, densité de connecteurs, etc.

### 5.4 Détection d'humanisation (`humanizationDetector.ts`)

Calcule douze sous-scores mesurant le degré d'humanisation perçue d'un texte : naturel des transitions, variété émotionnelle, imperfections stylistiques, cohérence tonale, etc.

### 5.5 Distance stylistique (`styleDistance.ts`)

Calcule la similarité cosinus entre deux empreintes stylistiques dans un espace à six dimensions normalisées. Permet de comparer un texte à une empreinte de référence.

### 5.6 Laboratoire de cohérence (`consistencyLab.ts`)

Analyse la cohérence interne d'un texte long en découpant les segments et en mesurant la variance des métriques stylistiques entre les sections.

### 5.7 Coach d'écriture (`writingCoach.ts`)

Génère des recommandations actionnables basées sur les métriques du LIC, adaptées au profil d'objectif sélectionné.

### 5.8 Profils d'objectif (`goalProfiles.ts`)

Cinq profils prédéfinis (académique, créatif, journalistique, technique, conversationnel) ajustent les seuils et les pondérations pour orienter l'analyse vers un style cible.

### 5.9 Moteur d'évolution (`evolutionEngine.ts`)

Suit les variations des empreintes stylistiques dans le temps, en s'appuyant sur l'historique stocké dans IndexedDB, pour détecter des tendances ou des ruptures.

### 5.10 Dérive de signature (`signatureDrift.ts` + `modStyleDrift.ts`)

Identifie et explique les écarts entre l'empreinte courante et l'empreinte de référence, en produisant des diagnostics dimension par dimension.

---

## 6. Système de Knowledge

### 6.1 Packs de connaissance

Le LKE (`knowledgeEngine.ts`) gère des packs de connaissance importables et exportables. Chaque pack peut redéfinir des seuils, des poids, des motifs ou des règles. L'`InnovationCenter` (page dédiée) permet de créer, éditer et partager ces packs.

### 6.2 Poids par mode

Quatre modes prédéfinis ajustent les pondérations du LIC : académique, créatif, journalistique et technique. Le mode actif est persisté dans `localStorage`.

### 6.3 Mode Recherche

Activé via `ResearchModeToggle`, ce mode active des seuils plus stricts et des indicateurs supplémentaires adaptés au contexte académique (détection de paraphrase, vérification d'originalité renforcée).

---

## 7. Empreinte stylistique

L'empreinte stylistique est un vecteur à six dimensions, chacune normalisée dans un intervalle défini :

| Dimension | Description | Plage |
|---|---|---|
| `sentenceLength` | Longueur moyenne des phrases (mots) | [5, 40] |
| `vocabularyDensity` | Taux de richesse lexicale (TTR) | [0, 1] |
| `connectorRate` | Ratio connecteurs / mots | [0, 0.15] |
| `repetitionRate` | 1 − (hapax / mots uniques) | [0, 1] |
| `complexity` | Longueur moyenne des mots (caractères) | [3, 8] |
| `personalMarkers` | Taux de pronoms personnels | [0, 0.5] |

La normalisation projette chaque dimension dans [0, 1] avant de calculer la similarité cosinus entre deux empreintes. Cette distance est utilisée par le moteur de style, le suivi d'évolution et l'analyse de dérive.

---

## 8. Flux de données de bout en bout

```
1. Saisie utilisateur
       │
2. analyzeText() construit un AnalysisContext partagé
       │
3. 20 modules LIC exécutés séquentiellement → scores + données
       │
4. PatternEngine applique les regex et staccato → patternPoints
       │
5. LIC knowledge fournit tous les seuils et poids
       │
6. Score composite = Σ(score_i × weight_i) + patternPoints
       │
7. HumanizationDetector calcule 12 sous-scores
       │
8. ForensicsEngine produit 8 indicateurs
       │
9. Résultat consolidé → AIAnalysisResult
       │
10. Components rendent les résultats (onglets, graphiques, timeline)
```

Les hooks (`useAIDetector`, `useMLDetector`, `usePlagiarism`) encapsulent ce flux et exposent un état réactif aux composants via `AnalysisContext`.

---

## 9. Design System

La charte graphique repose sur un dualisme IA / humain :

- **Violet `#6B4FBB`** : côté IA, utilisé pour les scores élevés et les alertes.
- **Ambré `#C17F4A`** : côté humain, utilisé pour les scores faibles et les validations.
- **Feu tricolore** : vert (faible / humain), orange (moyen / mixte), rouge (élevé / IA).
- **Typographies** : `font-human` (serif, italique) pour le côté humain, `font-machine` (monospace) pour le côté machine.
- Les composants shadcn/ui sont personnalisés via Tailwind CSS 4 pour respecter cette palette.

---

## 10. Points d'extension

### Ajouter un module d'analyse

1. Créer un fichier `src/lib/modNouveauModule.ts` implémentant `AnalysisModule`.
2. L'enregistrer dans `analysisRegistry.ts` avec son `id`, `label` et `weight`.
3. Ajouter la configuration dans `src/lib/knowledge/metrics.ts` (seuils, description).
4. Le module est automatiquement intégré au pipeline `analyzeText()`.

### Ajouter un Knowledge Pack

1. Définir un objet conforme au type `KnowledgePack` dans `src/lib/knowledge/types.ts`.
2. L'importer via le moteur `knowledgeEngine.ts` ou l'interface `InnovationCenter`.
3. Les valeurs du pack écrasent les défauts du singleton LIC au chargement.

### Ajouter une page

1. Créer un composant dans `src/pages/NouvellePage.tsx`.
2. L'enregistrer dans le routeur React Router dans `AppShell.tsx`.
3. Ajouter l'entrée dans la barre de navigation latérale.
4. Accéder à l'état global via le hook `useAnalysis()` exposé par `AnalysisContext.tsx`.