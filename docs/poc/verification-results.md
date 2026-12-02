# 検証結果

各試行の「事実」は `npm run report` が `docs/poc/data/*.json` から生成する。
`<!-- generated:start ... -->` と `<!-- generated:end ... -->` の間は再生成で上書きされる。それ以外（解釈・残る交絡）は手書きで、再生成しても残る。
因果は条件をそろえた比較でのみ主張する。各条件 3 回未満のものは「傾向」と書く。

## cal-v3-calibrate

<!-- generated:start plan:cal-v3-calibrate -->
条件ごとの集計（cal-v3-calibrate）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| delay100 | 1 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 29.42 [29.42, 29.42] | **傾向**（3 回未満） |
| delay500 | 1 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 9.12 [9.12, 9.12] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v3-calibrate -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v3-calibrate-delay100-r1

<!-- generated:start run:cal-v3-calibrate-delay100-r1 -->
- 目的: V3 の処理遅延（PROCESS_DELAY_MS）とレートを決める。グループ数 6 で並列度が見える値を探す
- 条件: 条件 `delay100` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 252 件、要求レート 50/秒、実測 49.41/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":29.42}`
  - 順序: `{"by":"start_ms","messages":252,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":252}}`
  - 並列度: `{"messages":252,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":8.56,"throughputPerSec":29.42,"endToEndMs":{"p50":3327,"p95":4105,"max":4264}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":252,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":29,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:cal-v3-calibrate-delay100-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## cal-v1-calibrate

<!-- generated:start plan:cal-v1-calibrate -->
条件ごとの集計（cal-v1-calibrate）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| p3 | 1 | 60 [60, 60] | 6 [6, 6] | 6 [6, 6] | 0 [0, 0] | **傾向**（3 回未満） |
| p8 | 1 | 60 [60, 60] | 3 [3, 3] | 3 [3, 3] | 0 [0, 0] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v1-calibrate -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v1-calibrate-p3-r1

<!-- generated:start run:cal-v1-calibrate-p3-r1 -->
- 目的: V1 の本番値（件数・spike 確率）を決める。可視性 30 秒・関数タイムアウト 60 秒で、spike（40 秒）が二重処理になる頻度を見る
- 条件: 条件 `p3` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":60,"rate":5,"visibility":30,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 never（初回）（目標 60 秒）
- 投入: 60 件、要求レート 5/秒、実測 5.81/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":60,"duplicate_records":6,"keys_more_than_once":6,"missing":0}`
  - V1: `{"sent":60,"ledgerRecords":66,"distinctKeys":60,"duplicateRecords":6,"missing":0,"keysProcessedMoreThanOnce":6,"receiveCountDistribution":{"1":60,"2":6},"durationMs":{"p50":20014,"p95":40012,"max":40046}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":129,"sqs_NumberOfMessagesSent":120,"sqsrp-v1-esm_Invocations":129,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:cal-v1-calibrate-p3-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v1-calibrate-p8-r1

<!-- generated:start run:cal-v1-calibrate-p8-r1 -->
- 目的: V1 の本番値（件数・spike 確率）を決める。可視性 30 秒・関数タイムアウト 60 秒で、spike（40 秒）が二重処理になる頻度を見る
- 条件: 条件 `p8` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":60,"rate":5,"visibility":30,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.08","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.08","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 88.6 秒（目標 60 秒）
- 投入: 60 件、要求レート 5/秒、実測 5.31/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":60,"duplicate_records":3,"keys_more_than_once":3,"missing":0}`
  - V1: `{"sent":60,"ledgerRecords":63,"distinctKeys":60,"duplicateRecords":3,"missing":0,"keysProcessedMoreThanOnce":3,"receiveCountDistribution":{"1":60,"2":3},"durationMs":{"p50":20014,"p95":20024,"max":40027}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":63,"sqs_NumberOfMessagesSent":60,"sqsrp-v1-esm_Invocations":63,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:cal-v1-calibrate-p8-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## cal-v2-calibrate

<!-- generated:start plan:cal-v2-calibrate -->
条件ごとの集計（cal-v2-calibrate）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| batch1 | 1 | 257 [257, 257] | 30 [30, 30] | 255 [255, 255] | 58 [58, 58] | 1 [1, 1] | 5 [5, 5] | 9.71 [9.71, 9.71] | **傾向**（3 回未満） |
| rate-high | 1 | 274 [274, 274] | 30 [30, 30] | 274 [274, 274] | 63 [63, 63] | 1 [1, 1] | 5 [5, 5] | 9.37 [9.37, 9.37] | **傾向**（3 回未満） |
| rate-low | 1 | 277 [277, 277] | 30 [30, 30] | 278 [278, 278] | 60 [60, 60] | 1 [1, 1] | 5 [5, 5] | 5.13 [5.13, 5.13] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v2-calibrate -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v2-calibrate-batch1-r1

<!-- generated:start run:cal-v2-calibrate-batch1-r1 -->
- 目的: V2 の投入レートとバッチサイズを決める。Lambda 並列での順序崩れの出方を見る
- 条件: 条件 `batch1` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":20,"interleave":false,"idle_before_sec":30,"max_concurrency":5,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 160.2 秒（目標 30 秒）
- 投入: 420 件、要求レート 20/秒、実測 9.57/秒、ロット 5、グループ 6、交互投入 false
- 観測値: `{"late_messages":257,"lots_out_of_order":30,"regression":255,"invalid":58,"peak_groups":1,"peak_concurrency":5,"throughput_per_sec":9.71}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":257,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":255,"invalid":58,"ok":107}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":1,"spanSec":43.27,"throughputPerSec":9.71,"endToEndMs":{"p50":2197,"p95":3684,"max":6194}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":420,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:cal-v2-calibrate-batch1-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v2-calibrate-rate-high-r1

