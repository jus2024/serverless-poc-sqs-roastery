#!/usr/bin/env bash
# Production runs V2 -> V3 -> V4 on EC2, interleaved across the paired plan files. Stops at the first failing trial.
set -euo pipefail
cd "$(dirname "$0")/.."
s=scripts/interleave.sh
echo "### V2"; $s 3 plans/v2-self.yaml:self1 plans/v2-lambda.yaml:parallel5
echo "### V3"; $s 3 plans/v3-std.yaml:g1 plans/v3-ht.yaml:g1 plans/v3-std.yaml:g6 plans/v3-ht.yaml:g6 plans/v3-std.yaml:g12 plans/v3-ht.yaml:g12
echo "### V4"; $s 3 plans/v4-fifo.yaml:report-on plans/v4-std.yaml:report-on plans/v4-fifo.yaml:report-off plans/v4-std.yaml:report-off
echo "### V4 pipe"; $s 3 plans/v4-pipe-nodlq.yaml:nodlq plans/v4-pipe-srcdlq.yaml:srcdlq
echo "### all done"
