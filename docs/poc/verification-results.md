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

**まとめ・解釈**: 処理遅延 100ms でも 500ms でもグループ内の順序崩れは 0、並列度のピークはグループ数と同じ 6 だった。100ms で並列度が見えたので、本番は 100ms にした。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない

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

**解釈**: 順序崩れのロット 0/18、遅れて届いた件数 0、同時処理のピーク 6、スループット 29.42 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: この読み手の初回（空き時間は never）。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

## cal-v1-calibrate

<!-- generated:start plan:cal-v1-calibrate -->
条件ごとの集計（cal-v1-calibrate）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| p3 | 1 | 60 [60, 60] | 6 [6, 6] | 6 [6, 6] | 0 [0, 0] | **傾向**（3 回未満） |
| p8 | 1 | 60 [60, 60] | 3 [3, 3] | 3 [3, 3] | 0 [0, 0] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v1-calibrate -->

**まとめ・解釈**: p=0.03 で 60 件中 6 件、p=0.08 で 3 件が二重になった。spike の頻度は乱数に左右され、確率と二重件数の大小は一致しなかった。本番は p=0.03、200 件にして、1 回あたり数件の二重が出る規模にした。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない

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

**解釈**: spike（処理 30 秒超）- 件、二重記録 6 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: この読み手の初回（空き時間は never）。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**解釈**: spike（処理 30 秒超）- 件、二重記録 3 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 89 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

## cal-v2-calibrate

<!-- generated:start plan:cal-v2-calibrate -->
条件ごとの集計（cal-v2-calibrate）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| batch1 | 1 | 257 [257, 257] | 30 [30, 30] | 255 [255, 255] | 58 [58, 58] | 1 [1, 1] | 5 [5, 5] | 9.71 [9.71, 9.71] | **傾向**（3 回未満） |
| rate-high | 1 | 274 [274, 274] | 30 [30, 30] | 274 [274, 274] | 63 [63, 63] | 1 [1, 1] | 5 [5, 5] | 9.37 [9.37, 9.37] | **傾向**（3 回未満） |
| rate-low | 1 | 277 [277, 277] | 30 [30, 30] | 278 [278, 278] | 60 [60, 60] | 1 [1, 1] | 5 [5, 5] | 5.13 [5.13, 5.13] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v2-calibrate -->

**まとめ・解釈**: Lambda 並列（MaximumConcurrency 5、交互投入なし）でロット 30/30 が順序崩れになった。ただしシーダのレートが頭打ち（要求 50/秒 → 実測 9.3/秒）だったので、レートの条件は効いていない。EC2 で cal-v2-calibrate2 として取り直した。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 257、同時処理のピーク 5、スループット 9.71 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 160 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 274、同時処理のピーク 5、スループット 9.37 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 187 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 277、同時処理のピーク 5、スループット 5.13 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 79616 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**解釈**: 順序崩れのロット 0/18、遅れて届いた件数 0、同時処理のピーク 6、スループット 9.12 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 79763 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

## cal-v4-calibrate

<!-- generated:start plan:cal-v4-calibrate -->
条件ごとの集計（cal-v4-calibrate）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| report-off | 1 | 5 [5, 5] | 150103 [150103, 150103] | 134 [134, 134] | 12 [12, 12] | **傾向**（3 回未満） |
| report-on | 1 | 5 [5, 5] | 149850 [149850, 149850] | 129 [129, 129] | 7 [7, 7] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v4-calibrate -->

**まとめ・解釈**: F1-R03 の後続が約 150 秒止まり（可視性 30 秒 × 受信 5 回）、ほかの焙煎機は処理を続けた。DLQ には毒 2 件より多いメッセージが入った（報告あり 7 件、なし 12 件）。本番は毒の比率 0.1、可視性 30 秒のままにした。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない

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

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 134、DLQ 12、台帳 265 件。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 808 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 7、台帳 245 件。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 265 秒。予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない。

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

**まとめ・解釈**: 可視性 30 秒・冪等なしでは、処理が 40 秒になった spike が 3 回とも全件二重記録になった（spike 5 / 8 / 4 件 → 二重 5 / 8 / 4 件）。冪等あり（台帳への条件付き書き込み）では、可視性 30 秒でも 360 秒でも二重記録は 0 だった（spike は 6 / 2 / 4 件と 11 / 9 / 7 件）。可視性 360 秒・冪等なしでは 3 回中 2 回が 0、1 回だけ 1 件の二重が出た。この 1 件（LOT#2026-12-01-006）は、2 回目の受信が 1 回目の処理開始から 29.7 秒後で、可視性が 30 秒のまま受信されていた。直前の試行が可視性 30 秒で、SetQueueAttributes の変更が反映される前（最大 60 秒ほどかかる）に送った最初のほうのメッセージだった。手順による交絡で、可視性 360 秒の性質ではない（追加検証 v1-lambda-b で、可視性の変更後に 90 秒待ってから流して確かめる）。各条件 3 回の比較で言えるのは次の 2 点。可視性が処理時間より短いと、遅い処理はそのまま二重処理になる。冪等化すれば二重記録は防げる。Errors は 12 試行すべて 0。

**残る交絡**: spike は確率 0.03 の乱数で、件数が試行ごとに 2〜11 件とばらつく。冪等ありでは 2 回目の処理が台帳に書かれないので、二重処理自体が起きたかは台帳では見えない（防げたと言えるのは二重「記録」まで）。最初の試行（vis30-idem-off-r1）は約 8 時間ぶりの実行で、コールドスタートが入っている。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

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

**解釈**: spike（処理 30 秒超）5 件、二重記録 5 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 28603 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）6 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 82 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）5 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 62 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）11 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 69 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）8 件、二重記録 8 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 62 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）2 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 62 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）9 件、二重記録 1 件、欠落 0 件。二重の 1 件は、可視性の変更（30 → 360 秒）が反映される前に受信されたメッセージで、2 回目の受信は 1 回目の開始から 29.7 秒後だった。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 75 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）9 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 69 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）4 件、二重記録 4 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 87 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）4 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 74 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）3 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 64 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）7 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 64 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v1-self

<!-- generated:start plan:v1-self -->
条件ごとの集計（v1-self）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| fixed30 | 4 | 100 [100, 100] | 0.75 [0, 1] | 0.75 [0, 1] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self -->

**まとめ・解釈**: 可視性 30 秒固定（ハートビートなし）の自前ワーカー 10 本では、有効な 3 回（r2・r3・r4）で spike 3 / 5 / 2 件に対して二重は 1 / 1 / 0 件だった。spike の一部しか二重にならず、全件が二重になった Lambda・Pipe とは違う。仮説として、ワーカー 10 本 × 処理 20 秒 ＝ 約 0.5 件/秒で投入 5 件/秒に追いつかず、キューに滞留している。可視性が切れたメッセージが再受信される前に元のワーカーが 40 秒で処理を終えると、古い受信ハンドルでも削除が成功し、二重にならない。この仮説は追加検証で確かめた。ワーカーを投入前に起動して滞留をなくすと（v1-self-c）、spike は 3 回とも全件二重になった。なお、この計画のワーカーは投入が終わってから起動しており（ハーネスの既定の動き）、開始時に全件がたまっていた。r1 は除外。

**残る交絡**: ワーカーは投入が終わってから起動しており、開始時に全件がたまっていた。滞留がない条件の結果は v1-self-c。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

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

**解釈**: **この試行は除外（dirty）**。直前の V1 Pipe 計画が ConflictException で止まり、停止中だった Pipe がこの試行のメッセージの一部を処理した（台帳の読み手に pipe が混ざる）。r4 で置き換えた。参考値: spike（処理 30 秒超）3 件、二重記録 1 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 110185 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。台帳に計画以外の読み手が混ざっており、観測値は比較に使わない。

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

**解釈**: spike（処理 30 秒超）3 件、二重記録 1 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1674 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）5 件、二重記録 1 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v1-self-hb

<!-- generated:start plan:v1-self-hb -->
条件ごとの集計（v1-self-hb）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| heartbeat10 | 3 | 100 [100, 100] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-hb -->

**まとめ・解釈**: 可視性 30 秒を 10 秒ごとに延長するハートビートでは、3 回とも二重は 0 だった。ただし spike は各回 1 件、計 3 件しか出ていない。v1-self（固定 30 秒）の二重も 10 件中 2 件と少ないので、ハートビートの効果は差として言い切れない（傾向）。spike を増やした追加検証では、滞留ありの条件（v1-self-b と v1-self-hb-b）でも滞留なしの条件（v1-self-c と v1-self-hb-c）でも、ハートビートありの二重は 0、固定 30 秒は二重ありで、効果を条件をそろえた比較で確かめた。

**残る交絡**: spike の件数が少なく、v1-self と spike 数がそろっていない。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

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

**解釈**: spike（処理 30 秒超）1 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）1 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）1 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v1-pipe

<!-- generated:start plan:v1-pipe -->
条件ごとの集計（v1-pipe）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| vis30 | 3 | 200 [200, 200] | 5.67 [5, 6] | 5.67 [5, 6] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-pipe -->

**まとめ・解釈**: `ops pipe create-v1` で、可視性 30 秒のキューを関数タイムアウト 60 秒の Lambda につなぐ Pipe はエラーなく作成できた（出力: `CREATED: sqsrp-v1-pipe state=CREATING`）。Lambda の ESM は作成・有効化のときに「関数タイムアウト ≦ 可視性」を検証するが、Pipes の作成ではこの検証が働かなかった。3 回とも spike が全件二重記録になった（spike 5 / 6 / 6 件 → 二重 5 / 6 / 6 件）。Lambda ESM の可視性 30 秒・冪等なしと同じ挙動で、Pipe を使っても可視性の設計は必要。Errors は 0。

**残る交絡**: 1 回目と 2 回目の間で計画が ConflictException（Pipe の更新が並行した）で止まり、再開している。r2 以降は前回の Pipe 実行から約 13 時間空いた。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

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

**解釈**: spike（処理 30 秒超）5 件、二重記録 5 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）6 件、二重記録 6 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 46070 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）6 件、二重記録 6 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 62 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: spike（処理 30 秒超）2 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 45979 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v2-self

<!-- generated:start plan:v2-self -->
条件ごとの集計（v2-self）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| self1 | 5 | 239.4 [213, 272] | 30 [30, 30] | 239.2 [213, 272] | 66.4 [57, 78] | 1.4 [1, 2] | 2 [1, 4] | 1.76 [1.7, 1.92] | 3 回以上 |
<!-- generated:end plan:v2-self -->

**まとめ・解釈**: 有効な 3 回（r1・r4・r5）すべてで、標準キューから 1 本・1 件ずつ受信しても焙煎機ごとの順序はロット 30/30 が崩れた（遅れて届いた件数 272 / 260 / 217）。並列処理がなくても、キューに 420 件たまった状態から受信すると、標準キューは順序を崩した。ワーカーは投入が終わってから起動しており（ハーネスの既定の動き）、開始時に全件がたまっていた。滞留なしで処理した追加検証（v2-self-c、投入 1 件/秒、ワーカーを投入前に起動）では、4 回とも崩れは 0 だった。同じ 1 件/秒で投入後に起動した v2-self-b は 3 回とも 30/30 が崩れたので、効いているのはレートではなく滞留。r2・r3 は除外。

**残る交絡**: 自前ワーカーの処理は約 1.7 件/秒で、投入 25 件/秒に追いつかずキューに数百件たまる。崩れの大きさには、この滞留の深さが効いている可能性がある。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 272、同時処理のピーク 1、スループット 1.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 48994 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: **この試行は除外（dirty）**。直前の Lambda 試行の teardown で ESM は Disabled を返したが、その後も約 12 秒、Lambda が 34 件を処理した。r4 で置き換えた。参考値: 順序崩れのロット 30/30、遅れて届いた件数 213、同時処理のピーク 3、スループット 1.73 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 874 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。台帳に計画以外の読み手が混ざっており、観測値は比較に使わない。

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

