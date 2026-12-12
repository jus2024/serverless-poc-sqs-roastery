# 手動での確認手順（V1〜V4 を 1 パターンずつ）

`campaign` や `trial` を使わずに、各検証を 1 パターンずつ手で流して、挙動を自分の目で確かめるための手順です。
本番の試行（3 回以上・交互・空き時間の記録）の代わりではなく、記事に書いた現象を短時間で再現して見るためのものです。

| 検証 | 確かめるパターン | 期待する結果 | かかる時間の目安 |
|---|---|---|---|
| V1 可視性タイムアウト | Lambda ESM、可視性 30 秒、関数タイムアウト 60 秒、冪等化なし | 処理が 40 秒に延びたメッセージが、30 秒後にもう一度受信されて二重記録になる | 約 5 分 |
| V2 標準キューの順序 | 自前ワーカー 1 本、送信が終わってから起動（たまった状態から受信） | 並列なしでも、ほとんどのロットで順番が入れ替わる | 約 5 分 |
| V3 FIFO キュー | Lambda ESM、焙煎機 6 台（メッセージグループ 6） | 順序崩れ 0、同時処理のピーク 6 | 約 3 分 |
| V4 DLQ | FIFO キュー + DLQ、部分的なバッチレスポンスあり、F1-R03 にポイズンメッセージ | F1-R03 だけ約 150 秒止まり、DLQ に 9 件。リドライブで全件処理されるが順番は崩れる | 約 10 分 |

## 準備

### 前提

- このリポジトリを clone し、`npm ci` を済ませている
- スタック `SqsRoasteryPocStack` が us-west-2 にデプロイ済み（リージョンは `src/core/region.ts` で固定）
- AWS の認証は、`docs/iam/operator-policy.json` の権限を持つプロファイルかインスタンスロール
- `campaign` や `scripts/*.sh` が動いていない（同じキューを触るので、並行して流さない）

### 最初の状態確認

```bash
npm run ops -- status
```

次の 4 点を確かめます。1 つでも違えば、手順を始めずに原因を調べます。

- `== functions / event source mappings` の ESM がすべて `Disabled`
- `== pipes` がすべて `current=STOPPED`
- `== queues` の visible / in-flight がすべて 0
- 最後の行が `no reader conflicts`

### 共通のルール

- **run_id は毎回新しくする。** 同じ run_id は台帳（ledger テーブル）に残っていて、集計が混ざります。この文書では `manual-v1-1` のように `manual-` を付けます。2 回目は `manual-v1-2` にします
- **パターンとパターンの間は 90 秒以上空ける。** ESM や Pipe は `Disabled` / `STOPPED` になったあとも、10 秒ほどメッセージを受け取ることがあります（本番の試行で確認済み）
- **集計は `--save` を付けずに見る。** `--save` を付けると `docs/poc/data/` に JSON が書かれ、本番の記録と混ざります
- **`ops purge` と `ops redrive` は確認を聞いてくる。** 中身を確かめてから `y` で答えます（`--yes` で省略もできます）
- 確かめたことは、末尾の「記録欄」に書いておきます

### ログの見方（CloudWatch Logs Insights）

Lambda のワーカーは 1 件ごとに構造化 JSON のログを出します。主なイベントは次の 3 つです。

| event | 出るとき | 主なフィールド |
|---|---|---|
| `process_start` | 処理を始めたとき | `business_key`、`receive_count`（SQS の受信回数）、`machine_id`、`seq` |
| `process_end` | 処理が終わったとき | `duration_ms`、`written`（台帳に書いたか） |
| `poison_failed` | ポイズンメッセージで例外を投げたとき | `temp_c`、`receive_count` |

コンソールの CloudWatch → Logs Insights で、リージョン us-west-2、ロググループ `/aws/lambda/<関数名>` を選び、各パターンのクエリを流します。自前ワーカーのログは、ターミナルの標準出力に同じ形式で出ます。

## V1 可視性タイムアウト

### 確かめること

- Lambda の ESM は、関数タイムアウトが可視性タイムアウトより長いと、有効化のときにエラーになる（作成時・更新時の検証）
- ところが、有効化したあとに関数タイムアウトだけを上げると、検証は働かない
- その状態で処理が可視性を超えると、同じメッセージが 2 回処理され、どちらもエラーにならない

### 手順

