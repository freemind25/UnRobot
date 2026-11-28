#!/bin/bash
# Stryker Capstone — background runner
# Runs all 10 target files sequentially, saves results to JSON

cd /home/z/my-project
rm -rf .stryker-tmp-cap
mkdir -p reports/stryker-capstone

RUN_LOG="reports/stryker-capstone/run.log"
RESULTS="reports/stryker-capstone/results.json"

echo "[]" > "$RESULTS"
echo "=== Stryker Capstone Started: $(date) ===" > "$RUN_LOG"

run_file() {
  local id=$1
  local file=$2
  echo "" >> "$RUN_LOG"
  echo "━━━ $id ━━━ $(date +%H:%M:%S)" >> "$RUN_LOG"
  
  local start=$(date +%s)
  local output
  output=$(npx stryker run --mutate "$file" --reporters clear-text --timeoutMS 20000 --concurrency 4 --tempDirName ".stryker-tmp-cap" --coverageAnalysis "all" 2>&1)
  local exit_code=$?
  local end=$(date +%s)
  local dur=$((end - start))
  
  echo "$output" >> "$RUN_LOG"
  
  # Extract score
  local score=$(echo "$output" | grep -oP 'Mutation score.*?\K[\d.]+')
  
  # Extract table
  local total=0 killed=0 survived=0 nocov=0
  local table_line=$(echo "$output" | grep "^All files")
  if [ -n "$table_line" ]; then
    total=$(echo "$table_line" | awk '{print $5}')
    killed=$(echo "$table_line" | awk '{print $7}')
    survived=$(echo "$table_line" | awk '{print $9}')
    nocov=$(echo "$table_line" | awk '{print $10}')
  fi
  
  echo "  $id: score=${score:-FAIL} ${killed}k/${survived}s/${nocov}nc ${dur}s" >> "$RUN_LOG"
  
  # Update JSON using node
  node -e "
    const fs = require('fs');
    const results = JSON.parse(fs.readFileSync('$RESULTS','utf-8'));
    const entry = {id:'$id',file:'$file',score:${score:-null},killed:$killed,survived:$survived,noCov:$nocov,total:$total,duration:$dur,error:${score:-'timeout'}};
    const idx = results.findIndex(r => r.id === '$id');
    if (idx >= 0) results[idx] = entry; else results.push(entry);
    const scored = results.filter(r => r.score !== null);
    fs.writeFileSync('$RESULTS', JSON.stringify({
      timestamp: new Date().toISOString(),
      avgScore: scored.length ? (scored.reduce((s,r) => s + (r.score||0), 0) / scored.length) : 0,
      filesAbove70: results.filter(r => r.score !== null && r.score >= 70).length,
      results
    }, null, 2));
  "
  
  rm -rf .stryker-tmp-cap
}

# Run files from smallest to largest
run_file "modLexicalRichness" "src/lib/modLexicalRichness.ts"
run_file "modSentenceVariation" "src/lib/modSentenceVariation.ts"
run_file "patternEngine" "src/lib/patternEngine.ts"
run_file "adaptiveHumanizer" "src/lib/adaptiveHumanizer.ts"
run_file "forensicsEngine" "src/lib/forensicsEngine.ts"
run_file "fixEngine" "src/lib/fixEngine.ts"
run_file "humanizationDetector" "src/lib/humanizationDetector.ts"
run_file "multiAuthor" "src/lib/multiAuthor.ts"
run_file "textAnalysis" "src/lib/textAnalysis.ts"
run_file "humanizer" "src/lib/humanizer.ts"

echo "" >> "$RUN_LOG"
echo "=== Stryker Capstone Complete: $(date) ===" >> "$RUN_LOG"

# Print summary
echo ""
echo "═══ RÉSUMÉ STRYKER CAPSTONE ═══"
node -e "
  const data = JSON.parse(require('fs').readFileSync('reports/stryker-capstone/results.json','utf-8'));
  console.log('Fichiers testés:', data.results.length);
  console.log('Score moyen:', data.avgScore.toFixed(1) + '%');
  console.log('Fichiers >= 70%:', data.filesAbove70 + '/' + data.results.length);
  console.log('');
  for (const r of data.results) {
    const icon = r.score === null ? '✗' : r.score >= 80 ? '✅' : r.score >= 70 ? '✔' : r.score >= 50 ? '⚠' : '✗';
    console.log(icon, r.id.padEnd(25), (r.score !== null ? r.score + '%' : 'FAIL').padEnd(8), (r.killed||0) + 'k/' + (r.survived||0) + 's/' + (r.noCov||0) + 'nc', r.duration + 's');
  }
"