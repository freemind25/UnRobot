# UnRobot — Software & Scientific Requirements Specification

> **Version** : 1.0 · **Date** : 2025 · **Statut** : Document de référence
> **Langue** : Français · **Stack** : React 19 + Vite + TypeScript + shadcn/ui
> **Philosophie** : 100 % local, 0 dépendance cloud, 0 boîte noire

---

## 01. Vision

### Mission

Construire le premier laboratoire d'intelligence linguistique **100 % local**, scientifiquement explicable, capable d'analyser, humaniser, expliquer et améliorer un texte **sans aucune dépendance cloud**. UnRobot ne se contente pas de détecter : il **comprend**, **mesure**, **protège** et **améliore** l'identité linguistique de chaque auteur.

### Positionnement

UnRobot **n'est pas** un « AI detector ». C'est une plateforme **PLI (Personal Linguistic Intelligence)** qui va bien au-delà de la simple détection binaire. Là où un détecteur classique se limite à un pourcentage vague, UnRobot :

- **Mesure** l'identité linguistique à travers un profil 6D (Writing DNA)
- **Suit** son évolution dans le temps via un moteur d'évolution temporel
- **Protège** cette identité en détectant la dérive de signature et les tentatives d'humanisation
- **Améliore** l'écriture via un Writing Coach fondé sur des principes linguistiques
- **Explique** chaque score, chaque preuve, chaque recommandation en langage naturel

### Principes Produit

| ID | Principe | Description |
|----|----------|-------------|
| **PR-001** | Offline First | Toute l'analyse s'exécute intégralement dans le navigateur. Aucune donnée ne quitte la machine de l'utilisateur. Le code serveur n'existe que pour servir le SPA statique. |
| **PR-002** | Privacy by Design | Zéro télémétrie, zéro collecte, zéro cookies tiers. Les empreintes linguistiques sont stockées exclusivement en IndexedDB local. Aucun identifiant unique n'est généré. |
| **PR-003** | No Black Box | Chaque score est traçable à une formule mathématique, une règle linguistique ou une preuve textuelle. Il n'existe aucun « magic number » non documenté. |
| **PR-004** | Every Score Must Be Explainable | Chaque résultat numérique est accompagné d'une explication en langage naturel compréhensible par un non-spécialiste. Les preuves citent les passages exacts du texte analysé. |
| **PR-005** | Scientific Before Marketing | Les métriques sont fondées sur des principes linguistiques et statistiques établis (Zipf, Shannon, coefficient de variation, TTR), pas sur des effets marketing ou des seuils arbitraires. |
| **PR-006** | Knowledge Evolves Faster Than Code | Le système de Knowledge Packs (LIC) permet de mettre à jour les seuils, poids, patterns et recommandations sans modifier une seule ligne de code applicatif. |
| **PR-007** | Reproducibility | L'analyse est purement déterministe : mêmes entrées, mêmes résultats. Aucun aléa, aucune graine aléatoire dans le pipeline d'analyse principal. |

### Architecture en trois piliers

Le système repose sur trois couches complémentaires :

- **LIC (Linguistic Intelligence Core)** — Le moteur d'analyse : 20+ modules de métriques, collecte de preuves, génération d'explications, production de rapports. C'est le cerveau calculatoire de la plateforme.
- **LKE (Linguistic Knowledge Engine)** — Le moteur de connaissances : tous les seuils, poids, règles, patterns, phrases et recommandations sont externalisés dans un système de registres importables/exportables (Knowledge Packs). C'est la mémoire configurable du système.
- **PLI (Personal Linguistic Intelligence)** — L'intelligence personnelle : empreintes 6D, profils utilisateur, suivi d'évolution dans le temps, dérive de signature. C'est la dimension personnelle et longitudinale de la plateforme.

---

## 02. Exigences Fonctionnelles

### Liste complète des exigences

