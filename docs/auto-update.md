# Mise à jour automatique (tauri-plugin-updater)

L'application desktop (Tauri) peut se mettre à jour depuis l'application
elle-même : bouton « Mises à jour » dans la barre latérale (desktop uniquement).

## Côté application (déjà en place)

- `src-tauri/Cargo.toml` : `tauri-plugin-updater`, `tauri-plugin-process`.
- `src-tauri/src/lib.rs` : initialisation des plugins (process + updater en
  `setup`, cfg desktop).
- `src-tauri/tauri.conf.json` : `bundle.createUpdaterArtifacts = true` et
  `plugins.updater` (pubkey + endpoints + installMode passive).
- `src-tauri/capabilities/default.json` : `updater:default` et `process:default`
  (couvrent check, download-and-install et restart).
- `src/lib/tauri/updater.ts` : `promptAndInstallUpdate(t)` — vérifie, demande
  confirmation, télécharge, vérifie la signature minisign, installe et relance.
  No-op en mode web.
- `src/components/AppShell/Sidebar.tsx` : bouton de mise à jour (Tauri uniquement).

## Mise en service (une fois)

1. **Générer la paire de clés de signature** (minisign) sur la machine de
   release / CI :

   ```sh
   npx tauri signer generate -w ~/.tauri/unrobot.key
   ```

   Cela produit `~/.tauri/unrobot.key` (privée) et `~/.tauri/unrobot.key.pub`.

2. **Embarquer la clé publique** : copier le contenu *complet* de
   `unrobot.key.pub` dans `src-tauri/tauri.conf.json` → `plugins.updater.pubkey`
   (remplacer le placeholder `REPLACE_WITH_TAURI_SIGNING_PUBLIC_KEY`).

3. **Secrets GitHub** (Settings → Secrets and variables → Actions) :
   - `TAURI_SIGNING_PRIVATE_KEY` : contenu de `unrobot.key` (ou son chemin, selon
     la convention Tauri).
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` : mot de passe de la clé (vide si aucune).

   ⚠️ Ne jamais committer la clé privée. La conserver hors du dépôt.

4. **Endpoint** : par défaut, le manifeste est servi par la release GitHub
   (`.../releases/latest/download/latest.json`). `tauri-action` le génère
   automatiquement lors d'un push de tag `v*`.

## Fonctionnement

- L'app interroge l'endpoint ; si une version plus récente existe, elle propose
  la mise à jour, télécharge, vérifie la signature minisign, installe et
  relance l'application ; sinon elle affiche « dernière version ».
- La release du tag doit être **publiée** (ni brouillon ni prerelease) : sinon
  `/releases/latest/download/latest.json` ne résout rien.
- Le dépôt GitHub doit être **public** : sinon l'endpoint renvoie 404 et
  l'auto-update échoue avec « could not fetch a valid JSON from remote ».
- Sans clé privée configurée en CI, aucun `.sig` n'est produit et l'auto-update
  est inopérant (l'app reste fonctionnelle, le bouton affiche une erreur).

## Notes

- `pubkey` est compilé dans le binaire : changer de clé impose une nouvelle
  release signée avec l'ancienne clé pour la transition.
- L'installateur Windows utilise le mode `passive` (pas d'interaction).
- En mode web (Vercel), `isTauri()` est faux : aucune vérification n'est faite.
