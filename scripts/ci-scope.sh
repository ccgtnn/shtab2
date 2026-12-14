#!/usr/bin/env bash
set -euo pipefail

# PR uses the merge base, push covers the entire batch. Unknown base means verify both.
tracker=false
game=false
if [[ -z ${RANGE:-} ]] || ! git diff --no-renames --name-only -z "$RANGE" -- > "$RUNNER_TEMP/paths"; then
  tracker=true
  game=true
else
  while IFS= read -r -d '' file; do
    case "$file" in
      card-game/*) game=true ;;
      scripts/ci-scope.sh|scripts/worker.js|scripts/pwa.mjs|scripts/imports.mjs) tracker=true; game=true ;;
      src/*|public/*|e2e/*|docs/*|index.html|scripts/*|eslint.config.js|playwright.config.ts|tsconfig.json|vite.config.ts|package*.json)
        tracker=true ;;
      *) tracker=true; game=true ;;
    esac
  done < "$RUNNER_TEMP/paths"
fi
echo "tracker=$tracker"
echo "game=$game"