| ID | Titre | Priorité | Statut | Module | Description |
|----|-------|----------|--------|--------|-------------|
| **FR-001** | Importer un texte | Critical | Implemented | `TextImporter` | Import de texte brut via saisie, copier-coller ou chargement de fichier. Supporte les textes de toute longueur (quelques mots à 100 000+ mots). Normalisation Unicode automatique. |
| **FR-002** | Analyser le texte via 20 modules LIC | Critical | Implemented | `analysisRegistry` | Orchestration des 20 modules d'analyse linguistique (17 pondérés, 3 observationnels). Chaque module reçoit un `AnalysisContext` partagé et produit un `ModuleResult` typé. |
| **FR-003** | Calculer les métriques composites | Critical | Implemented | `textAnalysis` | Agrégation pondérée des scores des 17 modules pondérés + contribution du Pattern Engine. Formule : `score = Σ(metricScore × weight) + min(maxPatternPoints, patternPoints)`, clampé à [0, 100]. |
| **FR-004** | Construire le Writing DNA (empreinte 6D) | High | Implemented | `styleModule` | Génération d'une empreinte vectorielle 6 dimensions : longueur de phrases, densité lexicale, taux de connecteurs, taux de répétition, complexité, marqueurs personnels. Stockée en IndexedDB. |
| **FR-005** | Détecter les patterns IA | High | Implemented | `patternEngine` | Détection de patterns récurrents caractéristiques de la génération IA via un moteur regex configuré (FR + EN). Chaque pattern possède une sévérité, un score de points et une suggestion de correction. |
| **FR-006** | Humaniser un texte (7 modes, 5 niveaux) | High | Implemented | `humanizationV2` | Transformation du texte selon 7 modes (Natural, Creative, Academic, Journalistic, Conversational, Technical, Minimal) et 5 niveaux d'intensité (Subtle à Aggressive). |
| **FR-007** | Afficher preuves et explications | Critical | Implemented | `AIAnalysis` | Présentation structurée de chaque résultat : score numérique, explication en langage naturel, preuves textuelles citées avec localisation dans le texte source. Zéro score sans explication. |
| **FR-008** | Afficher les recommandations du Writing Coach | Medium | Implemented | `writingCoach` | Recommandations personnalisées fondées sur les métriques faibles détectées. Chaque recommandation est catégorisée (rythme, vocabulaire, voix, structure) et accompagnée d'exemples concrets. |
| **FR-009** | Comparer deux textes (Style Distance) | Medium | Implemented | `styleDistance` | Calcul de la distance stylistique entre deux textes sur les 6 dimensions du Writing DNA. Visualisation radar comparative et interprétation des écarts significatifs. |
| **FR-010** | Analyser la cohérence interne (Consistency Lab) | Medium | Implemented | `consistencyLab` | Découpage du texte en sections et analyse de la variance intra-texte pour chaque métrique. Détection des ruptures de cohérence stylistique. |
| **FR-011** | Comparer à un profil cible (Goal Profiles) | Medium | Implemented | `goalProfiles` | Comparaison du texte analysé à un profil stylistique cible (stocké ou prédéfini). Indicateurs d'écart par dimension et recommandations d'alignement. |
| **FR-012** | Suivre l'évolution du style (Evolution Engine) | Medium | Implemented | `evolutionEngine` | Suivi longitudinal des empreintes 6D dans le temps. Visualisation de l'évolution de chaque dimension sur une timeline. Détection des tendances et inflexions. |
| **FR-013** | Détecter la dérive de signature (Signature Drift) | Medium | Implemented | `signatureDrift` / `modStyleDrift` | Mesure de l'écart entre l'empreinte courante et la moyenne historique de l'utilisateur. Alerte lorsque la dérive dépasse un seuil configurable. |
| **FR-014** | Détecter l'humanisation (4 classes) | High | Implemented | `humanizationDetector` | Classification en 4 classes : *human*, *ai*, *humanized_ai*, *paraphrased_ai*. Basée sur 12 sous-scores couvrant la variation syntaxique, la diversité lexicale, le rythme phrastique, et l'artificialité des marqueurs personnels. |
| **FR-015** | Analyse forensique avancée | High | Implemented | `forensicsEngine` | 8 indicateurs forensiques spécialisés : uniformité de ponctuation, diversité d'ouvertures de phrases, variance des longueurs de mots, et détection de traces d'humanizers automatiques. |
| **FR-016** | Mode Recherche académique | Medium | Implemented | `researchMode` | Activation d'un profil de poids spécialisé pour les textes académiques (pondération renforcée sur perplexity, réduction sur voice). Résultats exportables au format structuré. |
| **FR-017** | Exporter les résultats | Medium | Planned | — | Export des analyses complètes (scores, preuves, empreintes) aux formats JSON, CSV et PDF structuré. Inclut les métadonnées de version du Knowledge Pack utilisé. |
| **FR-018** | Knowledge Packs import/export | Medium | Implemented | `knowledgeEngine` | Import/export de packs de connaissances au format ZIP contenant les registres de métriques, patterns, seuils et recommandations. Permet la personnalisation complète sans toucher au code. |
| **FR-019** | Benchmark automatisé | Medium | Implemented | `benchmark` (test) | Suite de tests automatisés validant les performances temporelles (< 25 ms cumulées) et la stabilité des scores sur un corpus de référence (10 textes, 10 modules clés). |
| **FR-020** | Calcul du score SUCKS | High | Implemented | `textAnalysis` | Score composite multidimensionnel mesurant 5 qualités : *Specific* (spécificité), *Unique* (unicité), *Clear* (clarté), *Simple* (simplicité), *Sticky* (mémorabilité). Échelle 0–100. |
| **FR-021** | Détection de plagiat | Medium | Implemented | `plagiarity` / `MinHash` | Détection de similarité textuelle par hachage MinHash et comparaison de shingles. Indicateur de similarité brute et localisation des passages suspects. |
| **FR-022** | Fingerprint Manager (IndexedDB) | High | Implemented | `fingerprintDB` | Gestion complète du cycle de vie des empreintes : création, stockage, récupération, comparaison et suppression. Base IndexedDB avec index sur date et dimensions. |
| **FR-023** | Timeline forensique phrase par phrase | Medium | Implemented | `forensicsEngine` | Analyse forensique granulaire au niveau de la phrase. Visualisation en timeline de chaque indicateur forensique, permettant de localiser précisément les anomalies dans le texte. |
| **FR-024** | Heatmap de humanisation | Low | Planned | — | Visualisation en heatmap du niveau d'humanisation détecté, phrase par phrase. Coloration gradient indiquant les zones suspectes d'humanisation automatique. |
| **FR-025** | Simulation de détection multi-outils | Low | Planned | — | Estimation des scores que produiraient les principaux outils de détection IA externes sur le texte analysé. Basée sur une calibration empirique. |

