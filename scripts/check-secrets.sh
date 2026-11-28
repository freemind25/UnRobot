#!/usr/bin/env bash
#
# check-secrets.sh — Garde-fou anti-réintroduction de secrets (incident MISTRAL_API_KEY).
#
# Contexte : une clé API Mistral a été commitée en dur dans 19 scripts
# d'acquisition de corpus (cf. docs/security/incident-mistral-key.md).
# L'historique a été purgé (git filter-repo) ; ce script empêche toute
# réintroduction, en pre-commit (rapide, fichiers staged) et en CI (--all).
#
# Usage :
#   bash scripts/check-secrets.sh          # scan des fichiers staged (pre-commit)
#   bash scripts/check-secrets.sh --all    # scan de tous les fichiers trackés (CI)
#
# Sortie : 0 = propre, 1 = secret détecté (le commit / la CI échoue).
#
# Portabilité : grep/find POSIX uniquement (pas de dépendance ripgrep) —
# fonctionne sur ubuntu-latest et sur les postes de développement.
#
# Faux positifs légitimes : lister un chemin par ligne dans .secretsignore
# (à la racine) pour exempter un fichier documenté.

set -u

MODE="${1:-staged}"
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "check-secrets: à exécuter dans un dépôt git" >&2
  exit 2
}
cd "$REPO_ROOT"

ALLOWLIST_FILE=".secretsignore"

# ── Collecte des fichiers à scanner ──────────────────────────────────────────
if [ "$MODE" = "--all" ]; then
  # CI : tous les fichiers trackés (git ls-files exclut node_modules/, dist/, .env…)
  FILES="$(git ls-files -z | tr '\0' '\n')"
  LABEL="tous les fichiers trackés"
else
  # Pre-commit : fichiers staged (ajoutés/copiés/modifiés), renommages inclus
  FILES="$(git diff --cached --name-only --diff-filter=ACMR -z | tr '\0' '\n')"
  LABEL="fichiers staged"
fi

if [ -z "$FILES" ]; then
  echo "✓ check-secrets: aucun fichier à scanner ($LABEL)"
  exit 0
fi

# ── Application de l'allowlist optionnelle ───────────────────────────────────
if [ -f "$ALLOWLIST_FILE" ]; then
  FILTERED=""
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    skip=0
    while IFS= read -r pat; do
      case "$f" in
        $pat) skip=1; break ;;
      esac
    done < "$ALLOWLIST_FILE"
    [ $skip -eq 0 ] && FILTERED="$FILTERED$f"$'\n'
  done <<< "$FILES"
  FILES="$FILTERED"
fi

# ── Motifs de détection ──────────────────────────────────────────────────────
# P1 : affectation littérale d'une variable à consonance secrète
#      (clé/secret/token/password) — valeur ≥ 12 caractères key-like.
P1='(^|[^[:alnum:]_])(MISTRAL[A-Z_]*|API_?KEY|APIKEY|SECRET|SECRET_?KEY|ACCESS_?TOKEN|AUTH_?TOKEN|PASSWORD|PASSWD|PASSPHRASE)[A-Z0-9_]*[[:space:]]*[=:][[:space:]]*["'"'"'][A-Za-z0-9+/_=.-]{12,}["'"'"']'
# P2 : préfixes de clés connus (OpenAI/Anthropic-like, GitHub, AWS, Slack, Google, npm)
P2='sk-[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[bpars]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,}|_authToken[[:space:]]*[=:]'
# P3 : JWT persisté en dur (en-tête HS/RS typique, ≥20 car. après le préfixe
#      pour éviter l'auto-détection de ce script) — ex: clés Supabase service_role
P3='eyJhbGciOi[A-Za-z0-9_-]{20,}'
# P4 : endpoint Mistral avec clé en query/path (jamais légitime en clair)
P4='api\.mistral\.ai[^[:space:]]*[A-Za-z0-9]{24,}'

COMBINED="$P1|$P2|$P3|$P4"

# Lignes autorisées (faux positifs connus, vérifiés par revue) :
# - lecture depuis l'environnement (os.environ.get / process.env / import.meta.env)
# - placeholder d'historique purgé et valeurs vides/template
ALLOW_RE='(os\.environ\.get|process\.env\.|process\.env\[|import\.meta\.env|getenv|<<< *[A-Z_]+ *>>>|\$\{[A-Za-z_]+\}|\{\{[A-Za-z_]+\}\}|CLE-API-PURGEE|your[-_]?api[-_]?key|<your[_-].*[_-]key[_-]here>|example[_-]?key|xxxxx)'

findings=0
scanned=0
while IFS= read -r f; do
  [ -z "$f" ] && continue
  # Blocage direct : le fichier .env réel (jamais .env.example) ne doit PAS être commité
  if [ "$f" = ".env" ]; then
    echo "✗ SECRET: '.env' ne doit jamais être commité (utiliser .env.example comme modèle)." >&2
    findings=$((findings + 1))
    continue
  fi
  [ -f "$f" ] || continue
  scanned=$((scanned + 1))
  matches=$(grep -nE "$COMBINED" -- "$f" 2>/dev/null | grep -vE "$ALLOW_RE" 2>/dev/null) || true
  if [ -n "$matches" ]; then
    findings=$((findings + 1))
    echo "✗ SECRET détecté: $f" >&2
    echo "$matches" | head -5 | cut -c1-160 >&2
    echo "  → Règle: les secrets vivent dans l'environnement (.env local, non commité)." >&2
    echo "  → Si faux positif: documenter le chemin dans .secretsignore (une révision humaine est requise)." >&2
  fi
done <<< "$FILES"

echo "check-secrets [$MODE]: $scanned fichier(s) scanné(s), $findings signalement(s)."
if [ "$findings" -gt 0 ]; then
  echo "✗ Commit bloqué — cf. docs/security/incident-mistral-key.md" >&2
  exit 1
fi
echo "✓ Aucun secret détecté."
exit 0
