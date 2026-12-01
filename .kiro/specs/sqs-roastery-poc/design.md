# 技術設計: SQS 機能確認 PoC（Kiro Roasters 焙煎工場）

要件は `requirements.md`（R1〜R9）。この文書は、その実現方法を決める。

## 1. 全体構成

```text
[seed CLI(ローカル)] ──SendMessage──▶ [SQS キュー群] ──▶ 読み手 ──▶ [DynamoDB 台帳]
                                         │ maxReceiveCount=5            ▲
                                         ▼                              │
                                       [DLQ] ──redrive(ops)──▶ 元キュー  │
読み手 = ① Lambda(ESM) ② EventBridge Pipes→Lambda ③ 自前ワーカー(worker CLI, ローカル) ────┘
観測 = CloudWatch Logs(構造化 JSON) + Logs Insights 保存クエリ + ダッシュボード + analyze CLI(台帳集計)
```

- 単一スタック `SqsRoasteryPocStack`。検証ごとにコンストラクトを分ける。
- 全リソースに `project=sqs-roastery-poc` タグ（`Tags.of(app)`）。全リソース `RemovalPolicy.DESTROY`。ロググループも保持しない。
- リソース名は固定プレフィックス `sqsrp-`（アカウント ID は含めない）。
- 1 つのキューに対して同時に有効な読み手は 1 つだけにする（ESM・Pipe・自前ワーカーが競合すると観測が汚れるため）。ops CLI の `status` で確認する。

## 2. ディレクトリ構成

```text
bin/app.ts
lib/stack.ts
lib/constructs/{ledger,queues,worker-function,pipes,dashboard,saved-queries}.ts
src/core/      # 型、処理本体、台帳書き込み、冪等、遷移検証、ロガー（Lambda と自前ワーカーで共有）
src/lambda/handler.ts   # ESM・Pipe 両対応のエントリ
src/cli/{seed,worker,ops,analyze,trial,campaign}.ts
plans/*.yaml            # 計画ファイル（試行の定義。アカウント情報は含めない）
docs/poc/data/          # 試行ごとの生データ（JSON）と事実部分の Markdown
test/          # core の単体テストと CDK アサーション（最小限）
docs/poc/verification-results.md
README.md
```

- Lambda は `NodejsFunction`（esbuild）でバンドルし、ランタイムは `NODEJS_22_X`。
- CLI は `tsx` で実行する。AWS SDK v3 を使い、プロファイルは `AWS_PROFILE` で指定する。
- 検証の設定値は CDK の context（`cdk.json` の既定値と `-c`）で渡す。

## 3. キューとリソース

| 論理名 | 種別 | 用途 | 設定の既定値 |
|---|---|---|---|
| `v1-inspect` | 標準 | V1 検査待ち | 可視性 30 秒。DLQ なし |
| `v2-roast-std` | 標準 | V2 工程ログ | 可視性 60 秒。DLQ なし |
| `v3-roast.fifo` + DLQ | FIFO | V3・V4 工程ログ（通常モード） | 可視性 30 秒。maxReceiveCount 5 |
| `v3-roast-ht.fifo` + DLQ | FIFO | V3 高スループットモード | `DeduplicationScope=messageGroup`、`FifoThroughputLimit=perMessageGroupId` |
| `v4-roast-std` + DLQ | 標準 | V4 比較 | 可視性 30 秒。maxReceiveCount 5 |
| `v4-pipe-nodlq.fifo` | FIFO | V4 Pipe（DLQ なし版）のソース | 再処理ポリシーなし。保持期間 1 時間 |

- FIFO の DLQ は FIFO にする。標準キューの DLQ は標準にする。
- 通常 FIFO と高スループット FIFO は、属性の切り替えではなく別キューにする。条件の取り違えを防ぐため。
- DLQ の保持期間は 14 日、元キューは 4 日。
- DLQ の `redriveAllowPolicy` は設定しない（既定で全キューから許可）。

### Lambda 関数

同一コードを、読み手ごとに別関数としてデプロイする。メトリクス（Invocations など）が混ざらないようにするため。