---

## 03. Moteur Scientifique

Le cœur scientifique d'UnRobot repose sur le **LIC (Linguistic Intelligence Core)**, un ensemble de 20+ modules d'analyse organisés en cinq groupes. Chaque module implémente l'interface `AnalysisModule` et produit un résultat structuré avec score, preuves et explication.

### Groupe A — Modules Pondérés (17 modules, contributeurs au score composite)

Ces modules reçoivent un poids dans la formule de score composite. La somme des poids est normalisée par le système.

| # | Module | Poids | Principe | Formule / Méthode |
|---|--------|-------|----------|-------------------|
| 1 | **burstiness** | 0.15 | Mesure la régularité des longueurs de phrases. Un texte IA présente une faible variabilité (phrases de longueur homogène), tandis qu'un texte humain montre des alternances marquées. | Coefficient de variation (CV) inter-groupes de phrases vs intra-groupes. `CV = σ / μ` calculé sur les longueurs de phrases découpées en segments. Score élevé = forte irrégularité = signal humain. |
| 2 | **vocabulary** | 0.10 | Évalue la diversité lexicale via le Type-Token Ratio (TTR). Un texte IA tend à avoir un TTR plus élevé et plus uniforme qu'un texte humain spontané. | `TTR = types_uniques / tokens_totaux`. Le score est ajusté selon la longueur du texte pour compenser la baisse naturelle du TTR sur les textes longs. |
| 3 | **semanticRepetition** | 0.10 | Détecte la répétition sémantique entre phrases consécutives, un signal fort de génération IA qui reformule sans apporter d'information nouvelle. | Calcul du chevauchement de bigrammes entre chaque paire de phrases adjacentes. Score = proportion moyenne de bigrammes partagés. |
| 4 | **transition** | 0.10 | Mesure la densité de connecteurs pondérés, en ciblant spécifiquement les connecteurs « signature IA » (en revanche, de plus, il est important de noter, etc.). | Comptage des connecteurs d'une liste configurée dans le Knowledge Pack, chaque connecteur ayant un poids de suspicion. Score = somme pondérée / nombre de phrases. |
| 5 | **perfection** | 0.05 | Analyse la variance de la taille des paragraphes. Des paragraphes de taille trop uniforme sont un signal de génération algorithmique. | Inverse de la variance des longueurs de paragraphes. `Score = 1 - normalize(var(paragraph_lengths))`. Parfaites régularité = score élevé = signal IA. |
| 6 | **voice** | 0.10 | Mesure l'absence de marqueurs personnels (je, nous, mon, ma, mes, etc.). Un texte sans voix personnelle est suspect. | Comptage des marqueurs personnels configurés. Score = 1 - (marqueurs_trouvés / tokens_totaux). Score élevé = absence de voix = signal IA. |
| 7 | **perplexity** | 0.15 | Évalue l'atypicité de la complexité textuelle via une analyse de n-grammes au niveau caractères. Les textes IA présentent une perplexité prévisible et régulière. | Analyse de fréquence des n-grammes caractères (n=2 à 5). Score basé sur la déviation par rapport aux distributions attendues. Texte atypique = score élevé = signal humain. |
| 8 | **depth** | 0.05 | Mesure la spécificité concrète : nombre de chiffres, de noms propres, longueur moyenne des phrases. Un texte concret et ancré est un signal humain. | Score composite : `w1 × (chiffres/mots) + w2 × (noms_propres/mots) + w3 × normalize(longueur_phrases)`. |
| 9 | **structure** | 0.03 | Analyse les patterns de régularité structurelle : nombre de phrases par paragraphe, régularité des ouvertures de paragraphes. | Détection de patterns répétés dans la structure paragraphique. Score basé sur l'entropie de la distribution des structures. |
| 10 | **personalization** | 0.04 | Évalue la présence d'une voix personnelle : pronoms, possessifs, expressions idiomatiques, marques de subjectivité. | Comptage pondéré de marqueurs de personnalisation issus du Knowledge Pack. |
| 11 | **paraphrase** | 0.03 | Détecte les patterns de paraphrase caractéristiques de l'IA (reformulation circulaire, structure thématique-commentaire). | Analyse des patterns de reformulation : phrases commençant par des pronoms démonstratifs suivis de reformulations, structures en miroir. |
| 12 | **style** | 0.05 | Mesure la distance par rapport aux patterns stylistiques caractéristiques de l'IA (symétrie des paragraphes, équilibre artificiel des arguments). | Score basé sur un ensemble de heuristiques stylistiques : équilibre pro/contre, longueur des sections thématiques, régularité rhythmique. |
| 13 | **paragraphBalance** | 0.02 | Évalue l'équilibre des paragraphes : trop d'équilibre = signal IA, déséquilibre naturel = signal humain. | Coefficient de Gini appliqué aux longueurs de paragraphes. Distribution trop égale = score IA. |
| 14 | **entropy** | 0.02 | Calcule l'entropie de Shannon de la distribution des fréquences de mots. Les textes IA tendent vers une entropie plus élevée et plus régulière. | `H = -Σ p(x) × log₂(p(x))` sur la distribution des mots. Normalisation selon la longueur du texte. |
| 15 | **compressionRatio** | 0.01 | Estime le ratio de compression Shannon du texte. Un texte hautement compressible (redondant) est suspect. | Ratio taille_texte / taille_comprimée_théorique. Basé sur l'entropie au niveau caractères. |
| 16 | **zipf** | 0.01 | Mesure l'adhérence à la loi de Zipf. Les textes IA s'écartent légèrement de la distribution de Zipf naturelle. | Corrélation entre le rang de fréquence des mots et la distribution théorique de Zipf (`f ∝ 1/r^α`). |
| 17 | **passiveVoice** | 0.00 | Fréquence de la voix passive dans le texte. Module observationnel uniquement (poids 0 dans la configuration actuelle). | Comptage des constructions passives (être + participe passé) normalisé par le nombre de phrases. |

