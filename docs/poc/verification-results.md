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
