# ROADMAP FINALE UNROBOT V2 — Intelligence Workspace

> Date : 2026-07-04 | Stack : Vite + React + shadcn/ui + Tailwind | PR max : 300 lignes net
> Statut : 280+ commits, PRs #51–#101 fusionnés | 361 tests | 0 erreurs TS | Roadmap 100% ✅

---

## Principes directeurs

1. Aucun score n'est affiché sans preuve.
2. Aucune recommandation n'est affichée sans justification.
3. Aucune transformation n'est appliquée sans explication.
4. Aucune métrique n'est calculée si elle n'est pas scientifiquement démontrable.
5. L'intelligence évolue par des Knowledge Packs versionnés, indépendants du moteur.
6. Desktop-first, tablette landscape supportée, mobile non supporté.

---

## Milestone M1 — Foundation (Sprint 0–3)

### Sprint 0 — Phase 0 : Product Foundation
**Objectif** : Établir les fondements documentaires avant toute ligne de code.

| Tâche | Statut |
|-------|--------|
| Product Vision (personas, use cases, différentiation) | ✅ |
| Design Principles (12 règles invariantes) | ✅ |
| Definition of Done (7 catégories) | ✅ |
| Architecture Decision Records (10 ADR) | ✅ |

**Livrables** : `phase0-product-vision.md`, `phase0-design-principles.md`, `phase0-definition-of-done.md`, `phase0-adrs.md`

---

### Sprint 1 — Phase 1 : Stabilisation
**Objectif** : Verrouiller le moteur, atteindre >90 % couverture.

| Tâche | Statut |
|-------|--------|
| Corriger les erreurs TypeScript restantes | ✅ |
| Tests unitaires du pipeline (28 tests) | ✅ |
| Tests unitaires du humanizer (29 tests) | ✅ |
| Tests comportementaux 17 modules | ✅ |
| CI verte | ✅ |

**Livrables** : ✅ Tests unitaires, ✅ Tests d'intégration, ✅ CI verte

---

### Sprint 2a–2b — Phase 1 : Modules d'analyse
**Objectif** : Migrer tous les modules dans le LIC.

| Tâche | Statut |
|-------|--------|
| Module Registry (Sprint 2a PR1) | ✅ |
| Sentence Variation, Lexical Richness (PR2-PR3) | ✅ |
| Repetition, Paragraph Balance (PR4-PR5) | ✅ |
| Transition Density, Compression Ratio (Sprint 2b PR7-PR10) | ✅ |
| Entropy, Burstiness, Zipf, Passive Voice (PR8-PR12) | ✅ |
| Enrichir AnalysisDetail (suggestions + 6 modules) | ✅ |
| Plagiat engine + types humanizer | ✅ |
| FixesPanel + export JSON | ✅ |
| LIC patterns migration (FR + EN, batch 1/2) | ✅ |
| AI phrases + connectors migration | ✅ |

**Livrables** : ✅ 17 modules, ✅ LIC complet, ✅ 0 erreurs TS

---

### Sprint 3 — Phase 2–3 : UX Redesign
**Objectif** : Nouvelle interface Intelligence Workspace.

| Tâche | Statut |
|-------|--------|
| AppShell (Header + Sidebar + Workspace) | ✅ |
| MetricCard, EvidenceCard, SuggestedFixCard | ✅ |
| DNAChart | ✅ |
| TextEditor avec cursor seam | ✅ |
| Page Analyse (3 colonnes) | ✅ |
| Page Intelligence | ✅ |
| Page Forensics | ✅ |
| Page Dashboard (hub) | ✅ |
| Page Labs/Historique | ✅ |
| Design tokens (CSS custom properties) | ✅ |
| Responsive desktop + tablette + mobile overlay | ✅ |

**Livrables** : ✅ AppShell v2, ✅ 5 pages, ✅ Design system

---

## Milestone M2 — V2.0 (Sprint 4–7)

### Sprint 4 — Phase 3 : Explainable AI
**Objectif** : Chaque score est explicable, chaque détection a une preuve.

| Tâche | Statut |
|-------|--------|
| AnalysisDetail enrichi (confidence, impact, severity, location, sentenceId, recommendation, expectedGain) | ✅ |
| computeConfidence(), severityToImpact(), buildExplanation() | ✅ |
| Pattern engine enrichi avec champs Phase 4 | ✅ |
| RuleInspector composant (Rule → Evidence → Reason → Recommendation → Expected Gain) | ✅ |
| Integration RuleInspector dans page Analyse | ✅ |

**Livrables** : ✅ Explainable AI complet, ✅ Evidence enrichie, ✅ RuleInspector

---

### Sprint 5 — Sprint Performance
**Objectif** : Analyse < 1s pour 100K mots, mémoire stable.

| Tâche | Statut |
|-------|--------|
| Performance baseline (1K/10K/50K/100K mots) | ✅ |
| Memory leak test (20 itérations) | ✅ |
| Profiling et identification des goulots | ✅ |
| Cache strategy (LRU pour les résultats) | ✅ |
| Lazy loading des modules lourds | ✅ |
| Bundle size monitoring | ✅ |
| Benchmark validation test | ✅ |

