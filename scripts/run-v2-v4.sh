#!/usr/bin/env bash
# Production runs on EC2, interleaved across the paired plan files. Stops at the first failing or dirty trial.
#
# Dirty runs (another reader processed some of their messages; excluded from the results, replaced by new reps):
#   v1-self-fixed30-r1   the V1 pipe was still stopping
#   v2-self-self1-r2/r3  the V2 ESM kept consuming ~12 s after it reported Disabled
set -euo pipefail
cd "$(dirname "$0")/.."
s=scripts/interleave.sh
echo "### V1 self (replacement)"; $s runs plans/v1-self.yaml:fixed30-r4
echo "### V2"; $s runs plans/v2-self.yaml:self1-r4 plans/v2-lambda.yaml:parallel5-r3 plans/v2-self.yaml:self1-r5
echo "### V3"; $s 3 plans/v3-std.yaml:g1 plans/v3-ht.yaml:g1 plans/v3-std.yaml:g6 plans/v3-ht.yaml:g6 plans/v3-std.yaml:g12 plans/v3-ht.yaml:g12
echo "### V4"; $s 3 plans/v4-fifo.yaml:report-on plans/v4-std.yaml:report-on plans/v4-fifo.yaml:report-off plans/v4-std.yaml:report-off
echo "### V4 pipe"; $s 3 plans/v4-pipe-nodlq.yaml:nodlq plans/v4-pipe-srcdlq.yaml:srcdlq
echo "### all done"