1. 環境変数を設定します。本番より遅延の確率を上げ（3% → 15%）、短い時間で遅延が数件出るようにします。

   ```bash
   npm run ops -- set-env sqsrp-v1-esm DELAY_BASE_SEC=20 SPIKE_EXTRA_SEC=20 SPIKE_PROB=0.15 IDEMPOTENCY=off PROCESS_DELAY_MS=0 POISON_ENABLED=true POISON_THRESHOLD_C=300
   npm run ops -- set-report sqsrp-v1-esm off --queue sqsrp-v1-inspect
   npm run ops -- set-visibility sqsrp-v1-inspect 30
   ```

2. **（確認ポイント 1）** 関数タイムアウトを 60 秒にしてから ESM を有効化し、エラーになることを確かめます。

   ```bash
   npm run ops -- set-timeout sqsrp-v1-esm 60
   npm run ops -- esm enable sqsrp-v1-esm --queue sqsrp-v1-inspect
   ```

   - 期待: 有効化がエラーになる（関数タイムアウトが可視性タイムアウトを超えている、という内容）
   - エラーの文面を記録欄に写します
   - エラーにならずに有効化できた場合は、それ自体が記事の前提と違う発見なので、記録してから `esm disable` で戻し、手順 3 に進みます

3. 正しい順番で「壊れた構成」を作ります。関数タイムアウトを 30 秒に下げて有効化し、そのあとで 60 秒に上げます。

   ```bash
   npm run ops -- set-timeout sqsrp-v1-esm 30
   npm run ops -- esm enable sqsrp-v1-esm --queue sqsrp-v1-inspect
   npm run ops -- set-timeout sqsrp-v1-esm 60
   npm run ops -- status
   ```

   - **（確認ポイント 2）** `status` で `sqsrp-v1-esm timeout=60s`、`sqsrp-v1-inspect vis=30s`、ESM `Enabled` になっている。60 秒への変更はエラーにならない

4. 可視性の変更が反映されるのを待ってから送ります（`SetQueueAttributes` の反映には最大 60 秒ほどかかります）。

   ```bash
   sleep 90
   npm run seed -- --scenario v1 --queue sqsrp-v1-inspect --run-id manual-v1-1 --reader lambda-esm --count 40 --rate 1 --note manual/v1
   ```

5. キューが空になるまで待ちます。遅延したメッセージは 30 秒後に再受信され、2 回目も最大 40 秒かかるので、送信が終わってから 2 分ほど見ます。

   ```bash
   npm run ops -- status   # sqsrp-v1-inspect の visible / in-flight が 0 になるまで、何度か繰り返す
   ```

6. 集計します。

   ```bash
   npm run analyze -- --run-id manual-v1-1 --no-metrics
   ```

7. 3 分ほど待ってから、CloudWatch のメトリクスも含めて集計します（メトリクスは 1〜3 分遅れて届くため）。

   ```bash
   npm run analyze -- --run-id manual-v1-1
   ```

8. 後片付けです。

   ```bash
   npm run ops -- esm disable sqsrp-v1-esm --queue sqsrp-v1-inspect
   npm run ops -- purge sqsrp-v1-inspect
   npm run ops -- set-env sqsrp-v1-esm SPIKE_PROB=0.03
   ```

### 確認ポイント

| # | 見る場所 | 期待 |
|---|---|---|
| 1 | 手順 2 の `esm enable` | エラーになる |
| 2 | 手順 3 の `status` | timeout=60s、vis=30s、ESM Enabled のまま |
| 3 | 手順 6 の `v1` の行 | `duplicateRecords` が 1 以上。`receiveCountDistribution` に `"2"` がある。`missing` は 0 |
| 4 | 手順 6 の `v1` の行 | `durationMs.max` が約 40,000（遅延が出ている）。遅延した件数と `duplicateRecords` が一致するかは、下の Logs Insights で 1 件ずつ確かめる |
| 5 | Logs Insights（下のクエリ） | 2 回目の `process_start`（`receive_count` = 2）が、1 回目の開始から約 30 秒後に出ている。1 回目の `duration_ms` は約 40,000 |
| 6 | 手順 7 の CloudWatch の行 | `sqsrp-v1-esm_Errors` が 0（二重処理はエラーにならない） |

Logs Insights（ロググループ `/aws/lambda/sqsrp-v1-esm`）:

```sql
fields @timestamp, business_key, event, receive_count, duration_ms
| filter run_id = "manual-v1-1" and (event = "process_start" or event = "process_end")
| sort business_key asc, @timestamp asc
```

`business_key` ごとに並ぶので、`process_start` が 2 回あるロットを探します。そのロットの 1 回目が 40 秒かかっていて、2 回目が 30 秒後に始まっていれば、可視性切れによる二重処理です。

### 余裕があれば

- 手順 1 の `IDEMPOTENCY=off` を `on` にして同じ手順を流します（run_id は `manual-v1-2`）。`duplicateRecords` は 0 になるが、Logs Insights では `process_start` が 2 回出ている（2 回目は `written` が false）ことを確かめます。冪等化で防げるのは二重「記録」で、二重の処理そのものは起きていることが見えます

## V2 標準キューの順序

### 確かめること

- 標準キューから 1 本のワーカーが 1 件ずつ受信しても（並列なし）、キューにメッセージがたまった状態から読むと、焙煎機ごとの順番が入れ替わる

### 手順

1. 先にすべて送ります。焙煎機 6 台 × 2 ロット = 168 件を、焙煎機を交互に混ぜて送ります。ワーカーはまだ動かしません。

   ```bash
   npm run seed -- --scenario v2 --queue sqsrp-v2-roast-std --run-id manual-v2-1 --reader self-worker --lots 2 --groups 6 --rate 25 --interleave --note manual/v2
   ```

   - 送信のログの最後に `sent 168 in ... s (actual ...)` と出ます

2. **（確認ポイント 1）** キューにたまっていることを確かめます。

   ```bash
   npm run ops -- status   # sqsrp-v2-roast-std の visible が 168 前後
   ```

3. 自前ワーカーを 1 本だけ起動します。1 件ずつ受信して処理し、20 秒メッセージが来なければ自分で終わります。

   ```bash
   npm run worker -- --queue sqsrp-v2-roast-std --visibility 60 --batch 1 --idle-exit 20
   ```

   - 1 件ずつ `process_start` / `process_end` が出ます。`machine_id` と `seq` の並びを眺めると、同じ焙煎機の `seq` が前後しているのが見えます
   - 約 1.7 件/秒なので、2 分ほどで終わります

4. 集計します。

   ```bash
   npm run analyze -- --run-id manual-v2-1 --no-metrics
   ```

5. 後片付けです（ワーカーは自分で終わっているので、キューが空なら purge は不要です）。

   ```bash
   npm run ops -- status
   ```

### 確認ポイント

| # | 見る場所 | 期待 |
|---|---|---|
| 1 | 手順 2 の `status` | 送った件数がほぼそのまま visible にたまっている |
| 2 | 手順 4 の `readers_seen` の行 | `["self-worker"]` だけ（ほかのコンシューマーが混ざっていない） |
| 3 | 手順 4 の `parallelism` の行 | `peakConcurrentProcessing` が 1（並列なし） |
| 4 | 手順 4 の `order` の行 | `lotsOutOfOrder` が `lots`（12）に近い。`lateMessages` が数十件以上 |
| 5 | 手順 4 の `order` の行 | `transitions.regression` が 1 以上（「2ハゼのあとに1ハゼ」のような、状態の巻き戻り） |

`order` の行の数え方は次のとおりです。

- `lateMessages`: 同じ焙煎機で、自分より連番が後のメッセージが先に処理されていたメッセージの件数
- `lotsOutOfOrder`: 遅れて届いたメッセージを 1 件でも含むロットの数
- `transitions`: ロットの状態の変わり方。`ok` は正しい順、`regression` は巻き戻り、`invalid` はありえない遷移（排出のあとに温度が来た、など）

### 余裕があれば（たまっていない場合との比較）

ワーカーを先に起動してから、処理能力（約 1.7 件/秒）より遅い 1 件/秒で送ります。ターミナルを 2 つ使います。

```bash
# ターミナル A（先に起動）
npm run worker -- --queue sqsrp-v2-roast-std --visibility 60 --batch 1 --idle-exit 60
# ターミナル B（A が受信待ちになってから）
npm run seed -- --scenario v2 --queue sqsrp-v2-roast-std --run-id manual-v2-2 --reader self-worker --lots 2 --groups 6 --rate 1 --interleave --note manual/v2-live
npm run analyze -- --run-id manual-v2-2 --no-metrics
```