### Groupe B — Modules d'Observation (poids 0, informationnels)

| # | Module | Principe |
|---|--------|----------|
| 18 | **styleStability** | Mesure la cohérence intra-texte : le texte est-il stylistiquement uniforme d'un bout à l'autre ? Découpe en sections et calcule la variance de chaque métrique. Une stabilité parfaite sur un texte long est un signal IA. |
| 19 | **identityConfidence** | Compare les métriques du texte avec l'empreinte stockée de l'utilisateur. Renvoie un score de correspondance (0–100 %). Nécessite au moins une empreinte préalable. |
| 20 | **styleDrift** | Calcule l'écart entre l'empreinte courante et la moyenne historique des empreintes de l'utilisateur. Signale les dérives significatives de style dans le temps. |

### Groupe C — Pattern Engine (détection regex)

Le Pattern Engine détecte des patterns textuels spécifiques caractéristiques de la génération IA. Il opère en français et en anglais.

Chaque pattern est configuré avec :
- **regex** : l'expression régulière de détection
- **category** : catégorie du pattern (connecteur, structure, formulation)
- **severity** : niveau de sévérité (low, medium, high, critical)
- **points** : contribution au score de détection
- **issue** : description du problème détecté
- **suggestion** : recommandation de correction en langage naturel

Les patterns couvrent notamment : les connecteurs signature IA (« il convient de noter que », « it is worth mentioning that »), les structures de liste excessive, les phrases staccato (phrases très courtes répétées), les ouvertures de paragraphe stéréotypées.

