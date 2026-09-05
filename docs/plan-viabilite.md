# Plan de viabilité — UnRobot (application desktop & web)

> Objectif : rassembler toutes les recommandations pour faire d'UnRobot une
> application **viable** — techniquement fiable, distribuable, sécurisée,
> durable et économiquement soutenable.
> Contexte concurrentiel : détecteurs IA « gratuits et illimités » côté client
> (ex. reilaa.com) dont le coût marginal par scan est nul.

---

## 1. Distribution & installation (Windows en priorité)

| Élément | État | Recommandation |
|---|---|---|
| Installateur NSIS (.exe) | ✅ CI `tauri-release.yml` | Construit à chaque tag `v*`, joint à la release GitHub |
| Installateur MSI | ✅ CI `tauri-release.yml` | Utile pour les déploiements en entreprise (GPO/Intune) |
| Binaire portable (.zip) | ✅ CI `tauri-release.yml` | Pour les utilisateurs sans droits d'installation |
| SmartScreen | ⚠️ | L'exe non signé déclenche un avertissement. Publier un guide 1 clic (« Informations complémentaires → Exécuter quand même ») dans le README et la release |
| Signature de code | ❌ P1 | Acquérir un certificat (OV ~100–300 €/an, ex. Certum/SSL.com) puis ajouter `signCommand` (Windows Sign) dans la CI. Élimine l'avertissement SmartScreen après réputation |
| macOS / Linux | ❌ P2 | Le workflow est extensible en matrice (`macos-latest` → .dmg/.app, `ubuntu-22.04` → .AppImage/.deb) quand la demande existe |

## 2. Mises à jour automatiques (rétention)

- Intégrer `tauri-plugin-updater` (signatures minisign) : l'app vérifie un
  fichier `latest.json` hébergé (GitHub Pages ou raw.githubusercontent).
- Générer les signatures à la CI (`tauri signer sign`) avec la clé privée en
  secret GitHub, la clé publique embarquée dans l'app.
- Sans auto-update, chaque correctif impose un re-téléchargement manuel →
  attrition rapide des utilisateurs.

## 3. Versioning & releases

- ✅ Versions alignées sur `2.3.1` (package.json, tauri.conf.json, Cargo.toml,
  Cargo.lock). Règle : **une seule source de vérité** — bump simultané au
  moment du tag, jamais après.
- Utiliser `npm version` / `cargo release` ou un script `scripts/release.sh`
  qui aligne tout + crée le tag, pour éliminer l'erreur humaine.
- CHANGELOG.md tenu à jour à chaque release (déjà amorcé).

## 4. Sécurité (continuité du travail S2)

- ✅ `scripts/check-secrets.sh` en pre-commit + CI ; `.secretsignore` documenté.
- **Aucune clé API dans le client** : toute intégration future (LLM, paiement,
  analytics) passe par le backend Rust Tauri ou le serveur Node local —
  jamais dans le bundle web.
- Rotation de la clé GitHub (token exposé en conversation) et de la clé
  Mistral (conservée, cf. `docs/security/incident-mistral-key.md`) à échéance
  de 30 jours après purge des caches GitHub.
- CSP déjà stricte (`tauri.conf.json`) ; la garder au niveau « fail closed » à
  chaque nouvel usage réseau.
- Budget/plafond : si une API payante est un jour branchée, imposer un plafond
  mensuel côté compte + un cache local pour éviter tout abus.

## 5. Qualité & fiabilité

- ✅ CI verte : typecheck, lint, build, 2358 tests, couverture.
- ✅ Playwright e2e + mutation testing (Stryker) déjà en place.
- P1 : ajouter un job `tauri-build --debug` sur `ubuntu-latest` dans la CI
  courante pour détecter les ruptures de compilation Rust **avant** le tag
  (le workflow de release n'intervient qu'aux tags).
- P2 : télémétrie d'erreurs opt-in (Sentry self-hosted ou file locale
  exportable) — respecter la promesse offline/confidentialité : jamais
  activée par défaut.

## 6. Produit & UX (différenciation)

- **Argument central à marteler** : « 100 % offline — votre texte ne quitte
  jamais votre machine ». C'est l'avantage décisif face aux détecteurs web qui
  voient tout ce que les utilisateurs collent (étudiants, juristes, RH).
- Onboarding 1er lancement : exemple pré-chargé, scan en 1 clic, résultat
  expliqué (déjà partiellement couvert par `exampleTexts.ts`).
- Afficher le modèle ONNX + la version des datasets dans « À propos »
  (traçabilité scientifique, confiance).
- Guides PDF déjà présents (`docs/manuel-utilisation-unrobot-v2.pdf`) — les
  lier depuis l'app et la page Release.

## 7. Positionnement & viabilité économique

- Le modèle concurrent (gratuit, illimité, sans compte) n'est soutenable que
  parce qu'il ne consomme **aucun token payant**. UnRobot a la même structure
  de coûts (inférence locale ONNX) → ne pas casser cette équation.
- Freemium réaliste si monétisation souhaitée :
  - Gratuit : détection + plagiarism + rapports standard (coût marginal 0).
  - Premium (paiement unique ou abonnement via **Lemon Squeezy / Paddle**,
    merchant of record qui gère la TVA UE) : humanisation avancée via LLM,
    rapports scientifiques enrichis, mises à jour prioritaires.
- Les API tierces ne doivent servir que la différenciation (premium), jamais
  le cœur gratuit (cf. décision API de ce cycle).

## 8. Support & communauté

- Templates d'issues (bug / feature) + `SECURITY.md` (divulgation
  responsable) — P1, rapide à ajouter.
- Section Discussions GitHub pour feedback utilisateurs.
- README : matrice « Web / Windows installateur / portable » avec liens de
  téléchargement directs vers la dernière release.

## 9. Roadmap priorisée

| Priorité | Action | Effort |
|---|---|---|
| **P0** | Release v2.3.1 avec installateurs Windows (fait via `tauri-release.yml`) | ✅ |
| **P0** | README : liens de téléchargement + note SmartScreen | 1 h |
| **P1** | Rotation clés (GitHub token, Mistral) | 1 h |
| **P1** | Auto-update (`tauri-plugin-updater` + signatures CI) | 1–2 j |
| **P1** | Job CI `cargo check` desktop sur chaque push | 2 h |
| **P1** | Certificat de signature Windows + `signCommand` | budget + 4 h |
| **P2** | Build macOS/Linux en matrice | 1 j |
| **P2** | SECURITY.md + templates d'issues | 2 h |
| **P2** | Monétisation freemium (Lemon Squeezy/Paddle) | selon décision |

---

*Dernière mise à jour : release v2.3.1 — ajout build Windows CI + alignement versions.*