<!-- generated:start run:cal-v2-calibrate-rate-high-r1 -->
- 目的: V2 の投入レートとバッチサイズを決める。Lambda 並列での順序崩れの出方を見る
- 条件: 条件 `rate-high` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":50,"interleave":false,"idle_before_sec":30,"max_concurrency":5,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 186.6 秒（目標 30 秒）
- 投入: 420 件、要求レート 50/秒、実測 9.32/秒、ロット 5、グループ 6、交互投入 false
- 観測値: `{"late_messages":274,"lots_out_of_order":30,"regression":274,"invalid":63,"peak_groups":1,"peak_concurrency":5,"throughput_per_sec":9.37}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":274,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":274,"invalid":63,"ok":83}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":1,"spanSec":44.84,"throughputPerSec":9.37,"endToEndMs":{"p50":2212,"p95":2608,"max":3197}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":840,"sqs_NumberOfMessagesSent":840,"sqsrp-v2-esm_Invocations":668,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:cal-v2-calibrate-rate-high-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v2-calibrate-rate-low-r1

<!-- generated:start run:cal-v2-calibrate-rate-low-r1 -->
- 目的: V2 の投入レートとバッチサイズを決める。Lambda 並列での順序崩れの出方を見る
- 条件: 条件 `rate-low` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":5,"interleave":false,"idle_before_sec":30,"max_concurrency":5,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 79616.3 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.1/秒、ロット 5、グループ 6、交互投入 false
- 観測値: `{"late_messages":277,"lots_out_of_order":30,"regression":278,"invalid":60,"peak_groups":1,"peak_concurrency":5,"throughput_per_sec":5.13}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":277,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":82,"regression":278,"invalid":60}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":1,"spanSec":81.86,"throughputPerSec":5.13,"endToEndMs":{"p50":2190,"p95":2585,"max":3383}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":840,"sqs_NumberOfMessagesSent":840,"sqsrp-v2-esm_Invocations":551,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:cal-v2-calibrate-rate-low-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v3-calibrate-delay500-r1