本番の試行では 4 回とも `lotsOutOfOrder` が 0 でした。同じ標準キュー・同じワーカー 1 本でも、たまっているかどうかで結果が変わることを確かめます（順序が保証されるわけではありません）。

## V3 FIFO キュー

### 確かめること

- FIFO キューは、メッセージグループ（`MessageGroupId` = 焙煎機 ID）の中の順番を守る
- 違うグループどうしは並列に処理され、同時処理の数はグループの数で頭打ちになる

### 手順

1. 環境変数と ESM を設定します。1 件の処理に 100ms かかるようにして、並列の様子を見えやすくします。

   ```bash
   npm run ops -- set-env sqsrp-fifo-esm PROCESS_DELAY_MS=100 POISON_ENABLED=true POISON_THRESHOLD_C=300 IDEMPOTENCY=off
   npm run ops -- set-report sqsrp-fifo-esm on --queue sqsrp-v3-roast.fifo
   npm run ops -- esm enable sqsrp-fifo-esm --queue sqsrp-v3-roast.fifo
   npm run ops -- status
   ```

   - **（確認ポイント 1）** `sqsrp-v3-roast.fifo` の ESM が `Enabled`。`sqsrp-v3-roast-ht.fifo` の ESM は `Disabled` のまま（同じ関数につながっている）

2. 焙煎機 6 台 × 3 ロット = 252 件を送ります。

   ```bash
   npm run seed -- --scenario v3 --queue sqsrp-v3-roast.fifo --run-id manual-v3-1 --reader lambda-esm --lots 3 --groups 6 --rate 50 --interleave --note manual/v3
   ```

3. キューが空になるまで待ち（数十秒）、集計します。

   ```bash
   npm run ops -- status
   npm run analyze -- --run-id manual-v3-1 --no-metrics
   ```

4. 後片付けです。

   ```bash
   npm run ops -- esm disable sqsrp-fifo-esm --queue sqsrp-v3-roast.fifo
   npm run ops -- status
   ```

### 確認ポイント

| # | 見る場所 | 期待 |
|---|---|---|
| 1 | 手順 1 の `status` | 対象の ESM だけ Enabled |
| 2 | 手順 3 の `order` の行 | `lotsOutOfOrder` が 0、`lateMessages` が 0、`transitions` が `ok` だけ |
| 3 | 手順 3 の `parallelism` の行 | `peakConcurrentProcessing` が 6、`peakConcurrentGroups` が 6（グループ数と同じ） |
| 4 | 手順 3 の `parallelism` の行 | `throughputPerSec` が 30〜40 件/秒前後（1 グループなら約 8 件/秒） |

### 余裕があれば

- `--groups 1 --lots 18`（同じ 252 件を焙煎機 1 台で）にすると、`peakConcurrentProcessing` が 1 になり、スループットが約 8 件/秒に落ちます。並列度を決めるのが設定ではなくグループの数であることが見えます（run_id は `manual-v3-2`）

## V4 DLQ

### 確かめること

- FIFO キューでは、ポイズンメッセージが DLQ に移るまで、同じグループ（焙煎機）の後続だけが止まり、ほかのグループは動き続ける
- 止まる時間は、可視性 30 秒 × `maxReceiveCount` 5 回 ≒ 150 秒
- DLQ には、ポイズンメッセージの後ろにあった同じ焙煎機の正常なメッセージも入る
- 原因を直してリドライブすると全件処理されるが、戻したメッセージは後のロットより後に処理され、順番が崩れる

### 手順

1. 設定します。

   ```bash
   npm run ops -- set-env sqsrp-fifo-esm PROCESS_DELAY_MS=50 POISON_ENABLED=true POISON_THRESHOLD_C=300 IDEMPOTENCY=off
   npm run ops -- set-report sqsrp-fifo-esm on --queue sqsrp-v3-roast.fifo
   npm run ops -- set-visibility sqsrp-v3-roast.fifo 30
   npm run ops -- esm enable sqsrp-fifo-esm --queue sqsrp-v3-roast.fifo
   npm run ops -- status
   ```

   - **（確認ポイント 1）** `sqsrp-v3-roast.fifo` が `vis=30s maxReceive=5`、`sqsrp-v3-roast-dlq.fifo` が 0 件

