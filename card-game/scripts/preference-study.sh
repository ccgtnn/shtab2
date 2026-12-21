#!/usr/bin/env bash
set -euo pipefail
dir=${1:?Specify a dedicated work directory}
for profile in --repeat --mammoths; do
  node scripts/preference-data.mjs "$dir" "$profile"
  node scripts/preference-train.mjs "$dir" "$profile"
  node scripts/preference-control.mjs "$dir" "$profile"
done
node scripts/preference-export.mjs "$dir"