<!-- generated:start run:cal-v3-calibrate-delay500-r1 -->
- 目的: V3 の処理遅延（PROCESS_DELAY_MS）とレートを決める。グループ数 6 で並列度が見える値を探す
- 条件: 条件 `delay500` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"500","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"500","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 79762.7 秒（目標 30 秒）
- 投入: 252 件、要求レート 50/秒、実測 20.16/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":9.12}`
  - 順序: `{"by":"start_ms","messages":252,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":252}}`
  - 並列度: `{"messages":252,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":27.64,"throughputPerSec":9.12,"endToEndMs":{"p50":12818,"p95":18717,"max":19293}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":252,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":29,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:cal-v3-calibrate-delay500-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## cal-v4-calibrate

<!-- generated:start plan:cal-v4-calibrate -->
条件ごとの集計（cal-v4-calibrate）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| report-off | 1 | 5 [5, 5] | 150103 [150103, 150103] | 134 [134, 134] | 12 [12, 12] | **傾向**（3 回未満） |
| report-on | 1 | 5 [5, 5] | 149850 [149850, 149850] | 129 [129, 129] | 7 [7, 7] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v4-calibrate -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v4-calibrate-report-off-r1

<!-- generated:start run:cal-v4-calibrate-report-off-r1 -->
- 目的: V4 の毒メッセージの比率と待ち時間を決める。F1-R03 の後続が止まる時間、ほかの焙煎機の継続を見る
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 808.1 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 17.89/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150103,"others_processed_during_poison":134,"dlq_depth":12}`
  - 順序: `{"by":"start_ms","messages":265,"lateMessages":12,"lots":18,"lotsOutOfOrder":1,"machinesOutOfOrder":1,"transitions":{"ok":244,"duplicate":8,"regression":12,"invalid":1}}`
  - 並列度: `{"messages":265,"peakConcurrentProcessing":4,"peakConcurrentGroups":4,"spanSec":305.31,"throughputPerSec":0.87,"endToEndMs":{"p50":2433,"p95":209309,"max":295377}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796109834541,"lastPoisonMs":1796110105804,"blockedMs":{"F1-R03":150103},"othersProcessedDuringPoison":134,"dlqDepth":12}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":49,"sqsrp-fifo-esm_Errors":10}`
<!-- generated:end run:cal-v4-calibrate-report-off-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### cal-v4-calibrate-report-on-r1