**解釈**: **この試行は除外（dirty）**。r2 と同じく、Disabled 後の ESM が 82 件を処理した。r5 で置き換えた。参考値: 順序崩れのロット 30/30、遅れて届いた件数 235、同時処理のピーク 4、スループット 1.92 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 911 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。台帳に計画以外の読み手が混ざっており、観測値は比較に使わない。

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 260、同時処理のピーク 1、スループット 1.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1883 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 217、同時処理のピーク 1、スループット 1.74 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1054 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v2-lambda

<!-- generated:start plan:v2-lambda -->
条件ごとの集計（v2-lambda）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| parallel5 | 3 | 142.33 [139, 148] | 28.67 [28, 30] | 141.67 [139, 147] | 81 [75, 86] | 4 [4, 4] | 5 [5, 5] | 25.82 [25.72, 25.9] | 3 回以上 |
<!-- generated:end plan:v2-lambda -->

**まとめ・解釈**: Lambda 並列（MaximumConcurrency 5、バッチ 10）では、3 回ともロット 28 / 30 / 28 が順序崩れ、遅れて届いた件数は 139 / 148 / 140 だった。同時処理のピークは 5 本、スループットは約 25.8 件/秒で投入に追いついている。崩れることは自前ワーカー 1 本と同じだが、件数は自前ワーカー（217〜272）より少ない。この差は並列化の効果ではなく、滞留の深さの違い（自前ワーカーは数百件、Lambda はほぼ 0）と分けられない。投入を 5 件/秒に下げた追加検証（v2-lambda-b）では、3 回とも崩れは 0 だった。25 件/秒でバッチ 1 や MaximumConcurrency 2 にしても崩れは減らなかった（v2-lambda-h）。

**残る交絡**: 自前ワーカーとは滞留の深さとスループットが違い、崩れの件数の大小は比べられない。予備実験（cal-v2-calibrate2、1 回）ではレート 5 で崩れ 0 だったので、Lambda の崩れはレートや同時処理数でも変わる。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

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

**解釈**: 順序崩れのロット 28/30、遅れて届いた件数 139、同時処理のピーク 5、スループット 25.85 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 50803 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 148、同時処理のピーク 5、スループット 25.72 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 940 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 28/30、遅れて届いた件数 140、同時処理のピーク 5、スループット 25.9 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 3127 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v3-std

<!-- generated:start plan:v3-std -->
条件ごとの集計（v3-std）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| g1 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 1 [1, 1] | 1 [1, 1] | 7.76 [7.74, 7.79] | 3 回以上 |
| g12 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 12 [12, 12] | 12 [12, 12] | 44.65 [40.73, 51.96] | 3 回以上 |
| g6 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 40.3 [37.59, 41.97] | 3 回以上 |
<!-- generated:end plan:v3-std -->

**まとめ・解釈**: FIFO キュー（高スループットなし）で、グループ数 1 / 6 / 12 の 9 試行すべて、グループ内の順序崩れは 0 だった。同時処理のピークは 3 回ともグループ数と一致した（1 / 6 / 12）。スループットはグループ 1 で約 7.8 件/秒、6 で 37.6〜42.0、12 で 40.7〜52.0 件/秒。グループ 1 から 6 への増加ははっきりしている。12 は投入レート 50 件/秒（504 件を約 10 秒で投入）に頭打ちしている。

**残る交絡**: 合計 504 件にそろえるため、グループ数ごとに 1 台あたりのロット数（36 / 6 / 3）が違う。グループ 12 のスループットは投入レートで頭打ちしており、グループ数の効果をそれ以上は測れていない。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 7.74 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 81409 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 40.73 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 37.59 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 669 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 7.76 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 41.25 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 617 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 41.33 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 669 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 7.79 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 604 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 51.96 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 603 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 41.97 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 670 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v3-ht

<!-- generated:start plan:v3-ht -->
条件ごとの集計（v3-ht）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| g1 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 1 [1, 1] | 1 [1, 1] | 7.88 [7.71, 8.14] | 3 回以上 |
| g12 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 12 [12, 12] | 12 [12, 12] | 47.26 [37.75, 52.06] | 3 回以上 |
| g6 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 6 [6, 6] | 6 [6, 6] | 38.8 [31.7, 42.4] | 3 回以上 |
<!-- generated:end plan:v3-ht -->

**まとめ・解釈**: 高スループットモードありでも、グループ内の順序崩れは 0、並列度のピークはグループ数と一致した。スループットはグループ 1 で 7.7〜8.1、6 で 31.7〜42.4、12 で 37.8〜52.1 件/秒で、v3-std と同じ範囲だった。この規模（最大 50 件/秒）では高スループットモードの有無で差は出なかった。高スループットモードは FIFO の上限（API あたり 300 件/秒）を上げる設定で、上限に届かない負荷では差が出ないのは想定どおり。

**残る交絡**: 負荷は高スループットなしの上限よりはるかに低く、高スループットモードが効く領域は試していない。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 7.71 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 52.06 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 603 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 42.4 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 609 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 7.78 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 664 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 51.98 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 614 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 31.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 609 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 1、スループット 8.14 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 666 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 12、スループット 37.75 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 602 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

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

**解釈**: 順序崩れのロット 0/36、遅れて届いた件数 0、同時処理のピーク 6、スループット 42.3 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 613 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v4-fifo

<!-- generated:start plan:v4-fifo -->
条件ごとの集計（v4-fifo）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| report-off | 3 | 5 [5, 5] | 150031.33 [149969, 150074] | 129 [129, 129] | 13 [13, 13] | 3 回以上 |
| report-on | 3 | 5 [5, 5] | 150006.33 [149965, 150052] | 129.33 [129, 130] | 9 [9, 9] | 3 回以上 |
<!-- generated:end plan:v4-fifo -->

**まとめ・解釈**: 報告あり・なしとも 3 回すべて、毒メッセージ 2 件は 5 回受信されて DLQ に移り、F1-R03 の後続は約 150 秒（可視性 30 秒 × 5 回）止まった。その間もほかの焙煎機は処理を続けた（129〜130 件）。DLQ に入った件数は報告ありで 9 件、なしで 13 件で、毒 2 件より多い。v4-redrive で DLQ の中身を見ると、毒の後ろにあった同じ焙煎機のメッセージ 7 件も入っていた。FIFO では失敗した位置から後ろのバッチ内メッセージも一緒に戻るため、無実のメッセージも受信回数が上限に達して DLQ に移る。報告なしでは台帳の記録が 259 件（報告ありは 243 件）で、バッチ内の成功済みメッセージが再処理されて二重記録になった。Errors は報告なしで 10（バッチ全体の失敗）、ありで 0。

**残る交絡**: DLQ の中身は v4-redrive で確かめた（報告ありは 3 回とも毒 2 件＋後ろの 7 件。報告なしは 1 回で、13 件中 10 件を見られ、毒の前にあったメッセージも入っていた）。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

### v4-fifo-report-off-r1

<!-- generated:start run:v4-fifo-report-off-r1 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 803.7 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150051,"others_processed_during_poison":129,"dlq_depth":13}`
  - 順序: `{"by":"start_ms","messages":259,"lateMessages":8,"lots":18,"lotsOutOfOrder":1,"machinesOutOfOrder":1,"transitions":{"ok":242,"duplicate":8,"regression":8,"invalid":1}}`
  - 並列度: `{"messages":259,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.49,"throughputPerSec":0.85,"endToEndMs":{"p50":250,"p95":206832,"max":294839}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796198567932,"lastPoisonMs":1796198839302,"blockedMs":{"F1-R03":150051},"othersProcessedDuringPoison":129,"dlqDepth":13}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":80,"sqsrp-fifo-esm_Errors":10}`
<!-- generated:end run:v4-fifo-report-off-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 13、台帳 259 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 804 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-fifo-report-on-r1

<!-- generated:start run:v4-fifo-report-on-r1 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 603.7 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149965,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.23,"throughputPerSec":0.8,"endToEndMs":{"p50":249,"p95":147831,"max":294567}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796197458594,"lastPoisonMs":1796197729256,"blockedMs":{"F1-R03":149965},"othersProcessedDuringPoison":129,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":79,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v4-fifo-report-on-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 604 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-fifo-report-off-r2

<!-- generated:start run:v4-fifo-report-off-r2 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 834.0 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150074,"others_processed_during_poison":129,"dlq_depth":13}`
  - 順序: `{"by":"start_ms","messages":259,"lateMessages":8,"lots":18,"lotsOutOfOrder":1,"machinesOutOfOrder":1,"transitions":{"ok":242,"duplicate":8,"regression":8,"invalid":1}}`
  - 並列度: `{"messages":259,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.48,"throughputPerSec":0.85,"endToEndMs":{"p50":251,"p95":206875,"max":294877}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796200833046,"lastPoisonMs":1796201104439,"blockedMs":{"F1-R03":150074},"othersProcessedDuringPoison":129,"dlqDepth":13}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":77,"sqsrp-fifo-esm_Errors":10}`
<!-- generated:end run:v4-fifo-report-off-r2 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 13、台帳 259 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 834 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-fifo-report-on-r2

<!-- generated:start run:v4-fifo-report-on-r2 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 819.3 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150002,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.44,"throughputPerSec":0.8,"endToEndMs":{"p50":251,"p95":147973,"max":294749}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796199693180,"lastPoisonMs":1796199964028,"blockedMs":{"F1-R03":150002},"othersProcessedDuringPoison":129,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":78,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v4-fifo-report-on-r2 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 819 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-fifo-report-off-r3

<!-- generated:start run:v4-fifo-report-off-r3 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 817.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149969,"others_processed_during_poison":129,"dlq_depth":13}`
  - 順序: `{"by":"start_ms","messages":259,"lateMessages":8,"lots":18,"lotsOutOfOrder":1,"machinesOutOfOrder":1,"transitions":{"ok":242,"duplicate":8,"regression":8,"invalid":1}}`
  - 並列度: `{"messages":259,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.45,"throughputPerSec":0.85,"endToEndMs":{"p50":254,"p95":206781,"max":294860}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796203083417,"lastPoisonMs":1796203354593,"blockedMs":{"F1-R03":149969},"othersProcessedDuringPoison":129,"dlqDepth":13}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":78,"sqsrp-fifo-esm_Errors":10}`
<!-- generated:end run:v4-fifo-report-off-r3 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 13、台帳 259 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 818 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-fifo-report-on-r3

<!-- generated:start run:v4-fifo-report-on-r3 -->
- 目的: FIFO キューで毒メッセージが DLQ に移るまでの受信回数、同じ焙煎機の後続が止まる時間、ほかの焙煎機の継続を、部分失敗の報告あり・なしで比べる
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 820.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150052,"others_processed_during_poison":130,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.35,"throughputPerSec":0.8,"endToEndMs":{"p50":244,"p95":147928,"max":294683}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796201959803,"lastPoisonMs":1796202230593,"blockedMs":{"F1-R03":150052},"othersProcessedDuringPoison":130,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-fifo-esm_Invocations":79,"sqsrp-fifo-esm_Errors":0}`
<!-- generated:end run:v4-fifo-report-on-r3 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 130、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 821 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v4-std

<!-- generated:start plan:v4-std -->
条件ごとの集計（v4-std）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| report-off | 3 | 5 [5, 5] | 185.33 [-139, 751] | 128.67 [126, 132] | 2 [2, 2] | 3 回以上 |
| report-on | 3 | 5 [5, 5] | -130 [-247, 25] | 126.33 [124, 129] | 2 [2, 2] | 3 回以上 |
<!-- generated:end plan:v4-std -->

**まとめ・解釈**: 標準キューでは、報告あり・なしとも毒メッセージ 2 件が 5 回受信されて DLQ に移った。DLQ は 3 回とも 2 件で、毒以外は入らなかった。F1-R03 の後続は止まらなかった（停止時間はほぼ 0）。FIFO と違い、毒が同じ焙煎機の後続を巻き込まない。報告なしでは台帳の記録が 251〜254 件（報告ありは 250 件）で、バッチの再処理による二重が 1〜4 件出た。