| 関数 | 読み手 | 対象キュー | 初期設定 |
|---|---|---|---|
| `v1-esm` | ESM | `v1-inspect` | タイムアウト 30 秒、ESM 無効、`ReportBatchItemFailures` オン |
| `v1-pipe` | Pipe ターゲット | `v1-inspect` | タイムアウト 60 秒 |
| `v2-esm` | ESM | `v2-roast-std` | タイムアウト 30 秒、`MaximumConcurrency` 5、ESM 無効 |
| `fifo-esm` | ESM | `v3-roast.fifo` と `v3-roast-ht.fifo` | タイムアウト 30 秒、ESM 2 本とも無効 |
| `v4-std-esm` | ESM | `v4-roast-std` | タイムアウト 30 秒、ESM 無効 |
| `v4-pipe` | Pipe ターゲット | `v4-pipe-nodlq.fifo` と `v3-roast.fifo` | タイムアウト 30 秒 |

- メモリは 256MB、アーキテクチャは arm64、ログ保持は 7 日。
- ESM は CDK で `enabled: false` として作る。検証時に `ops enable` で有効化する。
- Pipe は `desiredState: STOPPED` で作る。`ops start-pipe` で開始する。
- V4 の Pipe は 2 本。DLQ なし版（ソース = `v4-pipe-nodlq.fifo`、再処理ポリシーなし）と、ソース DLQ 版（ソース = `v3-roast.fifo`、再処理ポリシーあり）。
- Pipes API の SQS ソースには DLQ 設定がない（CloudFormation の `PipeSourceSqsQueueParameters` は `BatchSize` と `MaximumBatchingWindowInSeconds` のみ。`DeadLetterConfig` は DynamoDB・Kinesis のソースのみ）。このため「Pipe 側に付けた DLQ」は作れない。DLQ なし版が、その場合に毒メッセージがソースで回り続けることの代わりの観測になる。
- `v3-roast.fifo` の読み手は ESM と Pipe の 2 つがあるが、同時に有効にするのはどちらか一方。
- Pipe のロールは、ソースキューの受信・削除・属性取得と、ターゲット関数の `lambda:InvokeFunction` に限定する。

### 台帳テーブル `sqsrp-ledger`（オンデマンド）

| 属性 | 型 | 内容 |
|---|---|---|
| `pk` | S | `run_id`（試行 ID） |
| `sk` | S | 次節の規則 |
| `message_id` | S | SQS のメッセージ ID |
| `business_key` | S | V1 は `lot_id`、V2〜V4 は `machine_id#連番`（連番は 6 桁ゼロ埋め） |
| `sent_at_ms` | N | シーダが設定した送信時刻 |
| `first_receive_ms` | N | `ApproximateFirstReceiveTimestamp` |
| `receive_count` | N | `ApproximateReceiveCount` |
| `start_ms` / `end_ms` | N | 処理開始・終了（読み手側のクロック） |
| `reader_type` | S | `lambda-esm` / `pipe` / `self-worker` / `self-worker-heartbeat` |
| `env_id` | S | Lambda のリクエスト ID、自前ワーカーは `hostname#pid` |
| `idempotency` | S | `on` / `off` |
| `machine_id`, `lot_id`, `seq`, `event_type`, `temp_c` | — | V2〜V4 のみ |
| `prev_seq`, `prev_state`, `transition` | — | V2〜V4。順序崩れの判定結果（`ok` / `regression` / `duplicate` / `invalid`） |
| `receive_order` | N | 自前ワーカーのみ。`ReceiveMessage` で受け取った順の通し番号 |

`sk` の規則
- 冪等キー「なし」: `REC#{business_key}#{message_id}#{env_id}#{end_ms}`。同じ業務キーでも別レコードになる。
- 冪等キー「あり」: `REC#{business_key}`。`attribute_not_exists(sk)` の条件付き `PutItem` で重複を弾く。
- 試行のメタ情報: `META`（シーダが書く。条件、空き時間、投入件数、レート）。
- ロット状態: `STATE#{machine_id}`（V2〜V4 の状態台帳。最後に処理した連番と状態を持つ）。
- 読み手の最終稼働: pk = `READER#{reader_key}`、sk = `LAST`（`reader_key` は読み手とキューの組）。

冪等キー「あり」の書き込みは**処理の最後**に行う。処理の途中で弾かないので、呼び出しの二重（同じ処理を 2 回実行すること）は残り、台帳だけが重複しない。これは R5 の期待と一致する。

## 4. メッセージ形式

本文（JSON、`schema: 1`）