### Groupe D — Humanization Detection (modules #39–#50)

Le détecteur d'humanisation classifie les textes en **4 classes** :

| Classe | Signification |
|--------|---------------|
| `human` | Texte naturellement humain |
| `ai` | Texte généré par IA non modifié |
| `humanized_ai` | Texte IA passé dans un humanizer automatique |
| `paraphrased_ai` | Texte IA reformulé (paraphrase) |

Il repose sur **12 sous-scores** :

1. **syntacticVariation** — Variation des structures syntaxiques
2. **lexicalDiversity** — Diversité du vocabulaire (TTR ajusté)
3. **sentenceRhythm** — Irrégularité du rythme phrastique
4. **paragraphVariance** — Variance des tailles de paragraphes
5. **aiPhraseDensity** — Densité de phrases signature IA
6. **connectorOveruse** — Surutilisation de connecteurs
7. **semanticPreservation** — Préservation sémantique (ou reformulation superficielle)
8. **toneVariation** — Variation tonale dans le texte
9. **personalMarkerArtificiality** — Artificialité des marqueurs personnels (injectés vs naturels)
10. **humanNuance** — Présence de nuances typiquement humaines (hésitations, approximations)
11. **structureRandomness** — Aléa structurel (vs régularité algorithmique)
12. **humanizationLikelihood** — Score agrégé de probabilité d'humanisation

### Groupe E — Forensics Engine (8 indicateurs)

1. **punctuationUniformity** — Uniformité de la distribution de ponctuation
2. **sentenceStartDiversity** — Diversité des débuts de phrases (mots, structures)
3. **wordLengthVariance** — Variance des longueurs de mots
4. **paragraphOpeningUniformity** — Uniformité des ouvertures de paragraphes
5. **conjunctionDensity** — Densité de conjonctions de coordination
6. **humanizerConnectorTraces** — Traces spécifiques d'outils d'humanisation
7. **phraseLengthClusters** — Clustering des longueurs de phrases (détection de régimes multiples)
8. **abstractVsConcreteRatio** — Ratio abstraction vs concret (chiffres, noms propres, termes techniques)

### Formule du score composite

```
score = Σ(metricScore_i × weight_i) + min(maxPatternPoints, patternPoints)
```

- `metricScore_i` : score normalisé [0, 1] de chaque module pondéré
- `weight_i` : poids configuré dans le Knowledge Pack
- `patternPoints` : somme des points des patterns détectés
- `maxPatternPoints` : plafond configuré pour éviter la saturation par les patterns seuls
- Le résultat final est clampé dans l'intervalle [0, 100]

Un score proche de 0 indique un texte fortement typique IA. Un score proche de 100 indique un texte avec de forts signaux humains.

### Score SUCKS

Le score SUCKS (Specific, Unique, Clear, Simple, Sticky) évalue la qualité rédactionnelle sur 5 dimensions indépendantes, chacune notée de 0 à 100 :