**残る交絡**: 標準キューは順序を保証しないので、「後続が止まらない」ことは順序を犠牲にした結果でもある（V2 参照）。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

### v4-std-report-off-r1

<!-- generated:start run:v4-std-report-off-r1 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 981.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":751,"others_processed_during_poison":126,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":251,"lateMessages":107,"lots":18,"lotsOutOfOrder":18,"machinesOutOfOrder":6,"transitions":{"ok":103,"regression":106,"invalid":42}}`
  - 並列度: `{"messages":251,"peakConcurrentProcessing":7,"peakConcurrentGroups":4,"spanSec":34.45,"throughputPerSec":7.28,"endToEndMs":{"p50":232,"p95":1811,"max":30319}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796199192209,"lastPoisonMs":1796199316514,"blockedMs":{"F1-R03":751},"othersProcessedDuringPoison":126,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":262,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":148,"sqsrp-v4-std-esm_Errors":10}`
<!-- generated:end run:v4-std-report-off-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 1 秒、停止中にほかの焙煎機が処理した件数 126、DLQ 2、台帳 251 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 982 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-std-report-on-r1

<!-- generated:start run:v4-std-report-on-r1 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":-168,"others_processed_during_poison":126,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":250,"lateMessages":99,"lots":18,"lotsOutOfOrder":17,"machinesOutOfOrder":6,"transitions":{"ok":126,"regression":96,"invalid":28}}`
  - 並列度: `{"messages":250,"peakConcurrentProcessing":8,"peakConcurrentGroups":6,"spanSec":11.78,"throughputPerSec":21.23,"endToEndMs":{"p50":245,"p95":1632,"max":2430}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796198081200,"lastPoisonMs":1796198205545,"blockedMs":{"F1-R03":-168},"othersProcessedDuringPoison":126,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":260,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":141,"sqsrp-v4-std-esm_Errors":0}`
<!-- generated:end run:v4-std-report-on-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 0 秒、停止中にほかの焙煎機が処理した件数 126、DLQ 2、台帳 250 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-std-report-off-r2

<!-- generated:start run:v4-std-report-off-r2 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 1008.9 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":-139,"others_processed_during_poison":128,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":254,"lateMessages":116,"lots":18,"lotsOutOfOrder":18,"machinesOutOfOrder":6,"transitions":{"regression":112,"invalid":37,"ok":105}}`
  - 並列度: `{"messages":254,"peakConcurrentProcessing":7,"peakConcurrentGroups":4,"spanSec":68.83,"throughputPerSec":3.69,"endToEndMs":{"p50":251,"p95":1667,"max":60180}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796201455751,"lastPoisonMs":1796201580126,"blockedMs":{"F1-R03":-139},"othersProcessedDuringPoison":128,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":265,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":135,"sqsrp-v4-std-esm_Errors":10}`
<!-- generated:end run:v4-std-report-off-r2 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 0 秒、停止中にほかの焙煎機が処理した件数 128、DLQ 2、台帳 254 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1009 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-std-report-on-r2

<!-- generated:start run:v4-std-report-on-r2 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 996.3 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":-247,"others_processed_during_poison":124,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":250,"lateMessages":94,"lots":18,"lotsOutOfOrder":18,"machinesOutOfOrder":6,"transitions":{"regression":94,"invalid":43,"ok":113}}`
  - 並列度: `{"messages":250,"peakConcurrentProcessing":7,"peakConcurrentGroups":4,"spanSec":11.93,"throughputPerSec":20.96,"endToEndMs":{"p50":237,"p95":1517,"max":1874}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796200317805,"lastPoisonMs":1796200442020,"blockedMs":{"F1-R03":-247},"othersProcessedDuringPoison":124,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":260,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":147,"sqsrp-v4-std-esm_Errors":0}`
<!-- generated:end run:v4-std-report-on-r2 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 0 秒、停止中にほかの焙煎機が処理した件数 124、DLQ 2、台帳 250 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 996 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-std-report-off-r3

<!-- generated:start run:v4-std-report-off-r3 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-off` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":false}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 994.4 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":-56,"others_processed_during_poison":132,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":252,"lateMessages":117,"lots":18,"lotsOutOfOrder":18,"machinesOutOfOrder":6,"transitions":{"regression":114,"invalid":45,"ok":93}}`
  - 並列度: `{"messages":252,"peakConcurrentProcessing":8,"peakConcurrentGroups":5,"spanSec":34.49,"throughputPerSec":7.31,"endToEndMs":{"p50":267,"p95":1793,"max":30488}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796203706124,"lastPoisonMs":1796203830456,"blockedMs":{"F1-R03":-56},"othersProcessedDuringPoison":132,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":262,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":137,"sqsrp-v4-std-esm_Errors":10}`
<!-- generated:end run:v4-std-report-off-r3 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 0 秒、停止中にほかの焙煎機が処理した件数 132、DLQ 2、台帳 252 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 994 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-std-report-on-r3

<!-- generated:start run:v4-std-report-on-r3 -->
- 目的: 標準キューで毒メッセージが DLQ に移るまでの受信回数と、ほかのメッセージへの影響を、部分失敗の報告あり・なしで比べる（FIFO との比較）
- 条件: 条件 `report-on` / 読み手 `lambda-esm` / キュー `sqsrp-v4-roast-std`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"report":true}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-roast-std","queue_visibility_sec":30,"function":"sqsrp-v4-std-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 997.6 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":25,"others_processed_during_poison":129,"dlq_depth":2}`
  - 順序: `{"by":"start_ms","messages":250,"lateMessages":103,"lots":18,"lotsOutOfOrder":18,"machinesOutOfOrder":6,"transitions":{"ok":107,"regression":102,"invalid":41}}`
  - 並列度: `{"messages":250,"peakConcurrentProcessing":6,"peakConcurrentGroups":4,"spanSec":11.96,"throughputPerSec":20.9,"endToEndMs":{"p50":222,"p95":1248,"max":1672}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796202582435,"lastPoisonMs":1796202706879,"blockedMs":{"F1-R03":25},"othersProcessedDuringPoison":129,"dlqDepth":2}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":260,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-std-esm_Invocations":159,"sqsrp-v4-std-esm_Errors":0}`
<!-- generated:end run:v4-std-report-on-r3 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 0 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 2、台帳 250 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 998 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v4-redrive

<!-- generated:start plan:v4-redrive -->
条件ごとの集計（v4-redrive）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| redrive | 3 | 5 [5, 5] | 150025 [149987, 150091] | 129 [129, 129] | 9 [9, 9] | 3 回以上 |
| redrive-off | 1 | 5 [5, 5] | 150089 [150089, 150089] | 132 [132, 132] | 13 [13, 13] | **傾向**（3 回未満） |
<!-- generated:end plan:v4-redrive -->

**まとめ・解釈**: 報告あり（redrive）の 3 回とも、DLQ の 9 件は毒 2 件と、その後ろの同じ焙煎機の正常なメッセージ 7 件（seq 18、33〜38）だった。毒の原因を直した（POISON_ENABLED=false）あとに `ops redrive` で戻すと、3 回ともすべて処理され、台帳は 252 件（送信数と同じ）になった。ただし戻したメッセージは後のロットより後に処理されるので、3 回とも F1-R03 の 2 ロットで順序が崩れた（遅れて届いた件数 9）。FIFO でもリドライブ後の順序は保たれない。報告なし（redrive-off、1 回）では DLQ が 13 件で、見られた 10 件には毒の前にあったメッセージ（seq 16 CHARGE、29 PREHEAT、30 CHARGE、31 TEMP）も入っていた。報告なしではバッチ全体が失敗扱いになるので、同じバッチにいた毒の前のメッセージも受信回数が上限に達して DLQ に移ったと考えられる。リドライブ後の台帳は 272 件で、二重記録が 20 件あった。

**残る交絡**: redrive-off は 1 回だけなので傾向。DLQ が FIFO のため、のぞき見は最初の受信で同じグループがロックされ、redrive-off では 13 件中 10 件しか見られなかった。ops の出力は毎回 status=COMPLETED moved=0/9 で、完了時点で件数のカウンタが更新されていなかった（DLQ の深さ 0 と台帳の件数で成功を確認した）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた

### v4-redrive-redrive-r1