<!-- generated:start run:cal-v4-calibrate-report-on-r1 -->
- 目的: V4 の毒メッセージの比率と待ち時間を決める。F1-R03 の後続が止まる時間、ほかの焙煎機の継続を見る
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 264.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 14.21/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149850,"others_processed_during_poison":129,"dlq_depth":7}`
  - 順序: `{"by":"start_ms","messages":245,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":244,"invalid":1}}`
  - 並列度: `{"messages":245,"peakConcurrentProcessing":3,"peakConcurrentGroups":3,"spanSec":307.62,"throughputPerSec":0.8,"endToEndMs":{"p50":2534,"p95":150167,"max":294644}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796108719123,"lastPoisonMs":1796108989746,"blockedMs":{"F1-R03":149850},"othersProcessedDuringPoison":129,"dlqDepth":7}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":59,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:cal-v4-calibrate-report-on-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v1-lambda

<!-- generated:start plan:v1-lambda -->
条件ごとの集計（v1-lambda）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| vis30-idem-off | 3 | 200 [200, 200] | 5.67 [4, 8] | 5.67 [4, 8] | 0 [0, 0] | 3 回以上 |
| vis30-idem-on | 3 | 200 [200, 200] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
| vis360-idem-off | 3 | 200 [200, 200] | 0.33 [0, 1] | 0.33 [0, 1] | 0 [0, 0] | 3 回以上 |
| vis360-idem-on | 3 | 200 [200, 200] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-lambda -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-off-r1

<!-- generated:start run:v1-lambda-vis30-idem-off-r1 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 28603.2 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":5,"keys_more_than_once":5,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":205,"distinctKeys":200,"duplicateRecords":5,"missing":0,"keysProcessedMoreThanOnce":5,"receiveCountDistribution":{"1":200,"2":5},"durationMs":{"p50":20012,"p95":20023,"max":40025}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":611,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":611,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-off-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-on-r1

<!-- generated:start run:v1-lambda-vis30-idem-on-r1 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 82.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20012,"p95":20024,"max":40029}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":610,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":610,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-on-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-off-r1

<!-- generated:start run:v1-lambda-vis360-idem-off-r1 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 62.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20014,"p95":20024,"max":40027}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":602,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":602,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-off-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-on-r1

<!-- generated:start run:v1-lambda-vis360-idem-on-r1 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 69.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20010,"p95":40004,"max":40038}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":610,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":610,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-on-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-off-r2

<!-- generated:start run:v1-lambda-vis30-idem-off-r2 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 62.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":8,"keys_more_than_once":8,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":208,"distinctKeys":200,"duplicateRecords":8,"missing":0,"keysProcessedMoreThanOnce":8,"receiveCountDistribution":{"1":200,"2":8},"durationMs":{"p50":20012,"p95":20025,"max":40031}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":538,"sqs_NumberOfMessagesSent":559,"sqsrp-v1-esm_Invocations":538,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-off-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-on-r2

<!-- generated:start run:v1-lambda-vis30-idem-on-r2 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 62.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20011,"p95":20024,"max":40014}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":609,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":609,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-on-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-off-r2

<!-- generated:start run:v1-lambda-vis360-idem-off-r2 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 74.7 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":1,"keys_more_than_once":1,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":201,"distinctKeys":200,"duplicateRecords":1,"missing":0,"keysProcessedMoreThanOnce":1,"receiveCountDistribution":{"1":200,"2":1},"durationMs":{"p50":20013,"p95":20025,"max":40027}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":431,"sqs_NumberOfMessagesSent":473,"sqsrp-v1-esm_Invocations":431,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-off-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-on-r2

<!-- generated:start run:v1-lambda-vis360-idem-on-r2 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 69.4 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20013,"p95":20029,"max":40037}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":624,"sqs_NumberOfMessagesSent":588,"sqsrp-v1-esm_Invocations":623,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-on-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-off-r3

<!-- generated:start run:v1-lambda-vis30-idem-off-r3 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 86.5 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":4,"keys_more_than_once":4,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":204,"distinctKeys":200,"duplicateRecords":4,"missing":0,"keysProcessedMoreThanOnce":4,"receiveCountDistribution":{"1":200,"2":4},"durationMs":{"p50":20010,"p95":20023,"max":40035}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":608,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":608,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-off-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis30-idem-on-r3

<!-- generated:start run:v1-lambda-vis30-idem-on-r3 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis30-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 73.9 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20011,"p95":20022,"max":40020}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":604,"sqs_NumberOfMessagesSent":600,"sqsrp-v1-esm_Invocations":604,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis30-idem-on-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-off-r3

<!-- generated:start run:v1-lambda-vis360-idem-off-r3 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 63.6 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20012,"p95":20023,"max":40025}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":457,"sqs_NumberOfMessagesSent":453,"sqsrp-v1-esm_Invocations":458,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-off-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-lambda-vis360-idem-on-r3

<!-- generated:start run:v1-lambda-vis360-idem-on-r3 -->
- 目的: 可視性タイムアウトが処理時間より短いと二重処理が起きるか、冪等化で二重記録を防げるかを確かめる
- 条件: 条件 `vis360-idem-on` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"on","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"on","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 63.6 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20012,"p95":20025,"max":40028}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":368,"sqs_NumberOfMessagesSent":321,"sqsrp-v1-esm_Invocations":368,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-vis360-idem-on-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v1-self

<!-- generated:start plan:v1-self -->
条件ごとの集計（v1-self）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| fixed30 | 4 | 100 [100, 100] | 0.75 [0, 1] | 0.75 [0, 1] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-fixed30-r1

<!-- generated:start run:v1-self-fixed30-r1 -->
- 目的: 自前ワーカーで可視性 30 秒を固定したとき、処理が 30 秒を超えたメッセージが二重処理になるかを見る（ハートビートとの比較）
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 110184.6 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":1,"keys_more_than_once":1,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":101,"distinctKeys":100,"duplicateRecords":1,"missing":0,"keysProcessedMoreThanOnce":1,"receiveCountDistribution":{"1":100,"2":1},"durationMs":{"p50":20016,"p95":20021,"max":40039}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":106,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-fixed30-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-fixed30-r2

<!-- generated:start run:v1-self-fixed30-r2 -->
- 目的: 自前ワーカーで可視性 30 秒を固定したとき、処理が 30 秒を超えたメッセージが二重処理になるかを見る（ハートビートとの比較）
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1674.0 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":1,"keys_more_than_once":1,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":101,"distinctKeys":100,"duplicateRecords":1,"missing":0,"keysProcessedMoreThanOnce":1,"receiveCountDistribution":{"1":100,"2":1},"durationMs":{"p50":20016,"p95":20020,"max":40037}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":101,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-fixed30-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-fixed30-r3

<!-- generated:start run:v1-self-fixed30-r3 -->
- 目的: 自前ワーカーで可視性 30 秒を固定したとき、処理が 30 秒を超えたメッセージが二重処理になるかを見る（ハートビートとの比較）
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1602.4 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":1,"keys_more_than_once":1,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":101,"distinctKeys":100,"duplicateRecords":1,"missing":0,"keysProcessedMoreThanOnce":1,"receiveCountDistribution":{"1":100,"2":1},"durationMs":{"p50":20017,"p95":20021,"max":40039}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":101,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-fixed30-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v1-self-hb

<!-- generated:start plan:v1-self-hb -->
条件ごとの集計（v1-self-hb）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| heartbeat10 | 3 | 100 [100, 100] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-hb -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-hb-heartbeat10-r1

<!-- generated:start run:v1-self-hb-heartbeat10-r1 -->
- 目的: 自前ワーカーで処理中に可視性を延長（ハートビート）すると、処理が 30 秒を超えても二重処理を防げるかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 never（初回）（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20007,"p95":20009,"max":40004}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-heartbeat10-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-hb-heartbeat10-r2

<!-- generated:start run:v1-self-hb-heartbeat10-r2 -->
- 目的: 自前ワーカーで処理中に可視性を延長（ハートビート）すると、処理が 30 秒を超えても二重処理を防げるかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1601.8 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20006,"p95":20009,"max":40009}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-heartbeat10-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-hb-heartbeat10-r3

<!-- generated:start run:v1-self-hb-heartbeat10-r3 -->
- 目的: 自前ワーカーで処理中に可視性を延長（ハートビート）すると、処理が 30 秒を超えても二重処理を防げるかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1602.1 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20007,"p95":20009,"max":40009}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-heartbeat10-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v1-pipe

<!-- generated:start plan:v1-pipe -->
条件ごとの集計（v1-pipe）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| vis30 | 3 | 200 [200, 200] | 5.67 [5, 6] | 5.67 [5, 6] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-pipe -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-pipe-vis30-r1

<!-- generated:start run:v1-pipe-vis30-r1 -->
- 目的: EventBridge Pipes（SQS ソース）で、可視性 30 秒・処理 40 秒の spike が二重処理になるかを見る
- 条件: 条件 `vis30` / 読み手 `pipe` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"visibility":30,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"Pipe、可視性 30 秒"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-pipe","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 never（初回）（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":5,"keys_more_than_once":5,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":205,"distinctKeys":200,"duplicateRecords":5,"missing":0,"keysProcessedMoreThanOnce":5,"receiveCountDistribution":{"1":200,"2":5},"durationMs":{"p50":20011,"p95":20024,"max":40038}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":306,"sqs_NumberOfMessagesSent":300,"sqsrp-v1-pipe_Invocations":245,"sqsrp-v1-pipe_Errors":0}`
<!-- generated:end run:v1-pipe-vis30-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-pipe-vis30-r2

<!-- generated:start run:v1-pipe-vis30-r2 -->
- 目的: EventBridge Pipes（SQS ソース）で、可視性 30 秒・処理 40 秒の spike が二重処理になるかを見る
- 条件: 条件 `vis30` / 読み手 `pipe` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"visibility":30,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"Pipe、可視性 30 秒"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-pipe","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 46070.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":6,"keys_more_than_once":6,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":206,"distinctKeys":200,"duplicateRecords":6,"missing":0,"keysProcessedMoreThanOnce":6,"receiveCountDistribution":{"1":200,"2":6},"durationMs":{"p50":20013,"p95":20025,"max":40035}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":412,"sqs_NumberOfMessagesSent":400,"sqsrp-v1-pipe_Invocations":412,"sqsrp-v1-pipe_Errors":0}`
<!-- generated:end run:v1-pipe-vis30-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-pipe-vis30-r3

<!-- generated:start run:v1-pipe-vis30-r3 -->
- 目的: EventBridge Pipes（SQS ソース）で、可視性 30 秒・処理 40 秒の spike が二重処理になるかを見る
- 条件: 条件 `vis30` / 読み手 `pipe` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"visibility":30,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"Pipe、可視性 30 秒"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-pipe","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 62.0 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":6,"keys_more_than_once":6,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":206,"distinctKeys":200,"duplicateRecords":6,"missing":0,"keysProcessedMoreThanOnce":6,"receiveCountDistribution":{"1":200,"2":6},"durationMs":{"p50":20012,"p95":20022,"max":40037}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":206,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-pipe_Invocations":206,"sqsrp-v1-pipe_Errors":0}`
<!-- generated:end run:v1-pipe-vis30-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v1-self-fixed30-r4

<!-- generated:start run:v1-self-fixed30-r4 -->
- 目的: 自前ワーカーで可視性 30 秒を固定したとき、処理が 30 秒を超えたメッセージが二重処理になるかを見る（ハートビートとの比較）
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":5,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 45978.9 秒（目標 60 秒）
- 投入: 100 件、要求レート 5/秒、実測 5.02/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20017,"p95":20020,"max":40037}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-fixed30-r4 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v2-self

<!-- generated:start plan:v2-self -->
条件ごとの集計（v2-self）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| self1 | 5 | 239.4 [213, 272] | 30 [30, 30] | 239.2 [213, 272] | 66.4 [57, 78] | 1.4 [1, 2] | 2 [1, 4] | 1.76 [1.7, 1.92] | 3 回以上 |
<!-- generated:end plan:v2-self -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-self-self1-r1

<!-- generated:start run:v2-self-self1-r1 -->
- 目的: 標準キュー自体がどれだけ順序を崩すかを、自前ワーカー 1 本（並列なし、1 件ずつ受信）で見る
- 条件: 条件 `self1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 48994.5 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":272,"lots_out_of_order":30,"regression":272,"invalid":66,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.7}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":272,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":82,"regression":272,"invalid":66}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":272,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":82,"regression":272,"invalid":66}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":246.44,"throughputPerSec":1.7,"endToEndMs":{"p50":132147,"p95":238701,"max":248679}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-self1-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-self-self1-r2