| Dimension | Mesure |
|-----------|--------|
| **S**pecific | Présence de détails concrets, chiffres, exemples précis, noms propres |
| **U**nique | Originalité lexicale et stylistique vs lieux communs |
| **C**lear | Lisibilité : longueur de phrases, structure logique, absence d'ambiguïté |
| **S**imple | Accessibilité : vocabulaire courant, phrases directes, absence de jargon inutile |
| **S**ticky | Mémorabilité : rythme, répétitions intentionnelles, métaphores, ancrage émotionnel |

Le score SUCKS global est la moyenne des 5 dimensions, offrant une vue synthétique de la qualité rédactionnelle.

---

## 04. Moteur de Connaissances (LKE)

### Architecture

Le **Linguistic Knowledge Engine (LKE)** est le système nerveux configurable d'UnRobot. Son point d'entrée unique est le singleton `knowledge` exporté depuis `src/lib/knowledge/registry.ts`.

L'objectif fondamental du LKE est la **séparation complète entre le code algorithmique et les connaissances linguistiques**. Les seuils, poids, patterns, phrases et recommandations ne sont jamais codés en dur dans les modules d'analyse : ils résident exclusivement dans les registres du LKE.

### Sous-registres

| Fichier | Contenu |
|---------|---------|
| `metrics.ts` | Poids des modules, seuils de normalisation, formules de scoring |
| `evidence.ts` | Templates de preuves textuelles, règles de citation, seuils d'affichage |
| `humanization.ts` | Poids des 12 sous-scores de détection d'humanisation, seuils de classification |
| `phrases.ts` | Phrases d'explication, recommandations du Writing Coach, messages d'interface |
| `patterns-fr.ts` | Regex et configuration des patterns IA en français |
| `patterns-en.ts` | Regex et configuration des patterns IA en anglais |
| `types.ts` | Types TypeScript partagés pour tous les registres |

### Knowledge Packs

Les Knowledge Packs sont des archives ZIP contenant l'ensemble des registres. Ils permettent :

- **L'import** : charger un pack personnalisé pour modifier le comportement de l'analyse
- **L'export** : sauvegarder la configuration actuelle pour la reproduire ou la partager
- **La personnalisation** : ajuster les poids selon un domaine (juridique, littéraire, technique), une langue ou un style cible
- **La versioning** : chaque pack porte un numéro de version, garantissant la reproductibilité des analyses

### Modes de poids

Le LKE supporte plusieurs profils de poids qui écrasent les poids par défaut :

- **default** : profil généraliste équilibré
- **academic** : poids renforcés sur `perplexity`, `depth`, `vocabulary` ; réduction de `voice`
- **creative** : poids renforcés sur `burstiness`, `style`, `personalization`
- **journalistic** : profil adapté aux textes de presse (factuel, concis)
- **technical** : adaptation pour la documentation technique

Le **Research Mode** active le profil `academic` et ajoute des outputs supplémentaires pour la recherche : données brutes, scores intermédiaires, métadonnées d'analyse.

---

## 05. Architecture Technique

### Stack technologique

| Composant | Technologie | Justification |
|-----------|-------------|---------------|
| Framework | React 19 | Composants serveur, hooks avancés, performance optimisée |
| Build | Vite | HMR ultra-rapide, bundling optimisé, ESM natif |
| Langage | TypeScript (strict) | Typage fort, réfactoring sûr, documentation vivante |
| Styles | Tailwind CSS 4 | Utility-first, design system cohérent |
| Composants | shadcn/ui (Radix) | Accessibilité native, composants non opaques |
| Stockage | IndexedDB + localStorage | Persistence locale sans serveur |
| ML (optionnel) | ONNX Runtime Web | Inférence locale si besoin de modèles neuronaux |
| Déploiement | Vercel (SPA) | CDN global, build statique, coût minimal |

### Patterns architecturaux clés

**Interface `AnalysisModule`** — Chaque module d'analyse implémente :

```typescript
interface AnalysisModule {
  id: string;
  label: string;
  weight: number;
  execute(ctx: AnalysisContext): ModuleResult;
}
```

