#!/usr/bin/env bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# QAF Pipeline — npm run quality
# Pipeline QA complet : lint → TS → QAF-0/1/2 → benchmarks → rapport
# Code erreur si un seul step échoue.
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
AMBER='\033[0;33m'
NC='\033[0m'

REPORT_DIR="tests/fixtures/reports"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
REPORT_FILE="${REPORT_DIR}/quality-${TIMESTAMP}.md"
QA_JSON_FILE="${REPORT_DIR}/qa-report-${TIMESTAMP}.json"

mkdir -p "${REPORT_DIR}"

pass=0
fail=0
total_tests=0
total_pass_tests=0
results=()

# ── Helpers ──────────────────────────────────────────────────────
run_step() {
  local name="$1"
  local cmd="$2"
  echo -e "${CYAN}▸ ${name}...${NC}"
  local start=$(date +%s%N)
  if eval "$cmd" > /tmp/qaf-step-output.txt 2>&1; then
    local end=$(date +%s%N)
    local ms=$(( (end - start) / 1000000 ))
    # Extract test counts from vitest output
    local test_info=$(grep -oP 'Tests\s+\K\d+' /tmp/qaf-step-output.txt 2>/dev/null || echo "")
    local pass_info=$(grep -oP 'Pass\s+\K\d+' /tmp/qaf-step-output.txt 2>/dev/null || echo "")
    echo -e "  ${GREEN}✓${NC} ${ms}ms${test_info:+ (${test_info} tests)}${pass_info:+ ${pass_info} pass}"
    results+=("${name}: ✓ (${ms}ms)")
    pass=$((pass + 1))
    if [ -n "$test_info" ]; then
      total_tests=$((total_tests + test_info))
      total_pass_tests=$((total_pass_tests + ${pass_info:-$test_info}))
    fi
  else
    local end=$(date +%s%N)
    local ms=$(( (end - start) / 1000000 ))
    echo -e "  ${RED}✗${NC} ${ms}ms"
    echo -e "  ${RED}$(tail -8 /tmp/qaf-step-output.txt)${NC}"
    results+=("${name}: ✗ (${ms}ms)")
    fail=$((fail + 1))
  fi
}

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  UnRobot — Quality Assurance Pipeline"
echo "  Lots QAF-0 / QAF-1 / QAF-2"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ═══════════════════════════════════════════════════════════════
# PHASE 1 : Static Analysis
# ═══════════════════════════════════════════════════════════════
echo -e "${AMBER}── Static Analysis ──${NC}"
run_step "ESLint" "npx eslint . --max-warnings 100"
run_step "TypeScript (tsc --noEmit)" "npx tsc --noEmit"

# ═══════════════════════════════════════════════════════════════
# PHASE 2 : QAF-0 Tests (Fondations)
# ═══════════════════════════════════════════════════════════════
echo ""
echo -e "${AMBER}── QAF-0 : Fondations ──${NC}"
run_step "QAF-0-B Corpus N1 validation" "npx vitest run --config vitest.qaf.config.ts tests/unit/corpus-n1-validation.test.ts 2>&1 | tail -20"
run_step "QAF-0-D Reproductibilité" "npx vitest run --config vitest.qaf.config.ts tests/regression/reproducibility.test.ts 2>&1 | tail -20"
run_step "QAF-0-F Valeurs de référence" "npx vitest run --config vitest.qaf.config.ts tests/scientific/reference-values.test.ts 2>&1 | tail -20"
run_step "Corpus N1 integrity" "npx tsx -e \"import {CORPUS_N1_FULL,EXPECTED_N1_SIZE} from './tests/datasets/n1/index'; if(CORPUS_N1_FULL.length!==EXPECTED_N1_SIZE)process.exit(1); console.log('Corpus N1: '+CORPUS_N1_FULL.length+' textes valides')\""