<!-- generated:start run:v2-self-self1-r2 -->
- 目的: 標準キュー自体がどれだけ順序を崩すかを、自前ワーカー 1 本（並列なし、1 件ずつ受信）で見る
- 条件: 条件 `self1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 873.8 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":213,"lots_out_of_order":30,"regression":213,"invalid":57,"peak_groups":2,"peak_concurrency":3,"throughput_per_sec":1.73}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":213,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":213,"invalid":57,"ok":150}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":212,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":213,"invalid":57,"ok":150}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":3,"peakConcurrentGroups":2,"spanSec":242.62,"throughputPerSec":1.73,"endToEndMs":{"p50":111178,"p95":215710,"max":226251}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-self1-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-self-self1-r3

<!-- generated:start run:v2-self-self1-r3 -->
- 目的: 標準キュー自体がどれだけ順序を崩すかを、自前ワーカー 1 本（並列なし、1 件ずつ受信）で見る
- 条件: 条件 `self1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 910.6 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":235,"lots_out_of_order":30,"regression":234,"invalid":60,"peak_groups":2,"peak_concurrency":4,"throughput_per_sec":1.92}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":235,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":234,"invalid":60,"ok":126}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":232,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":234,"invalid":60,"ok":126}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":4,"peakConcurrentGroups":2,"spanSec":219.22,"throughputPerSec":1.92,"endToEndMs":{"p50":86590,"p95":194169,"max":203978}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-self1-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-self-self1-r4