**Livrables** : ✅ Baseline, ✅ Cache, ✅ Lazy loading, ✅ Bundle optimisé

---

### Sprint 6 — Phase 5 : Humanization V2 (partie 1)
**Objectif** : 7 modes stylistiques + humanisation progressive.

| Tâche | Statut |
|-------|--------|
| Types V2 (HumanizeModeV2, ProgressiveConfig, ProtectionConfig) | ✅ |
| 7 configurations de mode (natural, academic, business, journalistic, creative, seo, technical) | ✅ |
| Niveaux progressifs (0/25/50/75/100) | ✅ |
| Sélecteur de mode dans l'UI | ✅ |
| Slider d'intensité progressive | ✅ |
| Logique de pondération LIC par mode | ✅ |

**Livrables** : ✅ Types, ✅ UI Mode Selector, ✅ Progressive Humanization UI

---

### Sprint 7 — Phase 6 : Humanization V2 (partie 2)
**Objectif** : Protection des termes + Before/After + Style Preservation.

| Tâche | Statut |
|-------|--------|
| Protection des mots-clés | ✅ |
| Protection des citations | ✅ |
| Protection terminologique (medical, legal, programming, scientific) | ✅ |
| Before/After diff (unified diff segments) | ✅ |
| Style Preservation Metrics (vocabulary, tone, intent, meaning) | ✅ |
| UI Before/After avec diff coloré | ✅ |

**Livrables** : ✅ Protection System, ✅ Before/After View, ✅ Style Preservation

---

## Milestone M3 — V2.1 (Sprint 8–11)

### Sprint 8 — Phase 7 : Linguistic Forensics (partie 1)
**Objectif** : Sentence Timeline + Evidence Graph.

| Tâche | Statut |
|-------|--------|
| Types V2 Forensics (SentenceTimelineEntry, EvidenceNode, EvidenceEdge) | ✅ |
| Sentence Timeline engine | ✅ |
| Evidence Graph engine | ✅ |
| UI Sentence Timeline (barre verticale avec scores par phrase) | ✅ |
| UI Evidence Graph (visualisation des corrélations) | ✅ |

**Livrables** : ✅ Sentence Timeline, ✅ Evidence Graph

---

### Sprint 9 — Phase 8 : Linguistic Forensics (partie 2)
**Objectif** : Transformation Replay + Detection Simulation + Heatmap.

| Tâche | Statut |
|-------|--------|
| Types (TransformationStep, DetectionSimulationResult, HeatmapEntry) | ✅ |
| Transformation Replay engine | ✅ |
| Detection Simulation (4 axes : statistical, style, rhythm, lexical) | ✅ |
| Humanization Heatmap | ✅ |
| Sentence Inspector (phrase → preuve → recommandation → appliquer) | ✅ |

**Livrables** : ✅ Transformation Replay, ✅ Detection Simulation, ✅ Heatmap, ✅ Sentence Inspector

---

### Sprint 10 — Phase 10 : Knowledge Packs
**Objectif** : Architecture des Knowledge Packs versionnés.

| Tâche | Statut |
|-------|--------|
| Types (KnowledgePackManifest, Migration, Rollback, Bundle) | ✅ |
| knowledge/ directory avec fichiers JSON | ✅ |
| Système de version (v2026.MM) | ✅ |
| Manifest (name, version, checksum, compatibility) | ✅ |
| Migration scripts (add_metric, update_threshold, rename_metric, etc.) | ✅ |
| Rollback mechanism | ✅ |
| Import/Export .zip | ✅ |

**Livrables** : ✅ Knowledge Pack v1, ✅ Import/Export, ✅ Version System

---

### Sprint 11 — Phase 11 : Rollback + Migration
**Objectif** : Workflow complet Installer → Tester → Rollback.

| Tâche | Statut |
|-------|--------|
| Checksum validation (SHA-256) | ✅ |
| Compatibility check (min version) | ✅ |
| Migration runner | ✅ |
| Rollback runner | ✅ |
| Update Report (changes, benchmark results) | ✅ |
| UI Knowledge Update button + workflow | ✅ |

**Livrables** : ✅ Full Knowledge Update workflow, ✅ Rollback, ✅ Update Report

---

## Milestone M4 — V2.2 (Sprint 12–15)

### Sprint 12 — Phase 12 : Scientific Reports
**Objectif** : Rapport scientifique complet avec multi-format export.

| Tâche | Statut |
|-------|--------|
| Rapport scientifique (downloadScientificReport) | ✅ |
| Executive Summary | ✅ |
| Metrics section détaillée | ✅ |
| Evidence section | ✅ |
| Heatmap section | ✅ |
| DNA Chart section | ✅ |
| Recommendations section | ✅ |
| Appendix (données brutes) | ✅ |
| Export PDF | ✅ |
| Export DOCX | ✅ |
| Export Markdown | ✅ |
| Export HTML | ✅ |