2. 焙煎機 6 台 × 3 ロット = 252 件を送ります。F1-R03 の温度ログ 10 件に 1 件が 9999℃（ポイズンメッセージ）になり、2 件入ります。

   ```bash
   sleep 90
   npm run seed -- --scenario v4 --queue sqsrp-v3-roast.fifo --run-id manual-v4-1 --reader lambda-esm --lots 3 --groups 6 --rate 20 --interleave --poison-machine F1-R03 --poison-rate 0.1 --note manual/v4
   ```

3. **（確認ポイント 2）** 送信が終わってから 30 秒おきに `status` を見ます。

   ```bash
   npm run ops -- status
   ```

   - 最初の数十秒で大半が処理され、`sqsrp-v3-roast.fifo` に F1-R03 の分（十数件）だけが残る
   - 約 2 分半のあいだ減らず、そのあと DLQ（`sqsrp-v3-roast-dlq.fifo`）が増えて、元のキューが 0 になる

4. 集計します。**リドライブの前に**取ります（`dlqDepth` は集計したときの DLQ の件数です）。

   ```bash
   npm run analyze -- --run-id manual-v4-1 --no-metrics
   ```

5. **（確認ポイント 3）** DLQ の中身を見ます。コンソールの SQS → `sqsrp-v3-roast-dlq.fifo` → 「メッセージを送受信」→「メッセージをポーリング」で、本文の `seq`・`event_type`・`temp_c` を見ます。

   - DLQ も FIFO キューなので、1 回のポーリングで同じグループのメッセージがロックされ、全部は見えないことがあります。30 秒待ってもう一度ポーリングします
   - ポーリングすると受信回数が増えますが、DLQ にはリドライブポリシーがないので、DLQ から先に移ることはありません

6. 原因を直してから（ポイズンメッセージの判定を止めてから）、リドライブします。

   ```bash
   npm run ops -- set-env sqsrp-fifo-esm POISON_ENABLED=false
   npm run ops -- redrive sqsrp-v3-roast-dlq.fifo
   npm run ops -- status   # 両方のキューが 0 になるまで繰り返す
   ```

   - `ops redrive` の出力の `moved=0/9` は、完了の時点でカウンタが更新されていないだけのことがあります。成功は、DLQ が 0 になったことと、次の集計の件数で確かめます

7. リドライブのあとにもう一度集計します。

   ```bash
   npm run analyze -- --run-id manual-v4-1 --no-metrics
   ```

8. 後片付けです。**`POISON_ENABLED` を必ず元に戻します。**

   ```bash
   npm run ops -- esm disable sqsrp-fifo-esm --queue sqsrp-v3-roast.fifo
   npm run ops -- set-env sqsrp-fifo-esm POISON_ENABLED=true
   npm run ops -- status
   ```

### 確認ポイント

| # | 見る場所 | 期待 |
|---|---|---|
| 1 | 手順 1 の `status` | vis=30s、maxReceive=5、DLQ 0 件 |
| 2 | 手順 3 の `status` | F1-R03 の分だけが約 150 秒残り、そのあと DLQ に移る |
| 3 | 手順 4 の `v4` の行 | `attemptsPerKey` が 5 / 5、`blockedMs.F1-R03` が約 150,000、`othersProcessedDuringPoison` が 120〜130、`dlqDepth` が 9 |
| 4 | 手順 4 の `ledger_records` | 243（送信 252 − DLQ 9） |
| 5 | 手順 5 の DLQ の中身 | ポイズンメッセージ 2 件（seq 17・32、temp_c 9999）と、その後ろの F1-R03 の正常なメッセージ（seq 18、33〜38） |
| 6 | 手順 7 の集計 | `ledger_records` が 252、`order.lotsOutOfOrder` が 2（戻したメッセージが後のロットより後に処理された） |
| 7 | Logs Insights（下のクエリ） | `poison_failed` が 2 件 × 5 回。同じ `business_key` の間隔が約 30 秒 |

Logs Insights（ロググループ `/aws/lambda/sqsrp-fifo-esm`）:

```sql
fields @timestamp, business_key, receive_count, temp_c
| filter run_id = "manual-v4-1" and event = "poison_failed"
| sort business_key asc, @timestamp asc
```

### 余裕があれば