<!-- generated:start run:v2-self-self1-r4 -->
- 目的: 標準キュー自体がどれだけ順序を崩すかを、自前ワーカー 1 本（並列なし、1 件ずつ受信）で見る
- 条件: 条件 `self1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 1883.0 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":260,"lots_out_of_order":30,"regression":260,"invalid":71,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.7}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":260,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":260,"invalid":71,"ok":89}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":260,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":260,"invalid":71,"ok":89}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":246.4,"throughputPerSec":1.7,"endToEndMs":{"p50":130228,"p95":237148,"max":249502}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-self1-r4 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-self-self1-r5

<!-- generated:start run:v2-self-self1-r5 -->
- 目的: 標準キュー自体がどれだけ順序を崩すかを、自前ワーカー 1 本（並列なし、1 件ずつ受信）で見る
- 条件: 条件 `self1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 1053.5 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":217,"lots_out_of_order":30,"regression":217,"invalid":78,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.74}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":217,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":125,"regression":217,"invalid":78}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":217,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":125,"regression":217,"invalid":78}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":241.69,"throughputPerSec":1.74,"endToEndMs":{"p50":129432,"p95":232913,"max":243923}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-self1-r5 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v2-lambda

<!-- generated:start plan:v2-lambda -->
条件ごとの集計（v2-lambda）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| parallel5 | 3 | 142.33 [139, 148] | 28.67 [28, 30] | 141.67 [139, 147] | 81 [75, 86] | 4 [4, 4] | 5 [5, 5] | 25.82 [25.72, 25.9] | 3 回以上 |
<!-- generated:end plan:v2-lambda -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-lambda-parallel5-r1

