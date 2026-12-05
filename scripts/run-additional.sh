#!/usr/bin/env bash
# Additional runs A-D (after the first production round). Interleaved; stops at the first failing or dirty trial.
#   A v1-lambda-b      wait for the visibility change to apply before seeding (vis30 / vis360, idempotency off)
#   B v1-self*-b       self workers that keep up with the input, more spikes (fixed 30 s / heartbeat)
#   C v2-self-b        one self worker below its capacity (no backlog)
#   D v2-lambda-b      Lambda in parallel at 5 msg/s
set -euo pipefail
cd "$(dirname "$0")/.."
s=scripts/interleave.sh
echo "### A"; VIS_SETTLE_SEC=90 $s 3 plans/v1-lambda-b.yaml:vis30-idem-off plans/v1-lambda-b.yaml:vis360-idem-off
echo "### B"; $s 3 plans/v1-self-b.yaml:fixed30 plans/v1-self-hb-b.yaml:heartbeat10
echo "### C+D"; $s 3 plans/v2-self-b.yaml:self1-rate1 plans/v2-lambda-b.yaml:parallel5-rate5
echo "### all done"
