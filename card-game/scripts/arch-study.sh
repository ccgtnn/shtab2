#!/usr/bin/env bash
# Run from card-game. Use a dedicated directory for the entire study.
set -euo pipefail
dir=${1:?Specify a work directory}
for profile in --repeat --mammoths; do
  node scripts/arch-data.mjs "$dir" "$profile"
done
for profile in --repeat --mammoths; do
  for key in A B C D E F; do echo "$key $profile"; done
done | xargs -P 5 -n 2 node scripts/arch-train.mjs "$dir"
keys=$(node scripts/arch-rank.mjs "$dir")
for profile in --repeat --mammoths; do
  node scripts/arch-round.mjs "$dir" "$keys" "$profile"
done
keys=$(node scripts/arch-rank.mjs "$dir" --mini)
for profile in --repeat --mammoths; do
  node scripts/arch-data.mjs "$dir" "$profile" --long
  for ((i=0;i<3;i++)); do echo "${keys:i:1} $profile --long"; done |
    xargs -P 3 -n 3 node scripts/arch-train.mjs "$dir"
  node scripts/arch-round.mjs "$dir" "$keys" "$profile" --long
done
node scripts/arch-export.mjs "$dir"