```json
{
  "schema": 1,
  "run_id": "v1-esm-vis30-idem-off-r1",
  "kind": "inspection | roast_log",
  "lot_id": "LOT#2026-05-26-001",
  "machine_id": "F1-R03",
  "seq": 17,
  "event_type": "PREHEAT | CHARGE | TEMP | FIRST_CRACK | SECOND_CRACK | DROP",
  "temp_c": 198.4
}
```

- `kind=inspection` は V1。`lot_id` のみを使う。
- 1 ロットの流れは `PREHEAT → CHARGE → TEMP×N → FIRST_CRACK → TEMP×N → SECOND_CRACK → TEMP×N → DROP`。`seq` は焙煎機ごとに、ロットをまたいで昇順にふる。
- 毒メッセージは `temp_c = 9999`（センサー異常値）。通常の `temp_c` は 20〜250。
- メッセージ属性: `sent_at_ms`（Number）、`run_id`（String）。
- FIFO: `MessageGroupId = machine_id`、`MessageDeduplicationId = {run_id}#{machine_id}#{seq}`。`ContentBasedDeduplication` は使わない。
- 投入順は、ロット内の `seq` 昇順を厳守する。複数ロットは焙煎機を交互にしてもよい（`--interleave` 引数）。

## 5. 読み手の処理

### 5.1 共通処理（`src/core`）

1. 開始時刻を取り、`process_start` を JSON で出力する。
2. 検証別の処理（V1 は `sleep`、V2〜V4 は状態台帳の更新）。
3. 台帳レコードを書く（冪等キーの有無で分岐）。
4. 終了時刻を取り、`process_end` を出力する。
5. `READER#...` の `LAST` を更新する。Lambda は 1 回の呼び出しの最後に 1 回、自前ワーカーはメッセージごとに更新する。

ログのイベント名: `process_start` / `process_end` / `idempotent_skip` / `invalid_transition` / `poison_failed` / `batch_summary`。
共通フィールド: `run_id`、`reader_type`、`env_id`、`message_id`、`business_key`、`receive_count`、`machine_id`。

### 5.2 V1: 外部判定の模擬

- 処理時間 = `DELAY_BASE_SEC`（既定 20）+ 確率 `SPIKE_PROB`（既定 0.03）で `SPIKE_EXTRA_SEC`（既定 20）。
- spike の判定は呼び出しごとに乱数で行う（外部サービスの揺らぎを模す）。再配信されたメッセージも、改めて判定される。
- 予備実験で、数十件に 1 件の二重処理が出る `SPIKE_PROB` と件数を決める（R9-3）。

### 5.3 V2〜V4: 状態台帳の更新

- `UpdateItem`（`STATE#{machine_id}`）で `last_seq` と `last_state` を更新し、`ReturnValues=ALL_OLD` で更新前の値を得る。
- 判定:
  - `regression`: 新しい `seq` が `last_seq` より小さい（遅れて届いた）。
  - `duplicate`: 新しい `seq` が `last_seq` と等しい（再配信）。順序崩れとは区別して数える。
  - `invalid`: 状態遷移が正規の流れ（上記の流れ）に合わない。
  - `ok`: それ以外。
- `regression` のとき、状態は巻き戻さない（`last_seq` は大きい方を保持する条件式）。結果は台帳レコードの `transition` に残す。
- 処理遅延は `PROCESS_DELAY_MS`（既定 0）で与える。V3 の並列度を見やすくするため、200ms 程度を想定。
- 毒メッセージ: `POISON_ENABLED=true` のとき、`temp_c > 300` のメッセージで必ず例外を投げる。`false` にすると正常処理する（リドライブ後に戻すため）。

### 5.4 Lambda ハンドラ

- 入力の形で、ESM（`{Records:[...]}`）と Pipe（レコードの配列）を判別し、`reader_type` を決める。
- `REPORT_BATCH_ITEM_FAILURES=true` のとき、失敗したメッセージだけを `batchItemFailures` で返す。`false` のときは、バッチ内で 1 件でも失敗したら例外を投げてバッチ全体を失敗させる。
- FIFO の場合、失敗したメッセージ以降の、**同じグループの**メッセージもすべて `batchItemFailures` に含める（順序を保つため）。別グループは影響させない。
- ESM 側は `FunctionResponseTypes=[ReportBatchItemFailures]` を、環境変数に合わせて `ops` で切り替える。
  両者が食い違うと危険: 環境変数がオンでも ESM 側が未設定だと、返した `batchItemFailures` が無視され、失敗が成功扱いで削除される。`ops set-report` で両方を同時に切り替え、`status` で食い違いを警告する。
