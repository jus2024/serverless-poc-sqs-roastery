#!/usr/bin/env bash
# Run trials of several plans in interleaved order (A B A B ...) when the conditions cannot share one plan file
# (the reader is plan-level, so e.g. self worker vs. Lambda need two plans).
#
# usage: scripts/interleave.sh <reps> <plan.yaml>:<condition> [...]      rep 1 of every pair, then rep 2, ...
#        scripts/interleave.sh runs <plan.yaml>:<condition>-r<n> [...]   explicit runs, in the given order
#
# Stops at the first failing trial. A trial that failed in seed must not be resumed: run a new rep instead.
#
# Readers keep consuming for a short while after they report "stopped": an ESM that is already "Disabled" was seen
# processing messages for ~12 s, and a pipe that was stopping leaked into the next trial. So every trial waits
# QUIET_SEC first, and after it the ledger must show only the plan's own reader (otherwise: stop, the run is dirty).
set -euo pipefail
QUIET_SEC="${QUIET_SEC:-90}"
mode="$1"; shift

one() {
  local plan="$1" run="$2"
  echo "=== $(date -u +%FT%TZ) $plan $run (quiet ${QUIET_SEC}s first)"
  sleep "$QUIET_SEC"
  # VIS_SETTLE_SEC > 0: SetQueueAttributes (visibility) takes up to ~60 s to apply, so wait between configure and seed
  if [ "${VIS_SETTLE_SEC:-0}" -gt 0 ]; then
    for ph in preflight configure; do
      npx tsx src/cli/trial.ts --plan "$plan" --run "$run" --only "$ph" || { echo "STOPPED at $plan $run ($ph)"; exit 3; }
    done
    echo "visibility settle: waiting ${VIS_SETTLE_SEC}s after configure"
    sleep "$VIS_SETTLE_SEC"
    from=(--from idle)
  else
    from=()
  fi
  if ! npx tsx src/cli/trial.ts --plan "$plan" --run "$run" "${from[@]}" --metrics-wait 150; then
    echo "STOPPED at $plan $run"
    exit 3
  fi
  local id
  id="$(sed -n 's/^plan: *//p' "$plan")-$run"
  if ! node -e '
    const d = require(process.argv[1]);
    const bad = (d.readers_seen || []).filter((r) => r !== d.reader_kind);
    if (bad.length) { console.log(`READER CONFLICT in ${d.run_id}: ${JSON.stringify(d.readers_seen)}`); process.exit(1); }
  ' "$PWD/docs/poc/data/$id.json"; then
    echo "STOPPED after $plan $run (dirty: another reader processed its messages)"
    exit 4
  fi
}

if [ "$mode" = runs ]; then
  for pr in "$@"; do one "${pr%%:*}" "${pr##*:}"; done
else
  for r in $(seq 1 "$mode"); do
    for pc in "$@"; do one "${pc%%:*}" "${pc##*:}-r$r"; done
  done
fi
echo "=== $(date -u +%FT%TZ) all done"