- 手順 1 の `set-report` を `off` にして流します（run_id は `manual-v4-2`）。DLQ が 13 件前後に増え、中身にポイズンメッセージより**前**のメッセージ（投入・予熱など）も入ること、`ledger_records` が送信数より多くなる（二重記録）ことを確かめます

## 終わったあとの確認

```bash
npm run ops -- status
```

最初の状態確認と同じ 4 点（ESM がすべて Disabled、Pipe がすべて STOPPED、キューがすべて 0、`no reader conflicts`）に戻っていることを確かめます。
`sqsrp-fifo-esm` の `POISON_ENABLED=true` と、`sqsrp-v1-esm` の `SPIKE_PROB=0.03` も確かめます。次の本番の試行は、試行ごとに環境変数を書き直すので、ほかの値が残っていても問題ありません。

## 記録欄

| 検証 | 日時 | run_id | 確認ポイントの結果 | 気づいたこと |
|---|---|---|---|---|
| V1 | 2026-12-08 | manual-v1-1 | 1: 期待と違う（`esm enable` がエラーにならなかった）。2: OK。3: OK（`duplicateRecords` 9、`receiveCountDistribution` が `{"1":40,"2":9}`、`missing` 0）。4: OK（`durationMs.max` 40,035）。5: OK（`LOT#2026-12-08-005` の 2 回目の `process_start` が 1 回目の約 29.7 秒後、`duration_ms` は 40,023 と 40,020）。6: OK（`Errors` 0、`Invocations` 49） | 手順 2 で、関数タイムアウト 60 秒・可視性 30 秒のまま ESM を有効化してもエラーにならなかった（`set-timeout` の出力は `the ESM is not re-validated by this call`）。既存 ESM の Disabled → Enabled では検証が働かない可能性がある。原因は未確認で、新規作成時の挙動は未検証。005 の 1 回目と 2 回目は約 10 秒、同時に処理されていた。遅延は 40 件中 9 件（期待値は 6 件）。台帳の画面は 50 件で、`ledger_records` の 49 より 1 件多い |
| V2 | （要記入） | manual-v2-1 | 1: 未記録。2: OK（`readers_seen` が `["self-worker"]`）。3: OK（`peakConcurrentProcessing` 1）。4: OK（`lotsOutOfOrder` 12 / 12、`lateMessages` 115）。5: OK（`regression` 115） | 並列なしでも全ロット・全焙煎機で順番が崩れた。`invalid` が 27 件あり、巻き戻りだけでなくありえない遷移も出た。欠落・二重はなし（`ledger_records` 168、`duplicates` 0）。`throughputPerSec` は 1.21 で、目安の約 1.7 より遅い |
| V3 | （要記入） | manual-v3-1 | 1: 未記録。2: OK（`lotsOutOfOrder` 0、`lateMessages` 0、`transitions` は `ok` 252 のみ）。3: OK（`peakConcurrentProcessing` 6、`peakConcurrentGroups` 6）。4: 目安より少し低い（`throughputPerSec` 27.66、目安は 30〜40） | `spanSec` が 9.11 秒と短く、立ち上がりの影響を受けた可能性がある（未確認）。1 グループの約 8 件/秒の 3 倍以上。`endToEndMs.max` は 5,501 ms |
| V4 | 2026-12-10 | manual-v4-1 | 1: 未記録。2: OK。3: ほぼ OK（`attemptsPerKey` 5 / 5、`blockedMs.F1-R03` 150,069、`dlqDepth` 9。`othersProcessedDuringPoison` は 132 で、目安の 120〜130 を少し超えた）。4: OK（243）。5: 概ね OK（DLQ に 9 件あることをコンソールで確認、受信数は 6〜7。本文は未確認。戻した 9 件の `seq` 17、18、32〜38 と `temp_c` 9999 は DynamoDB で確認）。6: OK（`ledger_records` 252、`lotsOutOfOrder` 2、`lateMessages` 9、`regression` 9）。7: OK（`poison_failed` が `F1-R03#000017` と `F1-R03#000032` で 5 回ずつ、間隔は約 30 秒、`temp_c` は 9999） | 戻した 9 件は `seq` 17、18、32〜38。`end_ms` では、`seq` 39〜42（約 150 秒後）よりさらに約 355 秒後に処理された。9 件は同じ `env_id` で処理され、ポイズンメッセージ（17・32）の `temp_c` は 9999 のまま。リドライブ前から `invalid` が 1 件ある（原因は未調査）。「約 150 秒」はポイズンメッセージ 1 件あたりの時間で、17 と 32 は同じグループで順に失敗したため、F1-R03 は合計で約 270 秒（06:31:03〜06:35:34）止まった。F1-R03 の 6 台中 1 台だけが崩れ、ほかの 5 グループは動き続けた（`peakConcurrentGroups` 5） |

