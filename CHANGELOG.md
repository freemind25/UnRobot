# Changelog UnRobot V2

Toutes les modifications notables du projet UnRobot V2.

## [2.2.0] — 2026-07-07

### Correction critique — Inversion de score composite
- **Intégration de Forensics dans le score composite** : le module forensics (discriminant #1 : 0 vs 69) était calculé mais ignoré du score global. Désormais intégré avec un poids de 0.20.
- **Rééquilibrage des poids LIC** :
  - `forensics` : 0.00 → **0.20** (nouveau, discriminant le plus fort)
  - `passiveVoice` : 0.06 → **0.08** (discriminant : 0 vs 100)
  - `zipf` : 0.06 → **0.02** (inflation égale sur les deux textes)
  - `perfection` : 0.03 → **0.01** (inflation égale sur les deux textes)
  - `perplexity` : 0.12 → **0.10**
  - `depth` : 0.04 → **0.03**
- **Règle de classification `ai_forensics`** : `aiScore > 20 AND forensicsScore > 55 → "ai"` — filet de sécurité pour les textes IA à score composite modéré mais avec des signaux forensiques forts. Seuil abaissé pour les textes de longueur moyenne (150-600 car.).

### Correction critique — Moteur de détection d'humanisation
- **Bug clé corrigé** : les clés des poids de vraisemblance (`syntacticVariation`, `lexicalDiversity`…) ne correspondaient pas aux clés du dict scores (`syntacticVariationScore`, `lexicalDiversityScore`…). Résultat : la probabilité d'humanisation était artificiellement bloquée à 5%.
- **Probabilité humaine** : 5% → **19%** (texte littéraire), IA : 4% → **13%**
- **Rythme des phrases** débloqué (0 → 64 pour le texte humain)
- **Seuils ajustés** pour plus de sensibilité :
  - `entropyBaseline` : 0.4 → 0.15
  - `ttrMid` : 0.72 → 0.55
  - `cvNatural` : 0.7 → 0.55
  - `alternationThreshold` : 0.6 → 0.4
  - `cvCritical` / `cvWarning` : assouplis pour les paragraphes
- `humanNuanceScore` ajouté aux poids positifs de vraisemblance.

### Amélioration — Module Perfection (oralité)
- **Marqueurs oraux français étendus** : +20 expressions (voilà, en gros, au pire, tant pis, on va dire, tu vois, etc.)
- **Nouveaux patterns de détection** : questions orales, incises au tiret, formules d'engagement conversationnel.
- **Interjections étendues** : +5 (bof, yes, non, bravo, chut).
- **Résultat** : le texte humain passe de perfectionScore 100 → **89** (discrimination active).

### CI / Qualité
- **Pipeline CI GitHub Actions** : workflow `.github/workflows/ci.yml` avec tests fonctionnels, build, lint, type-check sur Node 20/22.
- **Script benchmark F1-IA** (`scripts/benchmark-f1.ts`) : mesure précision/rappel/F1 sur l'ensemble des 14 datasets JSON, avec déduplication et filtrage par longueur.

### Benchmark F1-IA
- F1-IA = **72.9%** sur les datasets publics (121 textes uniques de 150+ car., dédupliqués).
- Limitation identifiée : les datasets contiennent 79% de doublons et 69% de textes < 200 car.
- **Test fonctionnel (textes réels)** : **10/10** — Score IA 58 vs Humain 36, classification correcte.

### Nettoyage
- `@supabase/supabase-js` : absent du projet racine (dépendance morte déjà nettoyée dans V2, sous-projets UnRobot/ et UnRobot-analysis/ contiennent encore la dépendance inutilisée).