<!-- generated:start run:v4-redrive-redrive-r1 -->
- 目的: FIFO キューの DLQ に移ったメッセージを、毒の原因を直した（POISON_ENABLED=false）あとにリドライブで元のキューへ戻し、処理しきれるかを見る
- 条件: 条件 `redrive` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"report":true,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"報告あり。drain 後に POISON_ENABLED=false にしてリドライブ"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 4736.6 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149997,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.28,"throughputPerSec":0.8,"endToEndMs":{"p50":253,"p95":147836,"max":294617}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796208126018,"lastPoisonMs":1796208396741,"blockedMs":{"F1-R03":149997},"othersProcessedDuringPoison":129,"dlqDepth":9}`
<!-- generated:end run:v4-redrive-redrive-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 4737 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v4-pipe-nodlq

<!-- generated:start plan:v4-pipe-nodlq -->
条件ごとの集計（v4-pipe-nodlq）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|
| nodlq | 3 | 16 [16, 16] | 129 [129, 129] | 3 回以上 |
<!-- generated:end plan:v4-pipe-nodlq -->

**まとめ・解釈**: ソースキューに DLQ（リドライブポリシー）がないと、毒メッセージ 1 件目（F1-R03#000017）は Pipe を止めるまでずっとキューに残り、受信され続けた。Lambda のログで受信の時刻を見ると、3 回とも間隔は 29.9〜30.1 秒で、可視性 30 秒のとおりだった（Pipe 側の追加の再試行はない）。集計の受信 16 回は、drain（300 秒）だけでなく、そのあとの collect（メトリクス待ち約 158 秒）の間も Pipe が動いていたため。投入開始から約 7 秒で最初の受信があり、teardown で Pipe を止めるまで 30 秒おきに続いた（r1 では teardown の約 12 秒後にもう 1 回受信があり、計 17 回）。F1-R03 は毒を含む後ろの 26 件が処理されず、2 件目の毒には届かなかった。ほかの焙煎機の 210 件は処理された。SQS ソースの Pipe には Pipe 側の DLQ 設定がない（DeadLetterConfig は DynamoDB・Kinesis ソースだけ）ので、ソースキューに DLQ を付けないと毒が永久に回り続ける。teardown で Pipe を止めてキューを削除（purge）した。

**残る交絡**: drain は 300 秒の固定待ちで、それより長く回り続けることは、受信の間隔が一定だったことからの外挿。受信の時刻は Lambda のログ（poison_failed）から取った。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

### v4-pipe-nodlq-nodlq-r1

<!-- generated:start run:v4-pipe-nodlq-nodlq-r1 -->
- 目的: SQS ソースの Pipe で、ソースキューに DLQ がないと毒メッセージがソースで回り続け、同じ焙煎機の後続が止まり続けるかを見る
- 条件: 条件 `nodlq` / 読み手 `pipe` / キュー `sqsrp-v4-pipe-nodlq.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ なし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-pipe-nodlq.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":16,"others_processed_during_poison":129}`
  - 順序: `{"by":"start_ms","messages":226,"lateMessages":0,"lots":17,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":226}}`
  - 並列度: `{"messages":226,"peakConcurrentProcessing":6,"peakConcurrentGroups":6,"spanSec":11.68,"throughputPerSec":19.35,"endToEndMs":{"p50":246,"p95":1189,"max":1615}}`
  - V4: `{"poisonKeys":["F1-R03#000017"],"attemptsPerKey":{"F1-R03#000017":16},"maxReceiveCount":{"F1-R03#000017":16},"firstPoisonMs":1796204193240,"lastPoisonMs":1796204643707,"blockedMs":{},"othersProcessedDuringPoison":129}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":308,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":84,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-nodlq-nodlq-r1 -->

**解釈**: 毒の受信回数 16、F1-R03 の停止 （流れ出さなかった）、停止中にほかの焙煎機が処理した件数 129、DLQ なし、台帳 226 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-pipe-nodlq-nodlq-r2

<!-- generated:start run:v4-pipe-nodlq-nodlq-r2 -->
- 目的: SQS ソースの Pipe で、ソースキューに DLQ がないと毒メッセージがソースで回り続け、同じ焙煎機の後続が止まり続けるかを見る
- 条件: 条件 `nodlq` / 読み手 `pipe` / キュー `sqsrp-v4-pipe-nodlq.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ なし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-pipe-nodlq.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 731.0 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.91/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":16,"others_processed_during_poison":129}`
  - 順序: `{"by":"start_ms","messages":226,"lateMessages":0,"lots":17,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":226}}`
  - 並列度: `{"messages":226,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":11.77,"throughputPerSec":19.2,"endToEndMs":{"p50":268,"p95":1241,"max":1484}}`
  - V4: `{"poisonKeys":["F1-R03#000017"],"attemptsPerKey":{"F1-R03#000017":16},"maxReceiveCount":{"F1-R03#000017":16},"firstPoisonMs":1796205409532,"lastPoisonMs":1796205859937,"blockedMs":{},"othersProcessedDuringPoison":129}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":308,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":74,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-nodlq-nodlq-r2 -->

**解釈**: 毒の受信回数 16、F1-R03 の停止 （流れ出さなかった）、停止中にほかの焙煎機が処理した件数 129、DLQ なし、台帳 226 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 731 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-pipe-nodlq-nodlq-r3

<!-- generated:start run:v4-pipe-nodlq-nodlq-r3 -->
- 目的: SQS ソースの Pipe で、ソースキューに DLQ がないと毒メッセージがソースで回り続け、同じ焙煎機の後続が止まり続けるかを見る
- 条件: 条件 `nodlq` / 読み手 `pipe` / キュー `sqsrp-v4-pipe-nodlq.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ なし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v4-pipe-nodlq.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 729.7 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":16,"others_processed_during_poison":129}`
  - 順序: `{"by":"start_ms","messages":226,"lateMessages":0,"lots":17,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":226}}`
  - 並列度: `{"messages":226,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":12.04,"throughputPerSec":18.78,"endToEndMs":{"p50":273,"p95":1267,"max":1538}}`
  - V4: `{"poisonKeys":["F1-R03#000017"],"attemptsPerKey":{"F1-R03#000017":16},"maxReceiveCount":{"F1-R03#000017":16},"firstPoisonMs":1796206624416,"lastPoisonMs":1796207074579,"blockedMs":{},"othersProcessedDuringPoison":129}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":318,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":74,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-nodlq-nodlq-r3 -->

**解釈**: 毒の受信回数 16、F1-R03 の停止 （流れ出さなかった）、停止中にほかの焙煎機が処理した件数 129、DLQ なし、台帳 226 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 730 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v4-pipe-srcdlq

<!-- generated:start plan:v4-pipe-srcdlq -->
条件ごとの集計（v4-pipe-srcdlq）

| 条件 | 回数 | poison_attempts_max（平均 [最小, 最大]） | blocked_ms_max（平均 [最小, 最大]） | others_processed_during_poison（平均 [最小, 最大]） | dlq_depth（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| srcdlq | 3 | 5 [5, 5] | 150022.67 [149997, 150071] | 128.67 [128, 129] | 9 [9, 9] | 3 回以上 |
<!-- generated:end plan:v4-pipe-srcdlq -->

**まとめ・解釈**: ソースキューに DLQ（maxReceiveCount 5）があると、Pipe でも毒 2 件が 5 回受信されて DLQ に移り、F1-R03 は約 150 秒止まったあとに流れ出した。DLQ は 3 回とも 9 件で、Lambda ESM の FIFO・報告ありと同じだった。Pipe を使う場合も、DLQ はソースキューのリドライブポリシーで付ける。

**残る交絡**: ソースキューは v4-fifo と同じ sqsrp-v3-roast.fifo を使い、読み手だけを Pipe に変えた。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

### v4-pipe-srcdlq-srcdlq-r1

<!-- generated:start run:v4-pipe-srcdlq-srcdlq-r1 -->
- 目的: SQS ソースの Pipe で、ソースキュー側の DLQ（リドライブポリシー）があれば毒メッセージが DLQ に移り、後続が流れ出すかを見る
- 条件: 条件 `srcdlq` / 読み手 `pipe` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ あり（maxReceiveCount 5）"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150071,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.5,"throughputPerSec":0.8,"endToEndMs":{"p50":293,"p95":148105,"max":294894}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796204787333,"lastPoisonMs":1796205058282,"blockedMs":{"F1-R03":150071},"othersProcessedDuringPoison":129,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":76,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-srcdlq-srcdlq-r1 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-pipe-srcdlq-srcdlq-r2

<!-- generated:start run:v4-pipe-srcdlq-srcdlq-r2 -->
- 目的: SQS ソースの Pipe で、ソースキュー側の DLQ（リドライブポリシー）があれば毒メッセージが DLQ に移り、後続が流れ出すかを見る
- 条件: 条件 `srcdlq` / 読み手 `pipe` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ あり（maxReceiveCount 5）"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 908.5 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149997,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.32,"throughputPerSec":0.8,"endToEndMs":{"p50":291,"p95":147919,"max":294698}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796206001808,"lastPoisonMs":1796206272571,"blockedMs":{"F1-R03":149997},"othersProcessedDuringPoison":129,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":75,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-srcdlq-srcdlq-r2 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 129、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 909 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-pipe-srcdlq-srcdlq-r3

<!-- generated:start run:v4-pipe-srcdlq-srcdlq-r3 -->
- 目的: SQS ソースの Pipe で、ソースキュー側の DLQ（リドライブポリシー）があれば毒メッセージが DLQ に移り、後続が流れ出すかを見る
- 条件: 条件 `srcdlq` / 読み手 `pipe` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"ソースに DLQ あり（maxReceiveCount 5）"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-v4-pipe","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[]}`
- 空き時間: 実測 910.4 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150000,"others_processed_during_poison":128,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.36,"throughputPerSec":0.8,"endToEndMs":{"p50":283,"p95":147935,"max":294714}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796207218048,"lastPoisonMs":1796207488828,"blockedMs":{"F1-R03":150000},"othersProcessedDuringPoison":128,"dlqDepth":9}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":332,"sqs_NumberOfMessagesSent":252,"sqsrp-v4-pipe_Invocations":76,"sqsrp-v4-pipe_Errors":0}`
<!-- generated:end run:v4-pipe-srcdlq-srcdlq-r3 -->

**解釈**: 毒の受信回数 5 / 5、F1-R03 の停止 150 秒、停止中にほかの焙煎機が処理した件数 128、DLQ 9、台帳 243 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 910 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## cal-v2-calibrate2

<!-- generated:start plan:cal-v2-calibrate2 -->
条件ごとの集計（cal-v2-calibrate2）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| rate25 | 1 | 138 [138, 138] | 30 [30, 30] | 140 [140, 140] | 79 [79, 79] | 4 [4, 4] | 7 [7, 7] | 25.91 [25.91, 25.91] | **傾向**（3 回未満） |
| rate5 | 1 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 [3, 3] | 3 [3, 3] | 5.03 [5.03, 5.03] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v2-calibrate2 -->

**まとめ・解釈**: EC2 ではシーダが 25 件/秒に届いた（実測 25.3/秒）。Lambda 並列は、レート 5 でロット 0/30、レート 25 で 30/30 が順序崩れだった。レートが低いとキューに滞留せず同時処理も 3 本までなので、崩れが出にくいと考えられる。本番は 25 件/秒・交互投入のままにした。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る

### cal-v2-calibrate2-rate25-r1

<!-- generated:start run:cal-v2-calibrate2-rate25-r1 -->
- 目的: V2 の本番値（25 件/秒・交互投入）を確かめる。新しいシーダの実測レートと、Lambda 並列での順序崩れの出方を見る
- 条件: 条件 `rate25` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"rate":25,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 50.5 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":138,"lots_out_of_order":30,"regression":140,"invalid":79,"peak_groups":4,"peak_concurrency":7,"throughput_per_sec":25.91}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":138,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":201,"regression":140,"invalid":79}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":7,"peakConcurrentGroups":4,"spanSec":16.21,"throughputPerSec":25.91,"endToEndMs":{"p50":185,"p95":1006,"max":1587}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":726,"sqs_NumberOfMessagesSent":726,"sqsrp-v2-esm_Invocations":479,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:cal-v2-calibrate2-rate25-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 138、同時処理のピーク 7、スループット 25.91 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 51 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### cal-v2-calibrate2-rate5-r1

<!-- generated:start run:cal-v2-calibrate2-rate5-r1 -->
- 目的: V2 の本番値（25 件/秒・交互投入）を確かめる。新しいシーダの実測レートと、Lambda 並列での順序崩れの出方を見る
- 条件: 条件 `rate5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"rate":5,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 26599.6 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.01/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":3,"peak_concurrency":3,"throughput_per_sec":5.03}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":3,"peakConcurrentGroups":3,"spanSec":83.42,"throughputPerSec":5.03,"endToEndMs":{"p50":96,"p95":149,"max":1024}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":840,"sqs_NumberOfMessagesSent":840,"sqsrp-v2-esm_Invocations":591,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:cal-v2-calibrate2-rate5-r1 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 3、スループット 5.03 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 26600 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## cal-v2-calibrate2-self

<!-- generated:start plan:cal-v2-calibrate2-self -->
条件ごとの集計（cal-v2-calibrate2-self）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| rate25 | 1 | 253 [253, 253] | 30 [30, 30] | 253 [253, 253] | 81 [81, 81] | 1 [1, 1] | 1 [1, 1] | 1.7 [1.7, 1.7] | **傾向**（3 回未満） |
| rate5 | 1 | 248 [248, 248] | 30 [30, 30] | 248 [248, 248] | 57 [57, 57] | 1 [1, 1] | 1 [1, 1] | 1.7 [1.7, 1.7] | **傾向**（3 回未満） |
<!-- generated:end plan:cal-v2-calibrate2-self -->

**まとめ・解釈**: 自前ワーカー 1 本は、レート 5 でも 25 でもロット 30/30 が順序崩れだった。ワーカーの処理は約 1.7 件/秒で投入に追いつかず、キューに数百件たまってから受信している。本番の V2 で 3 回取り直す前提で値を決めた。予備実験は各 1 回なので、結果は「傾向」

**残る交絡**: 実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーのスループット（1 件ごとに受信・処理・削除の往復）は実行環境に依存する

### cal-v2-calibrate2-self-rate25-r1

<!-- generated:start run:cal-v2-calibrate2-self-rate25-r1 -->
- 目的: V2 の本番値（25 件/秒・交互投入）を確かめる。自前ワーカー 1 本で、SQS 標準キュー自体の順序崩れの出方を見る
- 条件: 条件 `rate25` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"rate":25,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 38.4 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":253,"lots_out_of_order":30,"regression":253,"invalid":81,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.7}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":253,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":86,"regression":253,"invalid":81}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":253,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":86,"regression":253,"invalid":81}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":246.6,"throughputPerSec":1.7,"endToEndMs":{"p50":132401,"p95":238609,"max":248570}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":474,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:cal-v2-calibrate2-self-rate25-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 253、同時処理のピーク 1、スループット 1.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: 空き時間は実測 38 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### cal-v2-calibrate2-self-rate5-r1

<!-- generated:start run:cal-v2-calibrate2-self-rate5-r1 -->
- 目的: V2 の本番値（25 件/秒・交互投入）を確かめる。自前ワーカー 1 本で、SQS 標準キュー自体の順序崩れの出方を見る
- 条件: 条件 `rate5` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"rate":5,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 never（初回）（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.01/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":248,"lots_out_of_order":30,"regression":248,"invalid":57,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.7}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":248,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":115,"regression":248,"invalid":57}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":248,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":115,"regression":248,"invalid":57}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":246.36,"throughputPerSec":1.7,"endToEndMs":{"p50":163618,"p95":242801,"max":252101}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":780,"sqs_NumberOfMessagesSent":840}`
<!-- generated:end run:cal-v2-calibrate2-self-rate5-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 248、同時処理のピーク 1、スループット 1.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。

