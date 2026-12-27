# Changelog UnRobot V2

Toutes les modifications notables du projet UnRobot V2.

## [2.3.6] — 2026-12-27

### Atelier EssayLab
- Port des 4 moteurs de paraphrase (syn/rhythm/structure/blend + auto), AutoHumanizer et détecteur enrichi (Pangram 4.2-style).
- Formateur de citations (6 styles) + recherche Crossref avec fallback démo.
- Générateur d'essai complet avec PDF export.
- Onglet Citations avec recherche Crossref.
- Gestion d'erreur visible pour la paraphrase, la détection, l'AutoHumanizer, les citations et le générateur d'essai.
- Découpage de `essayLab.ts` en modules (detector, engines, citations, essay).
- Tests unitaires et composant pour les nouvelles fonctionnalités.

## [2.3.5] — 2026-12-27

### Atelier EssayLab
- Fusion de la branche `feat/essaylab-atelier` : panneau `EssayOutlinePanel` avec onglets Outline, Paraphraseur et Détecteur.
- Module partagé `src/lib/essayLab.ts` (détection IA simplifiée, paraphraseur, synonymes).


## [2.3.4] — 2026-12-26

### Desktop / Windows
- **Démarrage Windows** : correctif WebView2 (embedBootstrapper), message d'erreur natif, log `%LOCALAPPDATA%\com.unrobot.desktop\startup-error.log` et script PowerShell de diagnostic.
- **Plugin dialog** : suppression du bloc `plugins.dialog` invalide dans `tauri.conf.json` ; alignement `@tauri-apps/plugin-dialog` 2.9.0 avec le crate 2.9.0.
- **Versions** : `@tauri-apps/api` ~2.13.0, `@tauri-apps/cli` ^2.13.1, Tauri 2.13.1 dans `Cargo.lock`.

### CI
- **Cargo check** : `cargo check --locked` ajouté dans `main.yml` et `tauri-release.yml`.
- **check-versions** : comparaison des versions des plugins Tauri entre npm et les crates Rust.


## [2.3.3] — 2026-12-04

### Desktop / Release
- **Versions Tauri alignées** : `@tauri-apps/api` épinglé sur la ligne 2.11 (2.11.1) pour correspondre au crate Rust `tauri` 2.11.5 et à la CLI 2.11.4 ; le build Tauri ne rejette plus la release pour incompatibilité de minor.
- **Versions desktop synchronisées** : `tauri.conf.json`, `Cargo.toml` et `Cargo.lock` portent la version de l'application ; les installateurs NSIS/MSI et `latest.json` sont estampillés 2.3.3.
- **Signatures** : les secrets `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` sont nécessaires pour générer les `.sig` et `latest.json` de l'updater.

### CI
- **Contrôle de cohérence** : `npm run check:versions` vérifie `package.json`, `tauri.conf.json`, `Cargo.toml`, `Cargo.lock`, l'alignement minor des paquets Tauri et, sur un tag `v*`, la version du tag. Exécuté dans `main.yml` et `tauri-release.yml`.

## [2.3.2] — 2026-12-04

### Analyse
- **Rotation des connecteurs** : la rotation puise désormais dans les alternatives naturelles (`FR_AI_PHRASE_ALTERNATIVES`) au lieu du connecteur suivant, qui était lui-même compté comme pattern IA ; le texte produit ne réintroduit plus le signal pénalisé. Un connecteur sans alternative non comptée est ignoré proprement (garde de type strict).
- **GPTZero** : le renforcement est toujours exécuté (la condition était toujours vraie) et `gptZero` n'est plus nullable.
- **Poids de recherche** : les 12 métriques de `RESEARCH_MODE.weights` n'ont plus de repli nullable ; `questionAvoidance` et `orthographicPerfection` conservent leur défaut.

### Qualité / Tests
- **Accès typés** : `moduleNumber`/`moduleText` vérifient le type à la frontière ; suppression des casts `as number`/`as string` et des `as` sur les champs LIC optionnels (accès via `knowledge.minUniqueWords`, `resolveChecklistRule()`).
- **Branches mortes** : suppression des fallbacks défensifs inatteignables (rotation, Zipf, LIC, SUCKS) et des lectures redondantes.
- **Couverture** : ratchet relevé à 85/75 et suites de régression de crash ajoutées sur les chemins non gardés.

## [2.3.1] — 2026-11-30

### CI / Qualité
- **Installation depuis le lockfile** : `npm ci` sur une version Node unique et épinglée (`.nvmrc` 24.22.1), `engines.node` `>=24.0.0 <25.0.0`, `engine-strict=true` et `legacy-peer-deps` déplacés dans `.npmrc`.
- **Workflows** : `node-version-file: '.nvmrc'` pour `main.yml` et `tauri-release.yml` ; audit des dépendances de production en CI.
- **Ratchet de typecheck** : `tsconfig.test.json` exclut désormais `node_modules` ; 83 fichiers de tests typés.
- **Husky** : `commit-msg` appelle le commitlint installé localement (`npx --no-install`) au lieu de `bunx`.
- **Hooks React** : blocage des dépendances oubliées dans les hooks et contextes ; suppression de l'étape de typecheck redondante avec le ratchet strict.

### Sécurité
- **Dépendances** : patch de DOMPurify et protobufjs ; audit de production en CI.

### Performance
- **État du nettoyeur** : mémoïsation de l'état pour permettre la mise en cache du contexte d'analyse ; dérivation des dépendances d'état à partir de ses champs.
- **Modules morts** : suppression des modules et exports laissés par la consolidation précédente.

### Tests
- **Couverture** : suites pour le serveur REST (`src/api/server.ts`, 17 tests), le worker de traitement de texte et la CLI ; chemins 413 (Content-Length et chunked) et 500 sans fuite du message interne.
- **Humanizer** : graine fixe (1115) pour le cas de régression du connecteur, ajout de `Et puis` aux connecteurs acceptés.
- **Bornes** : invariant de ponctuation borné par texte de corpus ; budgets de performance mesurés sur le meilleur de plusieurs passages.

### Documentation
- **Installation** : README, `vercel.json` (`installCommand: npm ci`) et message d'erreur du ratchet alignés sur `npm ci` et Node v24.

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