- Pipe のターゲットは `REQUEST_RESPONSE`。Pipe が `batchItemFailures` を解釈するかは、実機で確認する（要検証。結果は記録する）。

### 5.5 自前ワーカー（`worker` CLI）

引数: `--queue`、`--workload v1|roast`、`--visibility`、`--heartbeat <秒>`（0 なら延長なし）、`--idempotency on|off`、`--batch 1..10`、`--run-id`、`--wait-time`、`--idle-exit <秒>`。

- ループは 1 本だけ（並列なし）。`ReceiveMessage` の戻りを、受け取った順に逐次処理する。
- 受け取るたびに `receive_order` を 1 ずつ増やして台帳に残す。SQS 自体の配信順は、この値で見る。
- ハートビートは、処理中に `heartbeat` 秒ごとに `ChangeMessageVisibility` で `visibility` 秒に再設定する。
- 処理成功後に `DeleteMessage`。失敗時は削除せず、可視性切れによる再配信に任せる。

## 6. CLI

### `seed`

引数: `--scenario v1|v2|v3|v4`、`--queue`、`--count`、`--rate`（件/秒）、`--run-id`、`--lots`、`--groups`、`--poison-machine F1-R03`、`--poison-rate`、`--interleave`、`--note`。

- 送信前に、`READER#...` の `LAST` を読んで**空き時間**（現在 − `end_ms`）を表示し、`META` に保存する。読み手が一度も動いていなければ `never` と記録する。
- `--groups N` は、先頭から N 台を使う（1 = `F1-R01`、6 = `F1` の全台、12 = 全台）。
- 送信は `SendMessageBatch`（10 件）。レートは固定間隔のスケジューラで制御し、実測レートも `META` に残す。
- `--count` を小さく指定した予備実験用の `--dry-run` で、送信内容だけを確認できる。

### `ops`

| コマンド | 内容 |
|---|---|
| `status` | キューの深さ・可視性、ESM と Pipe の状態、関数の環境変数・タイムアウトを表示 |
| `set-env <fn> K=V...` | Lambda の環境変数を更新（既存値を取得してマージ） |
| `set-timeout <fn> <秒>` | 関数タイムアウトを更新（V1 の「片方だけ上げる」操作） |
| `set-visibility <queue> <秒>` | `SetQueueAttributes` |
| `esm enable|disable <fn|queue>` / `esm set --batch --max-concurrency` | ESM の切り替え・更新 |
| `pipe start|stop <name>` | Pipe の開始・停止 |
| `pipe create-v1 --visibility <秒>` | V1 の Pipe を SDK で作成し、エラーをそのまま記録（5.6 参照） |
| `purge <queue>` | キューを空にする（60 秒の制限に注意） |
| `redrive <dlq>` | `StartMessageMoveTask`。完了までポーリング |
| `cleanup` | `ops` が作った Pipe を削除（`cdk destroy` の前に実行） |

- リソース名は、スタックの出力（`sqsrp-` 名のみ。アカウント ID を含む ARN は出力しない）と、実行時の `sts get-caller-identity` から組み立てる。
- 破壊的なコマンド（`purge`、`cleanup`）は、対象を表示して確認を求める。

### `analyze`

`--run-id` を指定して台帳を `Query` し、検証別の指標を表で出す。出力は `verification-results.md` に貼りやすい Markdown。

| 検証 | 出力する指標 |
|---|---|
| V1 | 投入件数、台帳件数、二重記録数（件数差）、`receive_count` の分布、空き時間 |
| V2 | 連番が昇順でなかったロット数、`regression` / `invalid` の件数、`receive_order` 基準と `start_ms` 基準の別集計 |
| V3 | グループ内の順序崩れ数、同時処理中グループ数のピーク（`start_ms`〜`end_ms` の区間走査）、スループット（件/秒） |
| V4 | 毒メッセージの受信回数、後続メッセージの停止時間（毒の初回受信〜DLQ 移動後の次の処理開始）、他焙煎機の処理継続（停止中の処理件数） |

