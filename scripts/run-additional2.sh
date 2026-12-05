#!/usr/bin/env bash
# Additional runs, second part: B and C again with the self workers running during seeding (LIVE_WORKERS=1), and D.
set -euo pipefail
cd "$(dirname "$0")/.."
s=scripts/interleave.sh
export LIVE_WORKERS=1
echo "### B live"; $s 3 plans/v1-self-c.yaml:fixed30 plans/v1-self-hb-c.yaml:heartbeat10
echo "### C live + D"; $s 3 plans/v2-self-c.yaml:self1-rate1 plans/v2-lambda-b.yaml:parallel5-rate5
echo "### all done"
