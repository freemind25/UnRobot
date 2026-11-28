#!/bin/bash
# Auto-generating S-004 corpus to 1000 entries
# Runs gen-s004-incr.py repeatedly, +60 entries each round
# Saves progress to /tmp/s004-auto.log

cd /home/z/my-project
PYTHON=/home/z/.venv/bin/python3
SCRIPT=scripts/corpus-acquisition/gen-s004-incr.py
TARGET=1000
LOG=/tmp/s004-auto.log

echo "Starting S-004 auto-generation at $(date)" > "$LOG"
echo "Target: $TARGET entries" >> "$LOG"

while true; do
    COUNT=$($PYTHON -c "import json; print(len(json.load(open('datasets/v3/S-004.json'))))" 2>/dev/null || echo 0)
    echo "$(date '+%H:%M:%S') Current: $COUNT / $TARGET" >> "$LOG"
    
    if [ "$COUNT" -ge "$TARGET" ]; then
        echo "TARGET REACHED: $COUNT entries" >> "$LOG"
        break
    fi
    
    NEXT=$((COUNT + 60))
    if [ "$NEXT" -gt "$TARGET" ]; then
        NEXT=$TARGET
    fi
    
    echo "  Generating up to $NEXT..." >> "$LOG"
    PYTHONUNBUFFERED=1 $PYTHON -u $SCRIPT $NEXT >> "$LOG" 2>&1
    
    # Small pause between rounds
    sleep 2
done

echo "Finished at $(date)" >> "$LOG"
# Final stats
$PYTHON -c "
import json
d=json.load(open('datasets/v3/S-004.json'))
wc=[e['metadata']['wordCount'] for e in d]
models={}; langs={}; doms={}
for e in d:
    models[e['llmModel']]=models.get(e['llmModel'],0)+1
    langs[e['language']]=langs.get(e['language'],0)+1
    doms[e['domain']]=doms.get(e['domain'],0)+1
print(f'FINAL: {len(d)} entries, {sum(wc):,} words')
print(f'Models: {models}')
print(f'Langs: {langs}')
print(f'Domains: {doms}')
" >> "$LOG" 2>&1