- `analyze` は CloudWatch メトリクスも `GetMetricData` で取得し、Invocations / `NumberOfMessagesReceived` / Errors を併記する。
- Logs Insights の保存クエリは、台帳を使えない場面（ログからの再確認）の予備。正本は台帳。

## 7. V1 の「関数タイムアウトだけ上がる」手順

CDK の既定値を、関数タイムアウト 30 秒・可視性 30 秒にする。ESM の作成時検証（関数タイムアウト ≦ 可視性）を通すため。

1. `cdk deploy`（ESM は無効状態）。
2. `ops esm enable v1-esm` を実行し、ESM を有効化する。
3. `ops set-timeout v1-esm 60` で、関数タイムアウトだけを 60 秒に上げる（ESM の再検証は走らない）。
4. 可視性 360 秒の条件は、`ops set-visibility v1-inspect 360` を実行する。

CDK の値と実機がずれる（ドリフトする）ので、手順 3 の後は `cdk deploy` を再実行しない。再実行する場合は、検証条件を `ops status` で再確認する。

## 8. 空き時間と交絡の扱い

- 空き時間は `seed` が自動で記録する。読み手が一度も動いていない場合は `never` とする。
- 台帳の `READER#...` は「読み手が処理を終えた時刻」を表す。ESM のポーラーはキューが空でも動いているので、空き時間は ESM の内部状態と一致しない。この限界は `verification-results.md` の「残る交絡」に明記する。
- 環境変数の更新直後は、Lambda の実行環境が作り直される（コールドスタートが入る）。条件を変えた後は、必ず数件の捨て投入を行い、それは本番の集計から除く（`run_id` を分ける）。
- 各条件 3 回以上、1 回に変える条件は 1 つ。順序による偏りを避けるため、条件の実行順は交互にする（A B A B A B）。
- 試行の記録は、`docs/poc/verification-results.md` に `analyze` の出力を貼って書く。

## 9. 観測

### ダッシュボード `sqsrp-dashboard`

- Lambda: 各関数の Invocations / Errors / ConcurrentExecutions / Duration。
- SQS: 各キューの `NumberOfMessagesReceived` / `ApproximateNumberOfMessagesVisible` / `ApproximateNumberOfMessagesNotVisible`、各 DLQ の `ApproximateNumberOfMessagesVisible`。
- Pipes: namespace `AWS/EventBridge/Pipes`。`Concurrency` は dimension なし。ほかは `PipeName` dimension。

### Logs Insights 保存クエリ（`CfnQueryDefinition`）

クエリ名は `sqsrp/{検証}/{指標}`。`run_id` の行は、コンソールで書き換える。

| クエリ | 内容 |
|---|---|
| `v1/duplicates` | `process_end` を `business_key` で集計し、2 回以上のものを抽出 |
| `v1/receive-count` | `receive_count` の分布 |
| `v1/idempotent-skips` | `idempotent_skip` の件数 |
| `v2/transitions` | `transition` ごとの件数 |
| `v3/group-order` | `machine_id` ごとに `seq` の逆転を抽出 |
| `v3/throughput` | 1 秒ごとの `process_end` 件数 |
| `v4/poison-receives` | `poison_failed` の `receive_count` |
| `v4/throughput-by-machine` | 10 秒ごと・焙煎機ごとの `process_end` 件数 |

## 10. IAM

- Lambda 関数ロール: ログ出力（CDK 標準）、台帳テーブルへの `PutItem` / `UpdateItem` / `GetItem`、`sqs:ReceiveMessage` / `DeleteMessage` / `GetQueueAttributes`（対象キューのみ）。
- Pipe ロール: 3 節のとおり。
- ローカルのプロファイル（README に最小ポリシー例を、アカウント ID はプレースホルダで記載）:
  - SQS: `sqsrp-*` に対する `SendMessage`、`ReceiveMessage`、`DeleteMessage`、`ChangeMessageVisibility`、`GetQueueAttributes`、`SetQueueAttributes`、`PurgeQueue`、`StartMessageMoveTask`、`ListMessageMoveTasks`。
  - DynamoDB: 台帳テーブルへの `PutItem`、`UpdateItem`、`GetItem`、`Query`。
  - Lambda: `sqsrp-*` 関数への `GetFunctionConfiguration`、`UpdateFunctionConfiguration`、ESM の `Get` / `Update` / `List`。
  - Pipes: `StartPipe`、`StopPipe`、`DescribePipe`、`CreatePipe`、`DeletePipe`。
  - CloudFormation `DescribeStacks`、CloudWatch `GetMetricData`、`iam:PassRole`（Pipe ロールのみ）。
