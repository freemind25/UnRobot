# Incident de sécurité — clé API Mistral exposée

**Statut : clôturé côté dépôt — risque résiduel accepté par le porteur du projet (voir §4).**
**Dernière mise à jour : clôture S2 (branche `chore/s2-refactor`, avant force-push).**

---

## 1. Résumé de l'incident

Une clé API Mistral (`MISTRAL_API_KEY`) a été commitée **en dur** dans 19 scripts
d'acquisition de corpus (`scripts/corpus-acquisition/*.py`) d'un dépôt **public**
(`freemind25/UnRobot`). La clé permettait de générer les corpus S-003/S-004/S-005
via l'API Mistral (modèles `mistral-*` et `codestral-latest`).

- **Ressource exposée** : clé API Mistral (compte personnel du porteur).
- **Exposition** : historique git public + clones/forks éventuels.
- **Données en jeu** : consommation de quota / facturation API ; pas de données
  personnelles dans le dépôt.

## 2. Chronologie de la remédiation

| Phase | Action | Résultat |
|---|---|---|
| S0 | Suppression de la clé en dur des 19 scripts → `os.environ.get("MISTRAL_API_KEY", "")` ; ajout de `.env.example` documenté (commit `681658a`) | ✅ Arbre de travail propre |
| S0 | Purge d'historique via `git filter-repo` : la clé littérale remplacée par le placeholder dans **tous** les blobs | ✅ Plus aucun octet de clé dans l'historique |
| S2 (clôture) | **Vérification indépendante** : scans regex de l'arbre et de l'historique (affectations de clés, préfixes de clés 32-caractères, `git log -S mistral`) | ✅ Aucune trace de clé — uniquement le placeholder |
| S2 (clôture) | Purge complémentaire du fichier `.env` historique (identifiants Supabase VITE_*) | ✅ Histoire canonique finale sans aucun fichier d'environnement |
| S2 (clôture) | Garde-fou anti-réintroduction (`scripts/check-secrets.sh` + hook pre-commit + étape CI) | ✅ Testé (arbre propre 677 fichiers, clé plantée → commit bloqué) |

## 3. Contrôles compensatoires en place (ce dépôt)

1. **Histoire canonique propre** : la branche qui sera poussée (force-push) ne
   contient aucune matière secrète — vérifiée par scans automatisés et revue
   manuelle des commits liés (`681658a`, `cb0dff7`, `c03925b`).
2. **`scripts/check-secrets.sh`** :
   - `bash scripts/check-secrets.sh` → scanne les fichiers **staged** (hook pre-commit, < 1 s) ;
   - `bash scripts/check-secrets.sh --all` → scanne tous les fichiers trackés (**étape CI n°1**, avant `npm install`) ;
   - motifs : affectations de secrets, préfixes de clés connus (OpenAI-like, GitHub, AWS, Slack, Google, npm `_authToken`), JWT en dur, endpoint Mistral avec credential ;
   - allowlist documentée via `.secretsignore` (une ligne = un chemin, requiert revue humaine).
3. **`.env` jamais commité** : le hook bloque le staging de `.env` ; `.env.example`
   sert de modèle (valeurs vides uniquement).
4. **Principe** : les secrets vivent dans l'environnement local (`.env` non commité,
   variables CI GitHub `settings/secrets` si besoin un jour).

## 4. Décision du porteur : **la clé N'est PAS révoquée**

> Décision explicite du porteur du projet : conserver la clé Mistral active.
> Cette décision est enregistrée ici pour trace et vaut **acceptation du risque résiduel**.

Conséquences assumées :

- Toute personne ayant cloné/forké le dépôt **avant** le force-push, ou ayant
  consulté l'historique mis en cache par GitHub, peut potentiellement connaître
  la clé tant qu'elle n'est pas tournée (rotation).
- Le dépôt GitHub conserve des objets orphelins accessibles par SHA jusqu'à
  garbage collection interne (et éventuellement via le support GitHub).

## 5. Mesures recommandées au porteur (non bloquantes, hors dépôt)

1. **Surveiller la consommation** sur <https://console.mistral.ai/> : relevé
   d'usage hebdomadaire + alerte de facturation. Une consommation anormale est
   le signal qu'une fuite est exploitée — la révoquer devient alors impératif.
2. **Programmer une rotation à date fixe** (ex. sous 30 jours) : créer une
   nouvelle clé, basculer les scripts d'acquisition, puis révoquer l'ancienne.
   Une rotation planifiée n'est pas une révocation d'urgence : elle ne casse
   rien si coordonnée, et clôt définitivement le risque.
3. **Après le force-push** : demander à GitHub Support la purge des vues en
   cache et des PR/fork référencant l'ancien historique
   (cf. docs GitHub « Removing sensitive data from a repository »).
4. **Vérifier les forks** : la liste des forks du dépôt indique qui détient
   potentiellement l'ancien historique.

## 6. Procédure de publication (remplace le prérequis « révoquer avant push »)

⚠️ **Commandes à exécuter par le porteur depuis une copie locale authentifiée** —
aucun identifiant n'est présent dans le sandbox.

```bash
# 0) (recommandé) vérifier la propreté locale avant publication
npm ci --legacy-peer-deps || npm install --legacy-peer-deps
npm run typecheck && npm run lint && npm run build
npx vitest run --reporter=dot
bash scripts/check-secrets.sh --all   # doit afficher « Aucun secret détecté »

# 1) Publier l'historique purgé (remplace l'ancien historique public)
git push --force origin chore/s2-refactor           # branche d'audit
git push --force origin chore/s2-refactor:main      # canonisation

# 2) Vérifier qu'aucun SHA de l'ancien historique ne résout encore
git ls-remote origin

# 3) (recommandé, cf. §5.3) contacter GitHub Support pour le cache post-force-push
```

> Note : `git push --force` est volontaire — c'est le mécanisme qui remplace
> l'historique exposé par l'historique purgé. Les collaborateurs doivent
> re-cloner (ou `git fetch && git reset --hard origin/main`).

## 7. Ré-verification (reproductible)

```bash
# Aucun fichier .env dans l'historique canonique :
git log --all --oneline -- .env            # → vide

# Aucune matière secrète dans l'historique (échantillon corpus, là où était la clé) :
git grep -I -E '(API_KEY|api_key)[[:space:]]*=[[:space:]]*["'"'"'][A-Za-z0-9]{16,}' \
  $(git rev-list --all -- scripts/corpus-acquisition)   # → vide

# Scan de l'arbre courant :
bash scripts/check-secrets.sh --all        # → « Aucun secret détecté. »
```

## 8. Suites non exécutables (lien avec la décision D5)

Les suites `tests/regression|scientific` épinglées sur le corpus N1 (jamais
commité) restent exclues de vitest (5 fichiers, cf. `vitest.config.mjs`).
`tests/unit/corpus-n1-validation.test.ts` a été supprimé (couverture générique
déjà assurée par `src/lib/__tests__/corpus-schema.test.ts`). La réintégration
des 5 suites suppose que le porteur committe le dataset N1 — décision lui
revenant.
