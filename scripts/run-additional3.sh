#!/usr/bin/env bash
# Additional runs, third part.
#   G v2-self-b r2/r3 (workers after seeding = backlog, 1 msg/s) interleaved with v2-self-c r4 (live workers, no backlog)
#   H v2-lambda-h (25 msg/s: base / batch 1 / MaximumConcurrency 2)
#   E/F v4-redrive: redrive (report on) r2, redrive-off (report off) r1, redrive r3
set -euo pipefail
cd "$(dirname "$0")/.."
s=scripts/interleave.sh
echo "### G"
$s runs plans/v2-self-b.yaml:self1-rate1-r2
LIVE_WORKERS=1 $s runs plans/v2-self-c.yaml:self1-rate1-r4
$s runs plans/v2-self-b.yaml:self1-rate1-r3
echo "### H"; $s 3 plans/v2-lambda-h.yaml:base plans/v2-lambda-h.yaml:batch1 plans/v2-lambda-h.yaml:conc2
echo "### E/F"
for r in redrive-r2 redrive-off-r1 redrive-r3; do scripts/redrive-trial.sh "$r"; done
echo "### all done"