- リポジトリにアカウント ID・認証情報を置かない。`.gitignore` に `cdk.out`、`.env`、`cdk.context.json` を含める。

## 11. テスト

- `src/core` の単体テスト（vitest）: 状態遷移判定、冪等キーの `sk` 組み立て、FIFO のグループ別失敗報告。
- CDK のアサーション: 全リソースのタグ、ESM が無効であること、Pipe が `STOPPED` であること、DLQ の `maxReceiveCount` が 5 であること。
- 実機の検証は `docs/poc/verification-results.md` の試行そのものとする。

## 12. 要件との対応

| 要件 | 設計の節 |
|---|---|
| R1 | 1, 3, 10 |
| R2 | 3（台帳）, 5.1 |
| R3 | 5.1, 9 |
| R4 | 5.5, 6 |
| R5 | 3, 5.2, 7, 6（`pipe create-v1`） |
| R6 | 3（`v2-roast-std`）, 5.3, 5.5 |
| R7 | 3（FIFO 2 種）, 4, 6（`--groups`） |
| R8 | 3（V4 キューと Pipe）, 5.3, 5.4, 6（`redrive`） |
| R9 | 6（`seed` の空き時間）, 8 |
| R10 | 14 |

## 13. 設計上の判断と未検証事項

- **`analyze` CLI の追加**: 要件に明記はないが、順序崩れや並列度のピークは Logs Insights だけでは出しにくいため追加した。不要なら削除する。
- **V1 の Pipe はスタック外で作る**: 処理時間より短い可視性で Pipe を作れるかが不明で、失敗するとスタック全体のデプロイが止まる。SDK で作り、エラーを記録する。成功した場合は `ops cleanup` で削除する。
- **未検証 1**: Pipe が `batchItemFailures` を解釈するか（5.4）。
- **確認済み 2（2026-11-30、CDK の型定義）**: SQS ソースの Pipe には DLQ 設定がない。V4 の Pipe 比較は「ソースに DLQ なし / あり」にした。
- **未検証 3**: ESM を有効化した直後の立ち上がり。これは観測対象であり、空き時間の記録で扱う。
- 未検証事項は、実機で確かめた結果をそのまま `verification-results.md` に残す。

## 14. 実行モード: 手動の段階実行と自動収集

同じ段階（フェーズ）を、手動でも自動でも使う。違いは「誰がフェーズをつなぐか」だけで、記録と集計は共通。

### 14.1 試行のフェーズ

| # | フェーズ | 内容 | 単独コマンド |
|---|---|---|---|
| 1 | `preflight` | 他の読み手が無効であること、キューが空であること、DLQ が空であることを確認 | `trial --only preflight` |
| 2 | `configure` | 計画の条件を適用（環境変数、可視性、ESM 設定、読み手の有効化） | `trial --only configure` |
| 3 | `idle` | 計画の空き時間の目標まで待つ（目標なしなら省略） | `trial --only idle` |
| 4 | `seed` | 投入（`seed` と同じ処理。空き時間を記録） | `trial --only seed` |
| 5 | `drain` | キューが空になり、処理中が 0 になるまで待つ（上限時間あり）。DLQ 検証は DLQ への移動完了まで | `trial --only drain` |
| 6 | `collect` | `analyze` を実行し、`docs/poc/data/{run_id}.json` と `.md`（事実部分）を保存 | `trial --only collect` |
| 7 | `teardown` | 読み手を無効化し、キューと DLQ を空にする | `trial --only teardown` |

- `trial --plan plans/v1.yaml --trial <id>` は、1〜7 を順に実行する。
- `trial ... --pause-after <phase>` は、そのフェーズの後で止め、結果を表示して Enter を待つ（手動の段階確認用）。
- `trial ... --print-commands` は、各フェーズに相当する個別コマンド（`ops`、`seed`、`analyze`）を、実行せずに表示する。手動で 1 手ずつ流したいときの手引きになる。
- 実行中の状態は `docs/poc/data/{run_id}.state.json` に保存し、途中のフェーズから再開できる。
- フェーズごとにログ（開始・終了・所要時間）を標準出力に出す。