**`analysisRegistry`** — L'orchestrateur central qui : enregistre tous les modules, distribue le `AnalysisContext` partagé, collecte les résultats, délègue au Pattern Engine et au Forensics Engine, et agrège le score composite final.

**`AnalysisContext`** — Objet partagé pré-calculé (tokenisation, segmentation en phrases/paragraphes, statistiques de base) pour éviter les recalculs redondants entre modules. C'est le principal levier de performance du système.

**Pattern Engine** — Moteur regex configuré via le LKE. Parcourt le texte une seule fois et accumule les correspondances. Chaque match produit une preuve avec localisation et suggestion.

**Forensics Engine** — Analyse forensique avancée avec 8 indicateurs spécialisés. Opère au niveau phrase et au niveau texte global. Produit une timeline forensique pour la visualisation.

**Fingerprint System** — Empreinte 6D stockée en IndexedDB via `fingerprintDB`. Les 6 dimensions sont : `sentenceLength`, `vocabularyDensity`, `connectorRate`, `repetitionRate`, `complexity`, `personalMarkers`.

---

## 06. Qualité

### Cadre de test

- **Framework** : Vitest — exécution rapide, compatibilité native Vite, couverture intégrée
- **Benchmarks automatisés** : 10 textes de référence × 10 modules clés, seuil < 25 ms cumulées
- **Couverture cible** : > 90 % pour les modules core (`analysisRegistry`, `textAnalysis`, `patternEngine`, `forensicsEngine`, `knowledgeEngine`)

### Conventions

