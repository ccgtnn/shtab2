#!/usr/bin/env bash
set -euo pipefail
dir=${1:?Specify a dedicated work directory}
shift
case "$*" in
  "") ;;
  --rollout) dir="$dir/rollout" ;;
  --priority) dir="$dir/priority"; set -- --rollout --priority ;;
  *) echo "Expected --rollout or --priority" >&2; exit 2 ;;
esac
for profile in --repeat --mammoths; do
  node scripts/preference-data.mjs "$dir" "$profile" "$@"
  node scripts/preference-train.mjs "$dir" "$profile" "$@"
  node scripts/preference-control.mjs "$dir" "$profile" "$@"
done
node scripts/preference-export.mjs "$dir"