**残る交絡**: この読み手の初回（空き時間は never）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v1-lambda-b

<!-- generated:start plan:v1-lambda-b -->
条件ごとの集計（v1-lambda-b）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| vis30-idem-off | 3 | 200 [200, 200] | 5.33 [3, 9] | 5.33 [3, 9] | 0 [0, 0] | 3 回以上 |
| vis360-idem-off | 3 | 200 [200, 200] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-lambda-b -->

**まとめ・解釈**: 追加検証 A。可視性の変更のあと 90 秒待ってから投入した（SetQueueAttributes の反映待ち）。可視性 30 秒では 3 回とも spike が全件二重記録になった（spike 3 / 9 / 4 件 → 二重 3 / 9 / 4 件）。可視性 360 秒では 3 回とも二重は 0（spike 4 / 2 / 8 件）。v1-lambda の可視性 360 秒で 1 件出た二重は、可視性の変更が反映される前の受信が原因で、反映を待てば出ないことを確かめた。可視性 30 秒と 360 秒を交互に流し、毎回可視性を変えている。Errors は 0。

**残る交絡**: 可視性の反映を「待った」ことは確かめたが、反映した時刻そのものは測っていない（GetQueueAttributes は変更直後から新しい値を返す）。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る

### v1-lambda-b-vis30-idem-off-r1

<!-- generated:start run:v1-lambda-b-vis30-idem-off-r1 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 149652.5 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":3,"keys_more_than_once":3,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":203,"distinctKeys":200,"duplicateRecords":3,"missing":0,"keysProcessedMoreThanOnce":3,"receiveCountDistribution":{"1":200,"2":3},"durationMs":{"p50":20012,"p95":20021,"max":40019}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":203,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":203,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis30-idem-off-r1 -->

**解釈**: spike（処理 30 秒超）3 件、二重記録 3 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 149653 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v1-lambda-b-vis360-idem-off-r1

<!-- generated:start run:v1-lambda-b-vis360-idem-off-r1 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 409.7 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20011,"p95":20022,"max":40021}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":200,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":200,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis360-idem-off-r1 -->

**解釈**: spike（処理 30 秒超）4 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 410 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v1-lambda-b-vis30-idem-off-r2

<!-- generated:start run:v1-lambda-b-vis30-idem-off-r2 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 414.4 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":9,"keys_more_than_once":9,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":209,"distinctKeys":200,"duplicateRecords":9,"missing":0,"keysProcessedMoreThanOnce":9,"receiveCountDistribution":{"1":200,"2":9},"durationMs":{"p50":20010,"p95":20031,"max":40033}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":209,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":209,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis30-idem-off-r2 -->

**解釈**: spike（処理 30 秒超）9 件、二重記録 9 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 414 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v1-lambda-b-vis360-idem-off-r2

<!-- generated:start run:v1-lambda-b-vis360-idem-off-r2 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 420.9 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20014,"p95":20023,"max":40019}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":200,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":200,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis360-idem-off-r2 -->

**解釈**: spike（処理 30 秒超）2 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 421 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v1-lambda-b-vis30-idem-off-r3

<!-- generated:start run:v1-lambda-b-vis30-idem-off-r3 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis30-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":30}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 411.5 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":4,"keys_more_than_once":4,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":204,"distinctKeys":200,"duplicateRecords":4,"missing":0,"keysProcessedMoreThanOnce":4,"receiveCountDistribution":{"1":200,"2":4},"durationMs":{"p50":20013,"p95":20024,"max":40035}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":204,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":204,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis30-idem-off-r3 -->

**解釈**: spike（処理 30 秒超）4 件、二重記録 4 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 412 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v1-lambda-b-vis360-idem-off-r3

