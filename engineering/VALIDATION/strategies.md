# Stratégies de Validation

Ce document définit les stratégies de validation appliquées à UnRobot pour garantir la fiabilité scientifique et technique du système.

## 1. Validation Unitaire

Chaque module LIC possède un test unitaire dans `src/lib/__tests__/`. Les tests vérifient :
- Les bornes du score (0-100)
- Le comportement sur des cas limites (texte vide, texte d'un mot)
- La reproductibilité (deux appels identiques = même résultat)
- Le comportement face à des textes connus (human/AI/mixed)

## 2. Benchmark Automatisé

Le benchmark (`benchmark-new-features.test.ts`) exécute les 10 moteurs principaux sur 3 textes de référence et mesure :
- La justesse de la discrimination (IA > Humain, IA > Mixte)
- Le temps d'exécution par module
- Le statut PASS/FAIL de chaque module

Le benchmark est exécutable via :
```bash
npx vitest run src/lib/__tests__/benchmark-new-features.test.ts
```

## 3. Validation Scientifique

Chaque métrique du Scientific Registry (`SCIENTIFIC/metrics/`) documente :
- La définition formelle
- La formule mathématique
- Les références bibliographiques
- Les limites connues
- Le domaine de validité (langues, tailles min)
- Le niveau de confiance estimé

## 4. Corpus de Référence

Le dossier `corpus/` contiendra les textes de référence utilisés pour la validation :
- `human-*.txt` — Textes écrits par des humains natifs
- `ai-*.txt` — Textes générés par différents LLMs
- `mixed-*.txt` — Textes partiellement réécrits
- `humanized-*.txt` — Textes IA humanisés par des outils

## 5. Rapports de Validation

Les rapports de validation historiques sont stockés dans `reports/`. Chaque rapport est produit après une modification significative du moteur d'analyse et documente :
- La date et la version
- Les résultats du benchmark
- Toute régression détectée
- Les décisions de calibrage prises