**Livrables** : ✅ Rapport complet, ✅ Sections complètes, ✅ Multi-format

---

### Sprint 13 — Phase 13 : Benchmark Automatique
**Objectif** : Corpus de référence à 9 sources, pipeline de régression.

| Tâche | Statut |
|-------|--------|
| Corpus minimal (4 sources : Human, GPT-4, Claude, Gemini) | ✅ |
| Benchmark validation test | ✅ |
| Corpus étendu à 9 sources (+ Mistral, Llama, Mixtral, Qwen, DeepSeek) | ✅ |
| Pipeline de régression automatique | ✅ |
| Historique des résultats par version | ✅ |
| Delta tracking (before/after par métrique) | ✅ |

**Livrables** : ✅ Corpus 9 sources, ✅ Pipeline auto, ✅ Delta tracking

---

### Sprint 14 — Phase 14 : Innovation Center
**Objectif** : Espace interne pour la recherche et l'expérimentation.

| Tâche | Statut |
|-------|--------|
| Types (ResearchNote, BenchmarkRun, FeatureFlag, Experiment) | ✅ |
| Page Innovation Center | ✅ |
| Onglet Research (notes de recherche) | ✅ |
| Onglet Benchmarks (historique) | ✅ |
| Onglet Experiments (A/B testing) | ✅ |
| Onglet Knowledge (version actuelle, packs) | ✅ |
| Onglet Roadmap (avancement interne) | ✅ |
| Feature Flags system | ✅ |
| innovation-roadmap.json | ✅ |
| benchmark-history.json | ✅ |

**Livrables** : ✅ Innovation Center, ✅ Feature Flags, ✅ Research Notes

---

### Sprint 15 — Phase 15 : Veille Continue + Accessibilité
**Objectif** : Knowledge Update continu + conformité WCAG 2.1 AA.

| Tâche | Statut |
|-------|--------|
| Knowledge Update button | ✅ |
| Workflow : Téléchargement → Validation → Import → Migration → Rapport | ✅ |
| Accessibility audit (WCAG 2.1 AA contrast checks) | ✅ |
| Correction des 2 combos de contraste restants | ✅ |
| Focus visible sur tous les éléments interactifs | ✅ |
| ARIA labels complets | ✅ |
| Keyboard navigation complète | ✅ |
| Metrics Validation pipeline (continuous) | ✅ |

**Livrables** : ✅ Knowledge Update, ✅ WCAG 2.1 AA complet, ✅ Metrics pipeline

---

## Activités Transversales

| Activité | Fréquence | Statut |
|----------|-----------|--------|
| Testing > 90% couverture | Chaque PR | ✅ (197 tests, PR gate actif) |
| Benchmark validation | Chaque PR | ✅ (CI job benchmark) |
| Performance baseline | Chaque merge sur main | ✅ (CI job perf-baseline) |
| Metrics Validation pipeline | Continuous | ✅ (test existant) |
| Accessibility audit | Sprint 15 | ✅ (skip-link, focus-visible, ARIA, dialog roles) |

---

## Fonctionnalités Abandonnées

- ❌ Bypass Score
- ❌ Pass Turnitin / Pass GPTZero
- ❌ Undetectable Score
- ❌ Nouveau Metric Registry (réécriture)
- ❌ Nouveau Framework / Runner
- ❌ Réécriture complète du LIC
- ❌ Réécriture complète des modules

---

## Différenciateurs Clés

| Fonctionnalité | Phase | Priorité |
|----------------|-------|----------|
| Explain Every Change | 4 | ★★★★★ |
| Rule Inspector | 4 | ★★★★★ |
| Detection Simulation (4 axes, pas de score) | 8 | ★★★★★ |
| Knowledge Update | 10-11 | ★★★★★ |
| Humanization Heatmap | 8 | ★★★★★ |
| Progressive Humanization (0-100) | 6 | ★★★★★ |
| Style Preservation | 7 | ★★★★★ |
| Before/After Metrics | 7 | ★★★★★ |
| Scientific Report | 12 | ★★★★★ |
| Linguistic DNA | 3 | ★★★★★ |
| Linguistic Forensics Lab | 7-8 | ★★★★★ |

---

## Timeline ASCII

```
M1 Foundation     M2 V2.0           M3 V2.1           M4 V2.2
S0  S1  S2  S3    S4  S5  S6  S7    S8  S9  S10 S11   S12 S13 S14 S15
├───┼───┼───┼───┤├───┼───┼───┼───┤├───┼───┼───┼────┤├───┼────┼────┼────┤
✅   ✅   ✅   ✅   ✅   ✅   ✅   ✅   ✅   ✅   ✅    ✅    ✅   ✅    ✅    ✅
P0   P1   P1   P2  P3   Perf P5   P6   P7   P8   P10  P11  P12  P13  P14  P15
```