<!-- generated:start run:v1-lambda-b-vis360-idem-off-r3 -->
- 目的: 可視性の変更が反映されるのを待ってから流し、可視性 360 秒で二重処理が 0 になるかを確かめる（可視性 30 秒と交互）
- 条件: 条件 `vis360-idem-off` / 読み手 `lambda-esm` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":200,"rate":5,"timeout":60,"idle_before_sec":60,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"visibility":360}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":360,"function":"sqsrp-v1-esm","function_timeout_sec":60,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 409.1 秒（目標 60 秒）
- 投入: 200 件、要求レート 5/秒、実測 5.01/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":200,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":200,"ledgerRecords":200,"distinctKeys":200,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":200},"durationMs":{"p50":20013,"p95":20027,"max":40038}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":200,"sqs_NumberOfMessagesSent":200,"sqsrp-v1-esm_Invocations":200,"sqsrp-v1-esm_Errors":0}`
<!-- generated:end run:v1-lambda-b-vis360-idem-off-r3 -->

**解釈**: spike（処理 30 秒超）8 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 409 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v1-self-b

<!-- generated:start plan:v1-self-b -->
条件ごとの集計（v1-self-b）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| fixed30 | 3 | 100 [100, 100] | 4.33 [3, 5] | 4.33 [3, 5] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-b -->

**まとめ・解釈**: 追加検証 B（最初の版）。spike の確率を 0.15 に上げ、投入を 0.3 件/秒にした。ただしハーネスの既定どおりワーカーは投入の後に起動したので、開始時に 100 件たまっていた（投入から処理開始までの待ち p50 約 290 秒、10 本すべてが処理中の時間が約 8 割）。可視性 30 秒固定では spike 12 / 14 / 12 件に対し二重 5 / 5 / 3 件で、spike の約 3 分の 1 だけが二重になった。二重になったものの 2 回目の受信は、1 回目の開始から 30〜40 秒後だった。v1-self と同じく、滞留があると、可視性が切れて戻ったメッセージがすぐには再受信されないことと合う。

**残る交絡**: 自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。ハートビートとの比較（v1-self-hb-b）は滞留の条件がそろっているので比べられる。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v1-self-b-fixed30-r1

<!-- generated:start run:v1-self-b-fixed30-r1 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 101824.1 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":5,"keys_more_than_once":5,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":105,"distinctKeys":100,"duplicateRecords":5,"missing":0,"keysProcessedMoreThanOnce":5,"receiveCountDistribution":{"1":100,"2":5},"durationMs":{"p50":20018,"p95":40038,"max":40040}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":105,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-b-fixed30-r1 -->

**解釈**: spike（処理 30 秒超）12 件、二重記録 5 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 101824 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v1-self-b-fixed30-r2

<!-- generated:start run:v1-self-b-fixed30-r2 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 2061.4 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":5,"keys_more_than_once":5,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":105,"distinctKeys":100,"duplicateRecords":5,"missing":0,"keysProcessedMoreThanOnce":5,"receiveCountDistribution":{"1":100,"2":5},"durationMs":{"p50":20018,"p95":40036,"max":40041}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":105,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-b-fixed30-r2 -->

**解釈**: spike（処理 30 秒超）14 件、二重記録 5 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 2061 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v1-self-b-fixed30-r3

<!-- generated:start run:v1-self-b-fixed30-r3 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 2042.5 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":3,"keys_more_than_once":3,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":103,"distinctKeys":100,"duplicateRecords":3,"missing":0,"keysProcessedMoreThanOnce":3,"receiveCountDistribution":{"1":100,"2":3},"durationMs":{"p50":20018,"p95":40038,"max":40040}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":103,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-b-fixed30-r3 -->

**解釈**: spike（処理 30 秒超）12 件、二重記録 3 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 2043 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

## v1-self-hb-b

<!-- generated:start plan:v1-self-hb-b -->
条件ごとの集計（v1-self-hb-b）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| heartbeat10 | 3 | 100 [100, 100] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-hb-b -->

**まとめ・解釈**: 追加検証 B（最初の版）のハートビート側。spike 17 / 14 / 19 件に対し二重は 3 回とも 0。v1-self-b（固定 30 秒、二重 5 / 5 / 3 件）と滞留の条件をそろえた比較で、ハートビートが二重処理を防いだと言える。

**残る交絡**: 自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v1-self-hb-b-heartbeat10-r1

<!-- generated:start run:v1-self-hb-b-heartbeat10-r1 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 148490.3 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20008,"p95":40008,"max":40009}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-b-heartbeat10-r1 -->

**解釈**: spike（処理 30 秒超）17 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 148490 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v1-self-hb-b-heartbeat10-r2

<!-- generated:start run:v1-self-hb-b-heartbeat10-r2 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 2052.7 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20007,"p95":40007,"max":40010}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-b-heartbeat10-r2 -->

**解釈**: spike（処理 30 秒超）14 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 2053 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v1-self-hb-b-heartbeat10-r3

<!-- generated:start run:v1-self-hb-b-heartbeat10-r3 -->
- 目的: 処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 2071.9 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20008,"p95":40008,"max":40009}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-b-heartbeat10-r3 -->

**解釈**: spike（処理 30 秒超）19 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 2072 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

## v1-self-c

<!-- generated:start plan:v1-self-c -->
条件ごとの集計（v1-self-c）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| fixed30 | 3 | 100 [100, 100] | 16.33 [14, 19] | 16.33 [14, 19] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-c -->

**まとめ・解釈**: 追加検証 B（取り直し）。ワーカーを投入の前に起動し、投入（0.3 件/秒）と同時に処理させた。投入から処理開始までの待ちは p50 0 秒で、滞留はない。この条件では、可視性 30 秒固定で spike が 3 回とも全件二重記録になった（spike 16 / 19 / 14 件 → 二重 16 / 19 / 14 件）。2 回目の受信は 1 回目の開始から 30〜37 秒後。Lambda・Pipes と同じ結果で、v1-self・v1-self-b で二重が一部だけだったのは滞留のせい、という仮説を確かめた。

**残る交絡**: 自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v1-self-c-fixed30-r1

<!-- generated:start run:v1-self-c-fixed30-r1 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 3361.6 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":16,"keys_more_than_once":16,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":116,"distinctKeys":100,"duplicateRecords":16,"missing":0,"keysProcessedMoreThanOnce":16,"receiveCountDistribution":{"1":100,"2":16},"durationMs":{"p50":20018,"p95":40038,"max":40041}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":116,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-c-fixed30-r1 -->

**解釈**: spike（処理 30 秒超）16 件、二重記録 16 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 3362 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v1-self-c-fixed30-r2

<!-- generated:start run:v1-self-c-fixed30-r2 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 2312.4 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":19,"keys_more_than_once":19,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":119,"distinctKeys":100,"duplicateRecords":19,"missing":0,"keysProcessedMoreThanOnce":19,"receiveCountDistribution":{"1":100,"2":19},"durationMs":{"p50":20018,"p95":40039,"max":40040}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":119,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-c-fixed30-r2 -->

**解釈**: spike（処理 30 秒超）19 件、二重記録 19 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 2312 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v1-self-c-fixed30-r3

<!-- generated:start run:v1-self-c-fixed30-r3 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーの可視性 30 秒固定が二重処理を起こすかを見る
- 条件: 条件 `fixed30` / 読み手 `self-worker` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"可視性 30 秒固定、ハートビートなし"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1023.5 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":14,"keys_more_than_once":14,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":114,"distinctKeys":100,"duplicateRecords":14,"missing":0,"keysProcessedMoreThanOnce":14,"receiveCountDistribution":{"1":100,"2":14},"durationMs":{"p50":20018,"p95":40039,"max":40040}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":114,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-c-fixed30-r3 -->

**解釈**: spike（処理 30 秒超）14 件、二重記録 14 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1024 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

## v1-self-hb-c

<!-- generated:start plan:v1-self-hb-c -->
条件ごとの集計（v1-self-hb-c）

| 条件 | 回数 | sent（平均 [最小, 最大]） | duplicate_records（平均 [最小, 最大]） | keys_more_than_once（平均 [最小, 最大]） | missing（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|
| heartbeat10 | 3 | 100 [100, 100] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 回以上 |
<!-- generated:end plan:v1-self-hb-c -->

**まとめ・解釈**: 追加検証 B（取り直し）のハートビート側。滞留なしの条件で、spike 16 / 18 / 13 件に対し二重は 3 回とも 0。v1-self-c（全件二重）と条件をそろえた比較で、ハートビートが二重処理を防ぐことが言える。

**残る交絡**: 自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v1-self-hb-c-heartbeat10-r1

<!-- generated:start run:v1-self-hb-c-heartbeat10-r1 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 3372.2 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20008,"p95":40008,"max":40010}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-c-heartbeat10-r1 -->

**解釈**: spike（処理 30 秒超）16 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 3372 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v1-self-hb-c-heartbeat10-r2

<!-- generated:start run:v1-self-hb-c-heartbeat10-r2 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1689.5 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20008,"p95":40008,"max":40010}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-c-heartbeat10-r2 -->

**解釈**: spike（処理 30 秒超）18 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1689 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v1-self-hb-c-heartbeat10-r3

<!-- generated:start run:v1-self-hb-c-heartbeat10-r3 -->
- 目的: （ワーカーを投入前に起動）処理が投入に追いつく状態（滞留なし）で、自前ワーカーのハートビート（10 秒ごとに可視性を延長）が二重処理を起こすかを見る
- 条件: 条件 `heartbeat10` / 読み手 `self-worker-heartbeat` / キュー `sqsrp-v1-inspect`
  - 設定値: `{"count":100,"rate":0.3,"visibility":30,"idle_before_sec":60,"parallel":10,"batch":1,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.15","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"heartbeat":10,"note":"可視性 30 秒、10 秒ごとに延長"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v1-inspect","queue_visibility_sec":30}`
- 空き時間: 実測 1030.2 秒（目標 60 秒）
- 投入: 100 件、要求レート 0.3/秒、実測 0.3/秒、ロット 3、グループ 6、交互投入 false
- 観測値: `{"sent":100,"duplicate_records":0,"keys_more_than_once":0,"missing":0}`
  - V1: `{"sent":100,"ledgerRecords":100,"distinctKeys":100,"duplicateRecords":0,"missing":0,"keysProcessedMoreThanOnce":0,"receiveCountDistribution":{"1":100},"durationMs":{"p50":20008,"p95":40008,"max":40012}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":100,"sqs_NumberOfMessagesSent":100}`
<!-- generated:end run:v1-self-hb-c-heartbeat10-r3 -->

**解釈**: spike（処理 30 秒超）13 件、二重記録 0 件、欠落 0 件。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1030 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

## v2-self-b

<!-- generated:start plan:v2-self-b -->
条件ごとの集計（v2-self-b）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| self1-rate1 | 3 | 290 [275, 302] | 30 [30, 30] | 290 [275, 302] | 60.67 [55, 66] | 1 [1, 1] | 1 [1, 1] | 1.69 [1.69, 1.7] | 3 回以上 |
<!-- generated:end plan:v2-self-b -->

**まとめ・解釈**: 投入 1 件/秒で、ワーカーは投入の後に起動した（開始時に 420 件たまっている）。3 回ともロット 30/30 が崩れた（遅れて届いた件数 275 / 302 / 293、投入から処理終了まで p50 約 335〜343 秒）。r1 は追加検証 C の最初の試みとして流し、r2・r3 は追加検証 G として v2-self-c と交互に流した。同じ 1 件/秒で滞留なしの v2-self-c は 4 回とも 0/30 なので、レートをそろえた比較で、自前ワーカー 1 本の順序崩れを決めているのは滞留の有無だと言える。

**残る交絡**: ワーカー 1 本の処理は約 1.7 件/秒。滞留の深さは 420 件の 1 通りだけで、何件たまると崩れ始めるかは測っていない。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた

### v2-self-b-self1-rate1-r1

<!-- generated:start run:v2-self-b-self1-rate1-r1 -->
- 目的: 滞留がない状態（投入 1 件/秒 < 処理約 1.7 件/秒）でも、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 107460.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":275,"lots_out_of_order":30,"regression":275,"invalid":61,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.7}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":275,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":84,"regression":275,"invalid":61}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":275,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":84,"regression":275,"invalid":61}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":247.77,"throughputPerSec":1.7,"endToEndMs":{"p50":336700,"p95":414431,"max":426753}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-b-self1-rate1-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 275、同時処理のピーク 1、スループット 1.7 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 107461 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

## v2-self-c

<!-- generated:start plan:v2-self-c -->
条件ごとの集計（v2-self-c）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| self1-rate1 | 4 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 1 [1, 1] | 1 [1, 1] | 1 [1, 1] | 3 回以上 |
<!-- generated:end plan:v2-self-c -->

**まとめ・解釈**: 自前ワーカー 1 本を投入の前に起動し、投入 1 件/秒（処理能力約 1.7 件/秒より低い）と同時に処理させた。投入から処理終了までは p50 約 210ms で、滞留はない。4 回とも順序崩れは 0（ロット 0/30、遅れて届いた件数 0）。同じレートで滞留ありの v2-self-b（3 回とも 30/30）と並べると、並列がなくても、キューにメッセージがたまると標準キューは順序を崩し、たまらなければこの規模では崩れなかった。ただし標準キューは順序を保証しないので、崩れが 0 だったことは「守られる」ことを意味しない。

**残る交絡**: v2-self-b とはワーカーの起動時刻（滞留の有無）だけが違う。r4 は追加検証 G で v2-self-b r2・r3 の間に流した。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた

### v2-self-c-self1-rate1-r1

<!-- generated:start run:v2-self-c-self1-rate1-r1 -->
- 目的: （ワーカーを投入前に起動）滞留がない状態（投入 1 件/秒 < 処理約 1.7 件/秒）でも、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 6094.8 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":419.09,"throughputPerSec":1,"endToEndMs":{"p50":210,"p95":227,"max":577}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-c-self1-rate1-r1 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 1、スループット 1 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 6095 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v2-self-c-self1-rate1-r2

<!-- generated:start run:v2-self-c-self1-rate1-r2 -->
- 目的: （ワーカーを投入前に起動）滞留がない状態（投入 1 件/秒 < 処理約 1.7 件/秒）でも、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 701.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":419.09,"throughputPerSec":1,"endToEndMs":{"p50":212,"p95":246,"max":527}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-c-self1-rate1-r2 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 1、スループット 1 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 702 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

### v2-self-c-self1-rate1-r3

<!-- generated:start run:v2-self-c-self1-rate1-r3 -->
- 目的: （ワーカーを投入前に起動）滞留がない状態（投入 1 件/秒 < 処理約 1.7 件/秒）でも、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 720.5 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":419.1,"throughputPerSec":1,"endToEndMs":{"p50":209,"p95":248,"max":537}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-c-self1-rate1-r3 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 1、スループット 1 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 720 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

## v2-lambda-b

<!-- generated:start plan:v2-lambda-b -->
条件ごとの集計（v2-lambda-b）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| parallel5-rate5 | 3 | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 0 [0, 0] | 3 [3, 3] | 3 [3, 3] | 5.04 [5.04, 5.04] | 3 回以上 |
<!-- generated:end plan:v2-lambda-b -->

**まとめ・解釈**: 追加検証 D。Lambda 並列（MaximumConcurrency 5、バッチ 10）で投入を 5 件/秒にすると、3 回とも順序崩れは 0（ロット 0/30）だった。同時処理のピークは 3 本、投入から処理終了まで p50 約 97ms で、滞留はない。予備実験（cal-v2-calibrate2、1 回）と同じ結果を 3 回で確かめた。v2-lambda（25 件/秒で 28〜30/30 が崩れた）との違いはレートだけ。

**残る交絡**: レートを上げると、同時処理の本数（3 → 5）と、バッチに複数のメッセージが入ること、わずかな滞留の 3 つが同時に変わるので、崩れの原因をどれか 1 つには絞れない。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v2-lambda-b-parallel5-rate5-r1

<!-- generated:start run:v2-lambda-b-parallel5-rate5-r1 -->
- 目的: 投入レートが低い（5 件/秒）と、Lambda 並列でも順序崩れが出にくいかを 3 回で確かめる
- 条件: 条件 `parallel5-rate5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）、投入 5 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 115512.4 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.01/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":3,"peak_concurrency":3,"throughput_per_sec":5.04}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":3,"peakConcurrentGroups":3,"spanSec":83.4,"throughputPerSec":5.04,"endToEndMs":{"p50":97,"p95":177,"max":918}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":419,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-b-parallel5-rate5-r1 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 3、スループット 5.04 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 115512 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-b-parallel5-rate5-r2

<!-- generated:start run:v2-lambda-b-parallel5-rate5-r2 -->
- 目的: 投入レートが低い（5 件/秒）と、Lambda 並列でも順序崩れが出にくいかを 3 回で確かめる
- 条件: 条件 `parallel5-rate5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）、投入 5 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 1043.1 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":3,"peak_concurrency":3,"throughput_per_sec":5.04}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":3,"peakConcurrentGroups":3,"spanSec":83.37,"throughputPerSec":5.04,"endToEndMs":{"p50":98,"p95":153,"max":1059}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":419,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-b-parallel5-rate5-r2 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 3、スループット 5.04 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1043 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-b-parallel5-rate5-r3

<!-- generated:start run:v2-lambda-b-parallel5-rate5-r3 -->
- 目的: 投入レートが低い（5 件/秒）と、Lambda 並列でも順序崩れが出にくいかを 3 回で確かめる
- 条件: 条件 `parallel5-rate5` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"Lambda 並列（MaximumConcurrency 5）、投入 5 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 1055.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.01/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":3,"peak_concurrency":3,"throughput_per_sec":5.04}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":3,"peakConcurrentGroups":3,"spanSec":83.4,"throughputPerSec":5.04,"endToEndMs":{"p50":97,"p95":181,"max":922}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":418,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-b-parallel5-rate5-r3 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 3、スループット 5.04 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 1056 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-self-b-self1-rate1-r2

<!-- generated:start run:v2-self-b-self1-rate1-r2 -->
- 目的: 投入 1 件/秒・ワーカーは投入後に起動（開始時に 420 件滞留）で、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 3680.0 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":302,"lots_out_of_order":30,"regression":302,"invalid":55,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.69}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":302,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":63,"regression":302,"invalid":55}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":302,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":63,"regression":302,"invalid":55}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":248.85,"throughputPerSec":1.69,"endToEndMs":{"p50":334512,"p95":420151,"max":430166}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-b-self1-rate1-r2 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 302、同時処理のピーク 1、スループット 1.69 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 3680 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v2-self-b-self1-rate1-r3

<!-- generated:start run:v2-self-b-self1-rate1-r3 -->
- 目的: 投入 1 件/秒・ワーカーは投入後に起動（開始時に 420 件滞留）で、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 317.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":293,"lots_out_of_order":30,"regression":293,"invalid":66,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1.69}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":293,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":293,"invalid":66,"ok":61}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":293,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":293,"invalid":66,"ok":61}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":248.67,"throughputPerSec":1.69,"endToEndMs":{"p50":343175,"p95":418500,"max":425418}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-b-self1-rate1-r3 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 293、同時処理のピーク 1、スループット 1.69 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 318 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）。

### v2-self-c-self1-rate1-r4

