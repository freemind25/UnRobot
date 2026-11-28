#!/bin/bash
# Stryker PLI Capstone — Runner script
cd /home/z/my-project

echo "╔══════════════════════════════════════════════════════╗"
echo "║   UnRobot — Stryker Mutation Testing (PLI Capstone) ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
echo "Target: multiAuthor.ts + adaptiveHumanizer.ts"
echo "Config: stryker-pli.conf.mjs"
echo "Start: $(date)"
echo ""

npx stryker run stryker-pli.conf.mjs 2>&1

EXIT_CODE=$?
echo ""
echo "End: $(date)"
echo "Exit code: $EXIT_CODE"
exit $EXIT_CODE