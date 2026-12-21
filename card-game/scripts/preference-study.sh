#!/usr/bin/env bash
set -euo pipefail
dir=${1:?Specify a dedicated work directory}
shift
if [[ ${1:-} == --rollout ]]; then dir="$dir/rollout"; fi
for profile in --repeat --mammoths; do
  node scripts/preference-data.mjs "$dir" "$profile" "$@"
  node scripts/preference-train.mjs "$dir" "$profile" "$@"
  node scripts/preference-control.mjs "$dir" "$profile" "$@"
done
node scripts/preference-export.mjs "$dir"