<!-- generated:start run:v2-self-c-self1-rate1-r4 -->
- 目的: （ワーカーを投入前に起動）滞留がない状態（投入 1 件/秒 < 処理約 1.7 件/秒）でも、標準キュー自体が順序を崩すかを自前ワーカー 1 本で見る
- 条件: 条件 `self1-rate1` / 読み手 `self-worker` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":1,"interleave":true,"idle_before_sec":30,"parallel":1,"batch":1,"worker_visibility":60,"note":"自前ワーカー 1 本、投入 1 件/秒","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60}`
- 空き時間: 実測 279.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 1/秒、実測 1/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":0,"lots_out_of_order":0,"regression":0,"invalid":0,"peak_groups":1,"peak_concurrency":1,"throughput_per_sec":1}`
  - 順序: `{"by":"receive_order","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 順序（開始時刻基準）: `{"by":"start_ms","messages":420,"lateMessages":0,"lots":30,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":420}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":1,"peakConcurrentGroups":1,"spanSec":419.09,"throughputPerSec":1,"endToEndMs":{"p50":209,"p95":237,"max":526}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420}`
<!-- generated:end run:v2-self-c-self1-rate1-r4 -->

**解釈**: 順序崩れのロット 0/30、遅れて届いた件数 0、同時処理のピーク 1、スループット 1 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 280 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）。

## v2-lambda-h

<!-- generated:start plan:v2-lambda-h -->
条件ごとの集計（v2-lambda-h）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 129 [107, 146] | 30 [30, 30] | 129.33 [107, 146] | 73 [57, 90] | 4.33 [4, 5] | 5 [5, 5] | 25.86 [25.78, 25.93] | 3 回以上 |
| batch1 | 3 | 148.67 [139, 168] | 30 [30, 30] | 150 [137, 169] | 90 [75, 106] | 3 [3, 3] | 5 [5, 5] | 25.97 [25.9, 26.05] | 3 回以上 |
| conc2 | 3 | 228.33 [219, 239] | 29.67 [29, 30] | 228.33 [219, 239] | 61.33 [52, 77] | 2 [2, 2] | 2 [2, 2] | 19.87 [18.45, 22.11] | 3 回以上 |
<!-- generated:end plan:v2-lambda-h -->

**まとめ・解釈**: 追加検証 H。投入 25 件/秒で、設定を 1 つずつ変えた。基本（バッチ 10、MaximumConcurrency 5）は 3 回ともロット 30/30 が崩れた（遅れて届いた件数 134 / 146 / 107）。バッチ 1 にしても 30/30（139 / 168 / 139）、MaximumConcurrency を最小の 2 にしても 30 / 29 / 30（227 / 219 / 239）で、どちらも崩れは減らなかった。同時実行 2 では処理が追いつかず（スループット 18〜22 件/秒、投入から処理終了まで p50 2〜3 秒）、滞留ができて遅れて届いた件数はむしろ増えた。バッチをまとめることや同時実行の本数は主因ではなく、2 本以上で並列に処理する限り 25 件/秒では崩れる。投入 5 件/秒（v2-lambda-b）で崩れなかったのは、同じ焙煎機のメッセージの間隔（6 台を交互に投入するので 5 件/秒で約 1.2 秒、25 件/秒で約 0.24 秒）が処理時間より長く、後のメッセージが前を追い越せなかったからと考えられる。追加検証 I（v2-lambda-i）で、5 件/秒のまま焙煎機を 1 台にして間隔を 0.2 秒に縮めると 3 回とも 30/30 が崩れ、この説明を支持した。

**残る交絡**: 基本条件は v2-lambda と同じ設定で、別の日にも同じ結果になった。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v2-lambda-h-base-r1

<!-- generated:start run:v2-lambda-h-base-r1 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `base` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"バッチ 10、MaximumConcurrency 5（v2-lambda と同じ）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 5900.6 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":134,"lots_out_of_order":30,"regression":135,"invalid":72,"peak_groups":4,"peak_concurrency":5,"throughput_per_sec":25.87}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":134,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":135,"invalid":72,"ok":213}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":4,"spanSec":16.24,"throughputPerSec":25.87,"endToEndMs":{"p50":209,"p95":1209,"max":1945}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":164,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-base-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 134、同時処理のピーク 5、スループット 25.87 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 5901 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-batch1-r1

<!-- generated:start run:v2-lambda-h-batch1-r1 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `batch1` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":1,"note":"バッチ 1、MaximumConcurrency 5","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 299.2 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":139,"lots_out_of_order":30,"regression":144,"invalid":89,"peak_groups":3,"peak_concurrency":5,"throughput_per_sec":25.9}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":139,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":187,"regression":144,"invalid":89}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":3,"spanSec":16.22,"throughputPerSec":25.9,"endToEndMs":{"p50":252,"p95":1916,"max":2627}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":420,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-batch1-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 139、同時処理のピーク 5、スループット 25.9 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 299 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-conc2-r1

<!-- generated:start run:v2-lambda-h-conc2-r1 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `conc2` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":2,"batch":10,"note":"バッチ 10、MaximumConcurrency 2（最小値）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":2,"report_batch_item_failures":true}]}`
- 空き時間: 実測 296.9 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":227,"lots_out_of_order":30,"regression":227,"invalid":52,"peak_groups":2,"peak_concurrency":2,"throughput_per_sec":19.04}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":227,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":227,"invalid":52,"ok":141}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":2,"peakConcurrentGroups":2,"spanSec":22.06,"throughputPerSec":19.04,"endToEndMs":{"p50":2880,"p95":12340,"max":14076}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":50,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-conc2-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 227、同時処理のピーク 2、スループット 19.04 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 297 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-base-r2

<!-- generated:start run:v2-lambda-h-base-r2 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `base` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"バッチ 10、MaximumConcurrency 5（v2-lambda と同じ）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 293.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":146,"lots_out_of_order":30,"regression":146,"invalid":90,"peak_groups":5,"peak_concurrency":5,"throughput_per_sec":25.93}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":146,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":146,"invalid":90,"ok":184}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":16.2,"throughputPerSec":25.93,"endToEndMs":{"p50":216,"p95":1466,"max":2436}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":155,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-base-r2 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 146、同時処理のピーク 5、スループット 25.93 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 294 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-batch1-r2

<!-- generated:start run:v2-lambda-h-batch1-r2 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `batch1` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":1,"note":"バッチ 1、MaximumConcurrency 5","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 296.9 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":168,"lots_out_of_order":30,"regression":169,"invalid":106,"peak_groups":3,"peak_concurrency":5,"throughput_per_sec":26.05}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":168,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"ok":145,"regression":169,"invalid":106}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":3,"spanSec":16.12,"throughputPerSec":26.05,"endToEndMs":{"p50":238,"p95":2308,"max":3148}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":420,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-batch1-r2 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 168、同時処理のピーク 5、スループット 26.05 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 297 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-conc2-r2

<!-- generated:start run:v2-lambda-h-conc2-r2 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `conc2` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":2,"batch":10,"note":"バッチ 10、MaximumConcurrency 2（最小値）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":2,"report_batch_item_failures":true}]}`
- 空き時間: 実測 283.4 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":219,"lots_out_of_order":29,"regression":219,"invalid":77,"peak_groups":2,"peak_concurrency":2,"throughput_per_sec":22.11}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":219,"lots":30,"lotsOutOfOrder":29,"machinesOutOfOrder":6,"transitions":{"regression":219,"invalid":77,"ok":124}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":2,"peakConcurrentGroups":2,"spanSec":19,"throughputPerSec":22.11,"endToEndMs":{"p50":1997,"p95":7158,"max":10817}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":54,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-conc2-r2 -->

**解釈**: 順序崩れのロット 29/30、遅れて届いた件数 219、同時処理のピーク 2、スループット 22.11 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 283 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-base-r3

<!-- generated:start run:v2-lambda-h-base-r3 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `base` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"バッチ 10、MaximumConcurrency 5（v2-lambda と同じ）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 280.9 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":107,"lots_out_of_order":30,"regression":107,"invalid":57,"peak_groups":4,"peak_concurrency":5,"throughput_per_sec":25.78}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":107,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":107,"invalid":57,"ok":256}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":4,"spanSec":16.29,"throughputPerSec":25.78,"endToEndMs":{"p50":218,"p95":1227,"max":2105}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":161,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-base-r3 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 107、同時処理のピーク 5、スループット 25.78 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 281 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-batch1-r3

<!-- generated:start run:v2-lambda-h-batch1-r3 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `batch1` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":1,"note":"バッチ 1、MaximumConcurrency 5","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":1,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 297.7 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":139,"lots_out_of_order":30,"regression":137,"invalid":75,"peak_groups":3,"peak_concurrency":5,"throughput_per_sec":25.96}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":139,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":137,"invalid":75,"ok":208}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":5,"peakConcurrentGroups":3,"spanSec":16.18,"throughputPerSec":25.96,"endToEndMs":{"p50":221,"p95":1768,"max":2747}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":420,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-batch1-r3 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 139、同時処理のピーク 5、スループット 25.96 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 298 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-h-conc2-r3

<!-- generated:start run:v2-lambda-h-conc2-r3 -->
- 目的: 投入 25 件/秒で Lambda 並列の順序崩れが、バッチサイズと同時実行数のどちらで変わるかを見る
- 条件: 条件 `conc2` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":5,"groups":6,"rate":25,"interleave":true,"idle_before_sec":30,"max_concurrency":2,"batch":10,"note":"バッチ 10、MaximumConcurrency 2（最小値）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":2,"report_batch_item_failures":true}]}`
- 空き時間: 実測 283.6 秒（目標 30 秒）
- 投入: 420 件、要求レート 25/秒、実測 25.26/秒、ロット 5、グループ 6、交互投入 true
- 観測値: `{"late_messages":239,"lots_out_of_order":30,"regression":239,"invalid":55,"peak_groups":2,"peak_concurrency":2,"throughput_per_sec":18.45}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":239,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":6,"transitions":{"regression":239,"invalid":55,"ok":126}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":2,"peakConcurrentGroups":2,"spanSec":22.77,"throughputPerSec":18.45,"endToEndMs":{"p50":3428,"p95":8908,"max":12987}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":54,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-h-conc2-r3 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 239、同時処理のピーク 2、スループット 18.45 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 284 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-redrive-redrive-off-r1

<!-- generated:start run:v4-redrive-redrive-off-r1 -->
- 目的: FIFO キューの DLQ に移ったメッセージを、毒の原因を直した（POISON_ENABLED=false）あとにリドライブで元のキューへ戻し、処理しきれるかと順序を見る
- 条件: 条件 `redrive-off` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"report":false,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"報告なし。drain 後に DLQ の中身を見て、POISON_ENABLED=false にしてリドライブ"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"false","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":false}]}`
- 空き時間: 実測 181.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150089,"others_processed_during_poison":132,"dlq_depth":13}`
  - 順序: `{"by":"start_ms","messages":259,"lateMessages":8,"lots":18,"lotsOutOfOrder":1,"machinesOutOfOrder":1,"transitions":{"ok":242,"duplicate":8,"regression":8,"invalid":1}}`
  - 並列度: `{"messages":259,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.5,"throughputPerSec":0.85,"endToEndMs":{"p50":274,"p95":206824,"max":294848}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796317402102,"lastPoisonMs":1796317673289,"blockedMs":{"F1-R03":150089},"othersProcessedDuringPoison":132,"dlqDepth":13}`
<!-- generated:end run:v4-redrive-redrive-off-r1 -->

**解釈**: DLQ 13 件（中身: F1-R03 seq 16 CHARGE 200、F1-R03 seq 17 TEMP 9999 (poison)、F1-R03 seq 18 TEMP 159、F1-R03 seq 29 PREHEAT 180、F1-R03 seq 30 CHARGE 200、F1-R03 seq 31 TEMP 156、F1-R03 seq 32 TEMP 9999 (poison)、F1-R03 seq 33 TEMP 162、F1-R03 seq 34 FIRST_CRACK 196、F1-R03 seq 35 TEMP 168。DLQ は FIFO なので、最初の受信でグループがロックされ、13 件中 10 件しか見られなかった）。原因を直してリドライブした後、DLQ とキューは空、台帳は 272 件、順序崩れのロット 2、遅れて届いた件数 21。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 182 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-redrive-redrive-r2

<!-- generated:start run:v4-redrive-redrive-r2 -->
- 目的: FIFO キューの DLQ に移ったメッセージを、毒の原因を直した（POISON_ENABLED=false）あとにリドライブで元のキューへ戻し、処理しきれるかと順序を見る
- 条件: 条件 `redrive` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"report":true,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"報告あり。drain 後に POISON_ENABLED=false にしてリドライブ"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 108311.8 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":149987,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.31,"throughputPerSec":0.8,"endToEndMs":{"p50":252,"p95":147872,"max":294657}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796316832060,"lastPoisonMs":1796317102821,"blockedMs":{"F1-R03":149987},"othersProcessedDuringPoison":129,"dlqDepth":9}`
<!-- generated:end run:v4-redrive-redrive-r2 -->

