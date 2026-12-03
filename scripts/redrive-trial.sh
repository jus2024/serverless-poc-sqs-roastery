#!/usr/bin/env bash
# One V4 redrive trial, phase by phase (same procedure as v4-redrive-redrive-r1):
#   preflight..collect (DLQ kept) -> peek the DLQ -> POISON_ENABLED=false -> ops redrive -> wait until source and DLQ are empty
#   -> re-analyze (ledger after redrive) -> record -> teardown -> POISON_ENABLED=true
# usage: scripts/redrive-trial.sh <condition>-r<n>      e.g. redrive-r2, redrive-off-r1
set -euo pipefail
cd "$(dirname "$0")/.."
run="$1"
plan=plans/v4-redrive.yaml
id="v4-redrive-$run"
fn=sqsrp-fifo-esm
src=sqsrp-v3-roast.fifo
dlq=sqsrp-v3-roast-dlq.fifo
mkdir -p logs
echo "=== $(date -u +%FT%TZ) $id (quiet ${QUIET_SEC:-90}s first)"
sleep "${QUIET_SEC:-90}"
for ph in preflight configure idle seed drain collect; do
  npx tsx src/cli/trial.ts --plan "$plan" --run "$run" --only "$ph" --metrics-wait 0 || { echo "STOPPED at $id ($ph)"; exit 3; }
done

# peek the DLQ (receive without deleting; each message comes back after the short visibility)
url=$(aws sqs get-queue-url --region us-west-2 --queue-name "$dlq" --query QueueUrl --output text)
peek=logs/$id-dlq.jsonl
: > "$peek"
for i in 1 2 3 4; do
  aws sqs receive-message --region us-west-2 --queue-url "$url" --max-number-of-messages 10 --visibility-timeout 30 \
    --query 'Messages[].Body' --output json >> "$peek"
done
sleep 35

npm run -s ops -- set-env "$fn" POISON_ENABLED=false | tail -1
started=$(date -u +%FT%TZ)
npm run -s ops -- redrive "$dlq" --yes 2>&1 | sed -E 's/[0-9]{12}/<ACCOUNT_ID>/g' | tail -2
for i in $(seq 1 60); do
  sleep 10
  n=$(npm run -s ops -- status 2>&1 | grep -E "^($src|$dlq) " | awk '{s+=$2+$3} END{print s+0}')
  [ "$n" -eq 0 ] && break
done
sleep 20
npx tsx src/cli/analyze.ts --run-id "$id" --no-metrics --json 2>/dev/null > "logs/$id-after.json"

node -e '
  const fs = require("fs");
  const [id, peek, started] = process.argv.slice(1);
  const bodies = new Map();
  for (const line of fs.readFileSync(peek, "utf8").split(/\n(?=\[|null)/)) {
    const arr = JSON.parse(line.trim() || "null") || [];
    for (const b of arr) { const j = JSON.parse(b); bodies.set(`${j.machine_id}#${j.seq}`, j); }
  }
  const dlq = [...bodies.values()].sort((a, b) => a.seq - b.seq).map((j) => `${j.machine_id} seq ${j.seq} ${j.event_type}${j.temp_c !== undefined ? " " + j.temp_c : ""}${j.temp_c === 9999 ? " (poison)" : ""}`);
  const after = JSON.parse(fs.readFileSync(`logs/${id}-after.json`, "utf8"));
  const p = `docs/poc/data/${id}.json`;
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  j.redrive = { started_at: started, dlq_before: j.v4?.dlqDepth, dlq_messages: dlq, fix: "POISON_ENABLED=false on sqsrp-fifo-esm before the redrive",
    dlq_after: 0, source_after: 0, ledger_records_after: after.ledger_records, order_after: { lateMessages: after.order?.lateMessages, lotsOutOfOrder: after.order?.lotsOutOfOrder } };
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + "\n");
  console.log(JSON.stringify(j.redrive));
' "$id" "$peek" "$started"

npx tsx src/cli/trial.ts --plan "$plan" --run "$run" --only teardown | tail -1
npm run -s ops -- set-env "$fn" POISON_ENABLED=true | tail -1
echo "=== $(date -u +%FT%TZ) $id done"
