#!/bin/bash
# Run S-004 generation in batches to avoid timeouts
# Each batch generates ~50 entries in ~2.5 minutes

cd /home/z/my-project
PYTHON=/home/z/.venv/bin/python3
SCRIPT=scripts/corpus-acquisition/generate-s004.py

echo "=== S-004 Batch Generation ==="
echo "Starting at $(date)"

# Run all 32 batches sequentially
# The script uses --resume to skip already-completed batches
$PYTHON $SCRIPT --all --max-rate 8 2>&1

echo "=== Finished at $(date) ==="

# Show final stats
$PYTHON -c "
import json
from pathlib import Path
d = Path('datasets/v3')
entries = json.loads((d / 'S-004.json').read_text()) if (d / 'S-004.json').exists() else []
m = json.loads((d / 'S-004-manifest.json').read_text()) if (d / 'S-004-manifest.json').exists() else {}
print(f'Total entries: {len(entries)}')
print(f'Manifest target: {m.get(\"targetSize\", \"?\")}')
print(f'Stats: {json.dumps(m.get(\"stats\", {}), indent=2)}')
"