<!-- generated:start run:v2-lambda-parallel5-r1 -->
- 目的: Lambda の並列処理（MaximumConcurrency 5）で、焙煎機ごとの順序がどれだけ崩れるかを見る（自前ワーカー 1 本との比較）
- 条件: 条件 `parallel5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 50802.9 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":139,"lots_out_of_order":28,"regression":139,"invalid":82,"peak_groups":4,"peak_concurrency":5,"throughput_per_sec":25.85}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":139,"lots":30,"lotsOutOfOrder":28,"machinesOutOfOrder":6,"transitions":{"ok":199,"regression":139,"invalid":82}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":4,"spanSec":16.25,"throughputPerSec":25.85,"endToEndMs":{"p50":236,"p95":1397,"max":2936}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":149,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-parallel5-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-lambda-parallel5-r2

<!-- generated:start run:v2-lambda-parallel5-r2 -->
- 目的: Lambda の並列処理（MaximumConcurrency 5）で、焙煎機ごとの順序がどれだけ崩れるかを見る（自前ワーカー 1 本との比較）
- 条件: 条件 `parallel5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 940.1 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":148,"lots_out_of_order":30,"regression":147,"invalid":75,"peak_groups":4,"peak_concurrency":5,"throughput_per_sec":25.72}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":148,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":147,"invalid":75,"ok":198}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":4,"spanSec":16.33,"throughputPerSec":25.72,"endToEndMs":{"p50":228,"p95":1270,"max":2258}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":154,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-parallel5-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v2-lambda-parallel5-r3

<!-- generated:start run:v2-lambda-parallel5-r3 -->
- 目的: Lambda の並列処理（MaximumConcurrency 5）で、焙煎機ごとの順序がどれだけ崩れるかを見る（自前ワーカー 1 本との比較）
- 条件: 条件 `parallel5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 3127.2 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":140,"lots_out_of_order":28,"regression":139,"invalid":86,"peak_groups":4,"peak_concurrency":5,"throughput_per_sec":25.9}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":140,"lots":30,"lotsOutOfOrder":28,"machinesOutOfOrder":6,"transitions":{"regression":139,"invalid":86,"ok":195}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":4,"spanSec":16.21,"throughputPerSec":25.9,"endToEndMs":{"p50":207,"p95":1175,"max":2048}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":164,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-parallel5-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v3-std

<!-- generated:start plan:v3-std -->
条件ごとの集計（v3-std）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| g1 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 1 [1, 1] | 1 [1, 1] | 7.76 [7.74, 7.79] | 3 回以上 |
| g12 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 12 [12, 12] | 12 [12, 12] | 44.65 [40.73, 51.96] | 3 回以上 |
| g6 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 40.3 [37.59, 41.97] | 3 回以上 |
<!-- generated:end plan:v3-std -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g1-r1

<!-- generated:start run:v3-std-g1-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 81408.8 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.87/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":7.74}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":65.15,"throughputPerSec":7.74,"endToEndMs":{"p50":29163,"p95":53143,"max":55603}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g1-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g12-r1

<!-- generated:start run:v3-std-g12-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 601.9 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.78/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":40.73}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":12.37,"throughputPerSec":40.73,"endToEndMs":{"p50":4002,"p95":5799,"max":6680}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":58,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g12-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g6-r1

<!-- generated:start run:v3-std-g6-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 668.5 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.4/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":37.59}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":13.41,"throughputPerSec":37.59,"endToEndMs":{"p50":3469,"p95":4288,"max":4671}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g6-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g1-r2

<!-- generated:start run:v3-std-g1-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 601.8 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.87/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":7.76}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":64.93,"throughputPerSec":7.76,"endToEndMs":{"p50":28736,"p95":52875,"max":55355}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g1-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g12-r2

<!-- generated:start run:v3-std-g12-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 616.9 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.77/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":41.25}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":12.22,"throughputPerSec":41.25,"endToEndMs":{"p50":3855,"p95":5679,"max":6258}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":57,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g12-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g6-r2

<!-- generated:start run:v3-std-g6-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 669.0 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.39/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":41.33}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":12.2,"throughputPerSec":41.33,"endToEndMs":{"p50":2085,"p95":2979,"max":3399}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g6-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g1-r3

<!-- generated:start run:v3-std-g1-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 603.8 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.85/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":7.79}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":64.74,"throughputPerSec":7.79,"endToEndMs":{"p50":28884,"p95":52745,"max":55185}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g1-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g12-r3

<!-- generated:start run:v3-std-g12-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 602.9 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.77/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":51.96}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":9.7,"throughputPerSec":51.96,"endToEndMs":{"p50":575,"p95":2795,"max":4207}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":113,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g12-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-std-g6-r3

<!-- generated:start run:v3-std-g6-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードなし）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 669.8 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.39/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":41.97}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":12.01,"throughputPerSec":41.97,"endToEndMs":{"p50":2135,"p95":2838,"max":3279}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-std-g6-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

## v3-ht

<!-- generated:start plan:v3-ht -->
条件ごとの集計（v3-ht）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| g1 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 1 [1, 1] | 1 [1, 1] | 7.88 [7.71, 8.14] | 3 回以上 |
| g12 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 12 [12, 12] | 12 [12, 12] | 47.26 [37.75, 52.06] | 3 回以上 |
| g6 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 38.8 [31.7, 42.4] | 3 回以上 |
<!-- generated:end plan:v3-ht -->

**まとめ・解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g1-r1

<!-- generated:start run:v3-ht-g1-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.86/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":7.71}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":65.36,"throughputPerSec":7.71,"endToEndMs":{"p50":28783,"p95":53162,"max":55812}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g1-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g12-r1

<!-- generated:start run:v3-ht-g12-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 603.4 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.78/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":52.06}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":9.68,"throughputPerSec":52.06,"endToEndMs":{"p50":570,"p95":2641,"max":3547}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":115,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g12-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g6-r1

<!-- generated:start run:v3-ht-g6-r1 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 608.8 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.4/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":42.4}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":11.89,"throughputPerSec":42.4,"endToEndMs":{"p50":2074,"p95":2587,"max":3097}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g6-r1 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g1-r2

<!-- generated:start run:v3-ht-g1-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 663.9 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.85/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":7.78}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":64.74,"throughputPerSec":7.78,"endToEndMs":{"p50":28787,"p95":52547,"max":55166}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g1-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g12-r2

<!-- generated:start run:v3-ht-g12-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 613.6 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.78/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":51.98}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":9.7,"throughputPerSec":51.98,"endToEndMs":{"p50":1076,"p95":2832,"max":3873}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":99,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g12-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g6-r2

<!-- generated:start run:v3-ht-g6-r2 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 609.4 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.4/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":31.7}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":15.9,"throughputPerSec":31.7,"endToEndMs":{"p50":4687,"p95":6097,"max":7117}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g6-r2 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g1-r3

<!-- generated:start run:v3-ht-g1-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g1` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":1,"lots":36}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 666.0 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 49.87/秒、ロット 36、グループ 1、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":8.14}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":61.88,"throughputPerSec":8.14,"endToEndMs":{"p50":27449,"p95":49931,"max":52252}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":51,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g1-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g12-r3