## 追加検証: ESM の作成時と有効化時の検証（V1 手順 2 の切り分け）

V1 の手順 2 で、関数タイムアウト 60 秒・可視性 30 秒の ESM を有効化してもエラーにならなかったため、AWS CLI で別のリソースを作って切り分けた（2026-12-10、us-west-2）。
検証用の関数・キュー・IAM ロール（名前はすべて `sqsrp-esmcheck-` 始まり）を作り、終わったあとに全部削除した。既存のスタックには触れていない。

| # | 操作 | 関数タイムアウト | 可視性 | 結果 |
|---|---|---|---|---|
| A | `create-event-source-mapping`（新規作成） | 60 秒 | 30 秒 | エラー。`InvalidParameterValueException: Queue visibility timeout: 30 seconds is less than Function timeout: 60 seconds` |
| B | 新規作成 | 30 秒 | 30 秒 | 成功 |
| C | 新規作成 | 60 秒 | 90 秒 | 成功 |
| D | B の ESM を `--no-enabled` で無効化 → 関数タイムアウトを 60 秒に更新 → `--enabled` で有効化 | 60 秒 | 30 秒 | エラーなし。Enabled になった |

分かったこと:

- 検証が働くのは ESM の新規作成のときで、可視性タイムアウトが関数タイムアウトより短いと拒否される（A）。
- 既存の ESM を無効化 → 有効化する経路（D）と、有効化後に関数タイムアウトだけを上げる経路では検証が働かない。V1 の手順 2 で、エラーにならなかった理由はこれと考えられる。
- `ops` の `set-timeout` が出す `the ESM is not re-validated by this call` は、この挙動と合っている。

注意:

- 検証用のロールには `AWSLambdaSQSQueueExecutionRole` を付けたので、A のエラーは権限不足ではなく、タイムアウトの検証によるもの。
- 検証した関数は何もしないコードで、メッセージは送っていない。
- 検証したのは ESM の作成（A〜C）と、無効化 → 有効化（D）。`update-event-source-mapping` で、ほかの項目を変えたときの挙動は未検証。

### コンソールでの再現

同じ組み合わせ（関数タイムアウト 60 秒、可視性 30 秒）で、コンソールからも ESM の新規作成を試した。どちらの経路でも、CLI と同じ文面でエラーになり、ESM は作られなかった。

| 経路 | 画面 | エラーの表示 |
|---|---|---|
| Lambda から | 関数 → 設定 → トリガー → トリガーを追加 → SQS | `trigger の作成中にエラーが発生しました: Queue visibility timeout: 30 seconds is less than Function timeout: 60 seconds` |
| SQS から | キュー → Lambda トリガー → Lambda トリガーを設定 | `キューのトリガーを設定できませんでした。エラーコード: InvalidParameterValueException. エラーメッセージ: Queue visibility timeout: 30 seconds is less than Function timeout: 60 seconds` |

- エラーを返しているのは Lambda の `CreateEventSourceMapping` API で、SQS 側ではない。SQS のコンソールから設定した場合も、Lambda の API のエラーがそのまま表示される。
- 検証用のリソースは、確認後にすべて削除した。

### コンソールでの有効化（既存 ESM）

関数タイムアウト 60 秒・可視性 30 秒の状態で、Disabled の既存 ESM をコンソールから有効化した（Lambda → 関数 → 設定 → トリガー）。エラーにならず、`変更を保存しました。` と表示され、state が Enabled になった。

- 準備の手順は次のとおり。関数タイムアウト 30 秒で ESM を作成 → AWS CLI で無効化 → 関数タイムアウトを 60 秒に更新。
- CLI での有効化（D）と同じ結果で、コンソールからの有効化でも検証は働かない。
- ESM の新規作成だけが、関数タイムアウトと可視性タイムアウトを検証する。
- 検証用のリソースは、確認後にすべて削除した。