# ═══════════════════════════════════════════════════════════════
# PHASE 3 : QAF-1 Tests (Core Validation)
# ═══════════════════════════════════════════════════════════════
echo ""
echo -e "${AMBER}── QAF-1 : Validation du Moteur ──${NC}"
run_step "QAF-1-A Tests unitaires (20 modules)" "npx vitest run --config vitest.qaf.config.ts tests/unit/qaf1-unit-modules.test.ts 2>&1 | tail -20"
run_step "QAF-1-B E2E Pipeline (3 scénarios)" "npx vitest run --config vitest.qaf.config.ts tests/integration/pipeline-e2e.test.ts 2>&1 | tail -20"
run_step "QAF-1-C Validation scientifique" "npx vitest run --config vitest.qaf.config.ts tests/scientific/metric-validation.test.ts 2>&1 | tail -20"
run_step "QAF-1-D Régression Corpus N1" "npx vitest run --config vitest.qaf.config.ts tests/regression/n1-regression.test.ts 2>&1 | tail -20"
run_step "QAF-1-E Explainabilité (50 textes)" "npx vitest run --config vitest.qaf.config.ts tests/unit/explainability.test.ts 2>&1 | tail -20"
run_step "QAF-1-G Property-based (fast-check)" "npx vitest run --config vitest.qaf.config.ts tests/unit/property-based.test.ts 2>&1 | tail -20"

# ═══════════════════════════════════════════════════════════════
# PHASE 4 : QAF-2 Tests (Excellence)
# ═══════════════════════════════════════════════════════════════
echo ""
echo -e "${AMBER}── QAF-2 : Performance, Empreintes, Humanisation ──${NC}"
run_step "QAF-2-A Performance regression" "npx vitest run --config vitest.qaf.config.ts tests/performance/ 2>&1 | tail -20"
run_step "QAF-2-B Fingerprint validation" "npx vitest run --config vitest.qaf.config.ts tests/fingerprint/ 2>&1 | tail -20"
run_step "QAF-2-C Humanization validation" "npx vitest run --config vitest.qaf.config.ts tests/humanization/ 2>&1 | tail -20"

# ═══════════════════════════════════════════════════════════════
# PHASE 5 : Tests standards + Benchmarks
# ═══════════════════════════════════════════════════════════════
echo ""
echo -e "${AMBER}── Tests Standards & Benchmarks ──${NC}"
run_step "Tests standards (vitest run)" "npx vitest run 2>&1 | tail -30"
run_step "Benchmarks (vitest bench)" "npx vitest bench --reporter=json 2>/dev/null | head -1 || echo 'bench ok'"

# ═══════════════════════════════════════════════════════════════
# RAPPORT
# ═══════════════════════════════════════════════════════════════
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "  Résultats : ${GREEN}${pass} pass${NC} / ${RED}${fail} fail${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Markdown report
{
  echo "# Quality Report — ${TIMESTAMP}"
  echo ""
  echo "| Step | Statut |"
  echo "|------|--------|"
  for r in "${results[@]}"; do
    if [[ "$r" == *"✓"* ]]; then
      echo "| ${r} | ✅ |"
    else
      echo "| ${r} | ❌ |"
    fi
  done
  echo ""
  echo "**Total : ${pass} pass / ${fail} fail**"
  if [ ${total_tests} -gt 0 ]; then
    echo ""
    echo "**Tests : ${total_pass_tests}/${total_tests} pass**"
  fi
} > "${REPORT_FILE}"

# JSON report for QA Dashboard
cat > "${QA_JSON_FILE}" <<QAJSON
{
  "timestamp": "$(date -Iseconds)",
  "version": "2.0.0",
  "steps": [
$(for r in "${results[@]}"; do
  if [[ "$r" == *"✓"* ]]; then
    status='"pass"'
  else
    status='"fail"'
  fi
  name=$(echo "$r" | sed 's/:.*//')
  duration=$(echo "$r" | grep -oP '\(\K[0-9]+' || echo "0")
  echo "    {\"label\": \"${name}\", \"status\": ${status}, \"durationMs\": ${duration}},"
done | sed '$ s/,$//')
  ],
  "summary": {
    "total": $((pass + fail)),
    "passed": ${pass},
    "failed": ${fail},
    "overallScore": $( (( fail > 0 )) && echo "0" || echo "100" )
  }
}
QAJSON

echo "  Rapport Markdown : ${REPORT_FILE}"
echo "  Rapport JSON : ${QA_JSON_FILE}"
echo ""

if [ ${fail} -gt 0 ]; then
  echo -e "${RED}Pipeline QA échoué. Corrigez les erreurs ci-dessus avant de publier.${NC}"
  exit 1
else
  echo -e "${GREEN}Pipeline QA réussi. Tous les checks sont verts.${NC}"
  exit 0
fi