| Aspect | Convention |
|--------|-----------|
| Commits | Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`) |
| PR | Maximum 300 lignes nettes par PR, description structurée, lien aux FRs |
| TypeScript | Mode strict, zéro `any` non justifié, tous les exports typés |
| Régressions | Zéro tolérance : toute régression du score composite sur le corpus de référence bloque la merge |

### Validation scientifique

Chaque métrique doit être validée contre un corpus de référence composé de trois catégories :

1. **Textes humains** : articles, essais, courriels, posts — diverses langues et registres
2. **Textes IA** : générés par GPT-4, Claude, Gemini, Mistral — sans modification
3. **Textes mixtes** : IA partiellement réécrits, textes collaboratifs humain+IA, textes humanisés

La validation mesure : la séparation (capacité à distinguer les catégories), la stabilité (scores cohérents sur des textes similaires), et la calibration (scores dans des plages attendues).

### Couverture d'explicabilité

Règle dure : **tout score produit doit être accompagné d'au moins une preuve** (`evidence`). Un module qui produit un score sans preuve échoue la validation.

---

## 07. Performance

| ID | Exigence | Cible | Mesure actuelle |
|----|----------|-------|-----------------|
| **PF-001** | Analyse de 100 000 mots | < 1 seconde | ~5,6 ms pour des textes typiques (~2 000 mots) |
| **PF-002** | Consommation mémoire | < 500 Mo | Non mesuré formellement ; aucun leak détecté |
| **PF-003** | Analyse 100 % locale | 0 appel réseau | Conforme — aucun fetch/XHR pendant l'analyse |
| **PF-004** | Fonctionnement hors-ligne complet | 0 dépendance réseau | Conforme — SPA statique, pas d'API externe |
| **PF-005** | Pattern Engine | < 1 ms | Conforme sur textes typiques |
| **PF-006** | Forensics Engine | < 1 ms | Conforme sur textes typiques |
| **PF-007** | Writing Coach | < 5 ms | Conforme |
| **PF-008** | Style Distance (comparaison) | < 5 ms | Conforme |
| **PF-009** | Consistency Lab (texte segmenté) | < 15 ms | Conforme |
| **PF-010** | First Meaningful Paint | < 2 secondes | Dépend du déploiement ; cible Vercel CDN |

La performance repose sur trois leviers principaux : le `AnalysisContext` partagé (un seul passage de tokenisation/segmentation), l'absence de latence réseau (tout est local), et la simplicité algorithmique (pas de modèle neuronal dans le pipeline principal).

---

## 08. Traçabilité

### Chaîne de traçabilité

```
Exigence (FR) → Module (code) → Configuration (LKE) → Test (benchmark) → Documentation (SSRS + SCIENTIFIC)
```

Chaque exigence fonctionnelle est reliée à son implémentation par une chaîne de traçabilité complète, garantissant qu'aucune fonctionnalité n'est orpheline et qu'aucun code n'est non exigé.

### Table de traçabilité (Top 10 FR)

| FR | Module implémenteur | Fichier TypeScript | Config LKE | Test benchmark | Registre scientifique |
|----|---------------------|--------------------|------------|----------------|----------------------|
| FR-001 | `TextImporter` | `src/components/TextImport/` | — | `import.test.ts` | — |
| FR-002 | `analysisRegistry` | `src/lib/analysis/registry.ts` | `metrics.ts` (poids) | `benchmark.test.ts` | `SCIENTIFIC/metrics/` |
| FR-003 | `textAnalysis` | `src/lib/analysis/textAnalysis.ts` | `metrics.ts` (formule) | `composite-score.test.ts` | `SCIENTIFIC/formulas/` |
| FR-004 | `styleModule` | `src/lib/analysis/modules/styleModule.ts` | `metrics.ts` (dimensions 6D) | `fingerprint.test.ts` | `SCIENTIFIC/metrics/style.md` |
| FR-005 | `patternEngine` | `src/lib/analysis/patternEngine.ts` | `patterns-fr.ts`, `patterns-en.ts` | `patterns.test.ts` | `SCIENTIFIC/patterns/` |
| FR-006 | `humanizationV2` | `src/lib/analysis/humanizationV2.ts` | `humanization.ts` | `humanization.test.ts` | `SCIENTIFIC/metrics/humanization.md` |
| FR-007 | `AIAnalysis` | `src/components/AIAnalysis/` | `evidence.ts` | `evidence.test.ts` | — |
| FR-014 | `humanizationDetector` | `src/lib/analysis/humanizationDetector.ts` | `humanization.ts` (seuils 4 classes) | `classification.test.ts` | `SCIENTIFIC/metrics/humanization-detector.md` |
| FR-015 | `forensicsEngine` | `src/lib/analysis/forensicsEngine.ts` | `metrics.ts` (indicateurs) | `forensics.test.ts` | `SCIENTIFIC/metrics/forensics.md` |
| FR-020 | `textAnalysis` | `src/lib/analysis/textAnalysis.ts` | `metrics.ts` (poids SUCKS) | `sucks.test.ts` | `SCIENTIFIC/metrics/sucks.md` |

### Structure du dossier Engineering

Le dossier `engineering/` lui-même constitue la documentation vivante du projet :

```
engineering/
├── SSRS.md              ← Ce document (Software & Scientific Requirements Specification)
├── ADR/                 ← Architecture Decision Records
│   └── XXXX-titre.md    ← Décisions architecturales majeures
└── SCIENTIFIC/          ← Registre scientifique
    └── metrics/         ← Documentation détaillée de chaque métrique
        ├── burstiness.md
        ├── vocabulary.md
        └── ...
```

### Registre Scientifique (`SCIENTIFIC/metrics/`)

Chaque métrique possède un fichier de documentation dans `SCIENTIFIC/metrics/` qui établit le lien formel entre :

- **L'hypothèse linguistique** : pourquoi cette métrique discrimine texte humain vs IA
- **La formule mathématique** : définition précise, variables, plages
- **L'implémentation** : référence au module TypeScript
- **La validation** : résultats sur le corpus de référence
- **Les limitations** : cas edge, biais connus, améliorations prévues

### Architecture Decision Records (ADR)

Les ADR capturent les décisions architecturales majeures avec un format structuré (contexte, décision, conséquences). Exemples de décisions documentées :

- Choix du poids 0 pour `passiveVoice` (observationnel dans la configuration actuelle)
- Séparation LKE/LIC (connaissances externalisées du code)
- Utilisation d'IndexedDB vs localStorage pour les empreintes
- Choix de l'approche regex pour le Pattern Engine vs modèle neuronal

### Validation par les benchmarks

La suite de benchmarks automatise la validation des propriétés scientifiques :

- **Stabilité** : même texte → même score (reproductibilité, PR-007)
- **Performance** : temps d'exécution dans les limites (PF-001 à PF-009)
- **Séparation** : scores significativement différents entre corpus humain et IA
- **Régression** : 0 écart toléré sur le corpus de référence entre deux versions