### 14.2 計画ファイル（`plans/*.yaml`）

```yaml
plan: v1-visibility
scenario: v1
common:           # 全試行に共通。差を見たい条件以外はここで固定する
  queue: v1-inspect
  count: 200
  rate: 2
  idle_before_sec: 120
  env: { DELAY_BASE_SEC: "20", SPIKE_PROB: "0.03", SPIKE_EXTRA_SEC: "20" }
conditions:       # 比較する条件（1 回に変えるのは 1 つ）
  A: { visibility: 30,  env: { IDEMPOTENCY: "off" } }
  B: { visibility: 360, env: { IDEMPOTENCY: "off" } }
order: interleave # A B A B A B（既定）。`sequential` は A A A B B B
repeat: 3
limits: { max_total_messages: 2000, max_total_minutes: 240 }
```

- `run_id` は `{plan}-{condition}-r{n}` で自動採番する。
- 予備実験用の計画（`calibrate: true`）は、件数と spike 確率を小さく変えながら流し、本番の集計とは別の `run_id` 接頭辞（`cal-`）を使う。
- 計画には、アカウント ID・ARN・URL を書かない。

### 14.3 キャンペーン（自動収集）

`campaign --plan plans/v1.yaml [--yes] [--resume]`

1. 計画を読み、試行の一覧・総投入件数・所要時間の見積りを表示する。`--yes` がなければここで終了する。
2. 試行を順に `trial` と同じフェーズで実行する。
3. 停止条件（いずれかで停止し、理由と再開方法を表示する）
   - `limits` の超過。
   - `preflight` で、他の読み手が有効、またはキューや DLQ が空でない。
   - `drain` が上限時間を超えた。
   - 期待しない `Errors`（V1 は 0 が前提）、期待しない DLQ 滞留（V4 以外）。
   - AWS API の認可エラー（認証切れなど）。
4. 状態は `docs/poc/data/campaign-{plan}.state.json` に保存する。`--resume` で未完了の試行から再開する。
5. 実行中に、キューに残ったメッセージが残らないよう、停止時にも `teardown` を試みる。

### 14.4 記録の生成

- `collect` が、試行ごとに `docs/poc/data/{run_id}.json`（条件、空き時間、投入、観測値、メトリクス）と、事実部分の Markdown（目的 / 条件 / 空き時間 / 投入 / 観測値）を保存する。
- `report` コマンド（`npm run report -- --plan <plan>`）が、計画に属する試行を集めて、`docs/poc/verification-results.md` の該当節を生成する。条件ごとの集計（3 回の平均・最小・最大）も出す。
- 「解釈」と「残る交絡」は、`verification-results.md` に `TODO(interpretation)` として空欄で出し、人またはエージェントが後から書く。自動生成部分と手書き部分は、マーカー（`<!-- generated:start -->` と `<!-- generated:end -->`）で区切り、再生成しても手書き部分を消さない。
- 回数が 3 回に満たない条件は、`report` が「傾向」と注記する。

### 14.5 エージェントによる自動収集の運用

- エージェント（Kiro）が実行するときも、ローカルの AWS プロファイルを使う。プロファイル名は実行時に確認する。
- エージェントは、キャンペーンの開始前に、見積り（件数・所要時間・概算コスト）を提示して承認を得る。承認なしに `--yes` を付けない。
- 長時間のキャンペーンはバックグラウンドで実行し、状態ファイルとログで進捗を確認する。
- 解釈は、`report` の出力を読んでエージェントが下書きし、人が確認する。因果は条件をそろえた比較のみで主張し、3 回未満は「傾向」とする（R9-5）。
- 予備実験（キャリブレーション）の結果で件数と確率を決めるまでは、本番のキャンペーンを実行しない。

### 14.6 設計上の判断

- フェーズを別コマンドにも分けたのは、手動のときに「どこで止めるか」を自由に選べるようにするため。
- 空き時間は、`idle_before_sec` で計画に明示する。条件間で同じ値にして、方式の差と取り違えないようにする（前回の検証の教訓）。空き時間そのものを条件にする場合は、計画で唯一の変数にする。
- キャンペーンの既定の順序は交互（A B A B A B）。時間帯や直前の稼働の影響が、特定の条件に偏らないようにする。