**解釈**: DLQ 9 件（中身: F1-R03 seq 17 TEMP 9999 (poison)、F1-R03 seq 18 TEMP 159、F1-R03 seq 32 TEMP 9999 (poison)、F1-R03 seq 33 TEMP 162、F1-R03 seq 34 FIRST_CRACK 196、F1-R03 seq 35 TEMP 168、F1-R03 seq 36 TEMP 171、F1-R03 seq 37 TEMP 174、F1-R03 seq 38 SECOND_CRACK 224）。原因を直してリドライブした後、DLQ とキューは空、台帳は 252 件、順序崩れのロット 2、遅れて届いた件数 9。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 108312 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v4-redrive-redrive-r3

<!-- generated:start run:v4-redrive-redrive-r3 -->
- 目的: FIFO キューの DLQ に移ったメッセージを、毒の原因を直した（POISON_ENABLED=false）あとにリドライブで元のキューへ戻し、処理しきれるかと順序を見る
- 条件: 条件 `redrive` / 読み手 `lambda-esm` / キュー `sqsrp-v3-roast.fifo`
  - 設定値: `{"lots":3,"groups":6,"rate":20,"interleave":true,"idle_before_sec":30,"batch":10,"poison_machine":"F1-R03","poison_rate":0.1,"visibility":30,"report":true,"env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"50","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"},"note":"報告あり。drain 後に POISON_ENABLED=false にしてリドライブ"}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v3-roast.fifo","queue_visibility_sec":30,"function":"sqsrp-fifo-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"50","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":null,"report_batch_item_failures":true}]}`
- 空き時間: 実測 181.2 秒（目標 30 秒）
- 投入: 252 件、要求レート 20/秒、実測 20.9/秒、ロット 3、グループ 6、交互投入 true
- 観測値: `{"poison_attempts_max":5,"blocked_ms_max":150091,"others_processed_during_poison":129,"dlq_depth":9}`
  - 順序: `{"by":"start_ms","messages":243,"lateMessages":0,"lots":18,"lotsOutOfOrder":0,"machinesOutOfOrder":0,"transitions":{"ok":242,"invalid":1}}`
  - 並列度: `{"messages":243,"peakConcurrentProcessing":5,"peakConcurrentGroups":5,"spanSec":305.73,"throughputPerSec":0.79,"endToEndMs":{"p50":251,"p95":148052,"max":295018}}`
  - V4: `{"poisonKeys":["F1-R03#000017","F1-R03#000032"],"attemptsPerKey":{"F1-R03#000017":5,"F1-R03#000032":5},"maxReceiveCount":{"F1-R03#000017":5,"F1-R03#000032":5},"firstPoisonMs":1796317972516,"lastPoisonMs":1796318243604,"blockedMs":{"F1-R03":150091},"othersProcessedDuringPoison":129,"dlqDepth":9}`
<!-- generated:end run:v4-redrive-redrive-r3 -->

**解釈**: DLQ 9 件（中身: F1-R03 seq 17 TEMP 9999 (poison)、F1-R03 seq 18 TEMP 159、F1-R03 seq 32 TEMP 9999 (poison)、F1-R03 seq 33 TEMP 162、F1-R03 seq 34 FIRST_CRACK 196、F1-R03 seq 35 TEMP 168、F1-R03 seq 36 TEMP 171、F1-R03 seq 37 TEMP 174、F1-R03 seq 38 SECOND_CRACK 224）。原因を直してリドライブした後、DLQ とキューは空、台帳は 252 件、順序崩れのロット 2、遅れて届いた件数 9。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 181 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

## v2-lambda-i

<!-- generated:start plan:v2-lambda-i -->
条件ごとの集計（v2-lambda-i）

| 条件 | 回数 | late_messages（平均 [最小, 最大]） | lots_out_of_order（平均 [最小, 最大]） | regression（平均 [最小, 最大]） | invalid（平均 [最小, 最大]） | peak_groups（平均 [最小, 最大]） | peak_concurrency（平均 [最小, 最大]） | throughput_per_sec（平均 [最小, 最大]） | 判定 |
|---|---|---|---|---|---|---|---|---|---|
| one-machine | 3 | 245.33 [243, 248] | 30 [30, 30] | 241.33 [236, 244] | 58.33 [53, 67] | 1 [1, 1] | 4 [4, 4] | 5.07 [5.07, 5.08] | 3 回以上 |
<!-- generated:end plan:v2-lambda-i -->

**まとめ・解釈**: 追加検証 I（v2-lambda-b の仮説の確認）。投入 5 件/秒・420 件・Lambda 並列（バッチ 10、MaximumConcurrency 5）はそのままで、焙煎機を 6 台から 1 台（30 ロット）にした。同じ焙煎機のメッセージの間隔は約 1.2 秒から 0.2 秒に縮む。3 回ともロット 30/30 が崩れた（遅れて届いた件数 248 / 245 / 243）。6 台で崩れなかった v2-lambda-b とは焙煎機の台数だけが違い、投入レート・件数・設定は同じ。崩れを決めるのは全体のレートではなく、同じ順序を守りたいメッセージどうしの間隔で、間隔が処理時間（p50 約 120ms）に近いと並列の処理で追い越しが起きる、という仮説を支持する。

**残る交絡**: 焙煎機 1 台では、ロットの数（30）とロットあたりの件数は v2-lambda-b と同じだが、同じ焙煎機の連番が長く続く。同時処理のピークは 4（v2-lambda-b は 3）。CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）

### v2-lambda-i-one-machine-r1

<!-- generated:start run:v2-lambda-i-one-machine-r1 -->
- 目的: 投入 5 件/秒のまま焙煎機を 1 台にして、同じ焙煎機のメッセージの間隔を 1.2 秒から 0.2 秒に縮めると、Lambda 並列で順序が崩れるかを見る（v2-lambda-b の仮説の確認）
- 条件: 条件 `one-machine` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":30,"groups":1,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"焙煎機 1 台、投入 5 件/秒（同じ焙煎機の間隔 0.2 秒）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 23016.8 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.05/秒、ロット 30、グループ 1、交互投入 true
- 観測値: `{"late_messages":248,"lots_out_of_order":30,"regression":244,"invalid":55,"peak_groups":1,"peak_concurrency":4,"throughput_per_sec":5.08}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":248,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":1,"transitions":{"ok":121,"regression":244,"invalid":55}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":4,"peakConcurrentGroups":1,"spanSec":82.74,"throughputPerSec":5.08,"endToEndMs":{"p50":119,"p95":279,"max":1261}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":336,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-i-one-machine-r1 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 248、同時処理のピーク 4、スループット 5.08 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 23017 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-i-one-machine-r2

<!-- generated:start run:v2-lambda-i-one-machine-r2 -->
- 目的: 投入 5 件/秒のまま焙煎機を 1 台にして、同じ焙煎機のメッセージの間隔を 1.2 秒から 0.2 秒に縮めると、Lambda 並列で順序が崩れるかを見る（v2-lambda-b の仮説の確認）
- 条件: 条件 `one-machine` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":30,"groups":1,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"焙煎機 1 台、投入 5 件/秒（同じ焙煎機の間隔 0.2 秒）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 308.1 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.05/秒、ロット 30、グループ 1、交互投入 true
- 観測値: `{"late_messages":245,"lots_out_of_order":30,"regression":236,"invalid":67,"peak_groups":1,"peak_concurrency":4,"throughput_per_sec":5.07}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":245,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":1,"transitions":{"ok":117,"regression":236,"invalid":67}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":4,"peakConcurrentGroups":1,"spanSec":82.81,"throughputPerSec":5.07,"endToEndMs":{"p50":126,"p95":288,"max":1068}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":323,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-i-one-machine-r2 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 245、同時処理のピーク 4、スループット 5.07 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 308 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。

### v2-lambda-i-one-machine-r3

<!-- generated:start run:v2-lambda-i-one-machine-r3 -->
- 目的: 投入 5 件/秒のまま焙煎機を 1 台にして、同じ焙煎機のメッセージの間隔を 1.2 秒から 0.2 秒に縮めると、Lambda 並列で順序が崩れるかを見る（v2-lambda-b の仮説の確認）
- 条件: 条件 `one-machine` / 読み手 `lambda-esm` / キュー `sqsrp-v2-roast-std`
  - 設定値: `{"lots":30,"groups":1,"rate":5,"interleave":true,"idle_before_sec":30,"max_concurrency":5,"batch":10,"note":"焙煎機 1 台、投入 5 件/秒（同じ焙煎機の間隔 0.2 秒）","env":{"DELAY_BASE_SEC":"20","SPIKE_PROB":"0.03","SPIKE_EXTRA_SEC":"20","IDEMPOTENCY":"off","PROCESS_DELAY_MS":"0","POISON_ENABLED":"true","POISON_THRESHOLD_C":"300"}}`
  - 実機の設定（実測）: `{"queue":"sqsrp-v2-roast-std","queue_visibility_sec":60,"function":"sqsrp-v2-esm","function_timeout_sec":30,"env":{"POISON_ENABLED":"true","PROCESS_DELAY_MS":"0","SPIKE_PROB":"0.03","IDEMPOTENCY":"off","REPORT_BATCH_ITEM_FAILURES":"true","SPIKE_EXTRA_SEC":"20","DELAY_BASE_SEC":"20","POISON_THRESHOLD_C":"300"},"esm":[{"state":"Enabled","batch":10,"max_concurrency":5,"report_batch_item_failures":true}]}`
- 空き時間: 実測 290.1 秒（目標 30 秒）
- 投入: 420 件、要求レート 5/秒、実測 5.05/秒、ロット 30、グループ 1、交互投入 true
- 観測値: `{"late_messages":243,"lots_out_of_order":30,"regression":244,"invalid":53,"peak_groups":1,"peak_concurrency":4,"throughput_per_sec":5.07}`
  - 順序: `{"by":"start_ms","messages":420,"lateMessages":243,"lots":30,"lotsOutOfOrder":30,"machinesOutOfOrder":1,"transitions":{"regression":244,"invalid":53,"ok":123}}`
  - 並列度: `{"messages":420,"peakConcurrentProcessing":4,"peakConcurrentGroups":1,"spanSec":82.82,"throughputPerSec":5.07,"endToEndMs":{"p50":118,"p95":321,"max":1141}}`
  - CloudWatch: `{"sqs_NumberOfMessagesReceived":420,"sqs_NumberOfMessagesSent":420,"sqsrp-v2-esm_Invocations":334,"sqsrp-v2-esm_Errors":0}`
<!-- generated:end run:v2-lambda-i-one-machine-r3 -->

**解釈**: 順序崩れのロット 30/30、遅れて届いた件数 243、同時処理のピーク 4、スループット 5.07 件/秒。計画全体の解釈は上の「まとめ・解釈」を参照。

**残る交絡**: 空き時間は実測 290 秒。実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る。
