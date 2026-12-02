#!/usr/bin/env bash
# Run trials of several plans in interleaved order (A B A B ...) when the conditions cannot share one plan file
# (the reader is plan-level, so e.g. self worker vs. Lambda need two plans).
#
# usage: scripts/interleave.sh <reps> <plan.yaml>:<condition> [<plan.yaml>:<condition> ...]
#   runs rep 1 of every pair, then rep 2, ... and stops at the first failing trial.
#   A trial that is already complete (all phases in its state file) is skipped by `trial` itself.
#   A trial that failed in seed must not be resumed: add a rep and rerun with a higher <reps> instead.
set -euo pipefail
reps="$1"; shift
for r in $(seq 1 "$reps"); do
  for pc in "$@"; do
    plan="${pc%%:*}"; cond="${pc##*:}"
    echo "=== $(date -u +%FT%TZ) $plan $cond-r$r"
    if ! npx tsx src/cli/trial.ts --plan "$plan" --run "$cond-r$r" --metrics-wait 150; then
      echo "STOPPED at $plan $cond-r$r"
      exit 3
    fi
  done
done
echo "=== $(date -u +%FT%TZ) all done"