<!-- generated:start run:v3-ht-g12-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g12` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":12,"lots":3}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 601.5 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 50.77/秒、ロット 3、グループ 12、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":12,"peak_concurrency":12,"throughput_per_sec":37.75}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":12,"peakConcurrentGroups":12,"spanSec":13.35,"throughputPerSec":37.75,"endToEndMs":{"p50":4490,"p95":6434,"max":7408}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":58,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g12-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)

### v3-ht-g6-r3

<!-- generated:start run:v3-ht-g6-r3 -->
- 目的: FIFO キューで、メッセージグループ数を増やすと並列度とスループットが上がり、グループ内の順序は保たれるかを見る（高スループットモードあり）
- 条件: 条件 `g6` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast-ht.fifo`
  - 設定値: `{"rate":50,"interleave":true,"idle_before_sec":30,"batch":10,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"100","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"groups":6,"lots":6}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast-ht.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"100","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 612.9 秒（目標 30 秒）
- 投入: 504 件、要求レート 50/秒、実測 51.41/秒、ロット 6、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":6,"peak_concurrency":6,"throughput_per_sec":42.3}`
  - 順序: `{"by":"start_ms","messages":504,"lateMessages":0,"lots":36,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":504}}`
  - 並列度: `{"messages":504,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":11.91,"throughputPerSec":42.3,"endToEndMs":{"p50":2079,"p95":2777,"max":3204}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":504,"sqs_NumberOfMessagesSent":504,"sqsrp-fifo-esm_Invocations":54,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v3-ht-g6-r3 -->

**解釈**: TODO(interpretation)

**残る交絡**: TODO(confounds)
