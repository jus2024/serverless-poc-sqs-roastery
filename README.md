# serverless-poc-sqs-roastery

Amazon SQS の機能を「わざと壊して」挙動を件数で実測する検証装置です。可視性タイムアウト、標準キューの順序、FIFO、DLQ の 4 つを、条件を変えて試します。
題材は架空のコーヒー焙煎会社「Kiro Roasters」の焙煎工場です。業務画面はなく、シーダが SQS に直接投入し、DynamoDB の台帳と CloudWatch で観測します。

- IaC: AWS CDK（TypeScript）。Lambda は TypeScript（Node.js 22、arm64）
- リージョン: `us-west-2`（オレゴン）。`src/core/region.ts` の 1 行で決めている
- 仕様: `.kiro/specs/sqs-roastery-poc/`（requirements.md / design.md / tasks.md）
- 結果: `docs/poc/verification-results.md`（生データは `docs/poc/data/`）

## 構成

```text
[seed CLI(ローカル)] ──SendMessage──▶ [SQS: 標準 / FIFO / DLQ] ──▶ 読み手 ──▶ [DynamoDB 台帳 sqsrp-ledger]
                                           │ maxReceiveCount=5                  ▲
                                           ▼                                    │
                                         [DLQ] ──ops redrive──▶ 元のキュー        │
読み手 = ① Lambda(SQS イベントソースマッピング) ② EventBridge Pipes → Lambda ③ 自前ワーカー(worker CLI, ローカル) ┘
観測   = CloudWatch Logs(構造化 JSON) + Logs Insights 保存クエリ + ダッシュボード sqsrp-dashboard + analyze CLI
```

| 検証 | キュー | 読み手 |
|---|---|---|
| V1 可視性タイムアウト → 二重処理 | `sqsrp-v1-inspect`（標準） | `sqsrp-v1-esm`（ESM）、`sqsrp-v1-pipe`（Pipe、ops で作成）、自前ワーカー |
| V2 標準キューの順序 | `sqsrp-v2-roast-std`（標準） | `sqsrp-v2-esm`（並列）、自前ワーカー 1 本（SQS 自体の順序） |
| V3 FIFO × MessageGroupId | `sqsrp-v3-roast.fifo`、`sqsrp-v3-roast-ht.fifo`（高スループット） | `sqsrp-fifo-esm` |
| V4 DLQ | `sqsrp-v3-roast.fifo`（DLQ あり）、`sqsrp-v4-roast-std`（標準 + DLQ）、`sqsrp-v4-pipe-nodlq.fifo`（DLQ なし） | `sqsrp-fifo-esm`、`sqsrp-v4-std-esm`、`sqsrp-v4-pipe`（Pipe 2 本） |

- すべての ESM は無効、Pipe は `STOPPED` でデプロイされる。1 つのキューを同時に読む読み手は 1 つだけにする（`ops status` が競合を警告する）。
- EventBridge Pipes の API には、SQS ソース向けの Pipe 側 DLQ 設定がない。V4 の Pipe 比較は「ソースのキューに DLQ なし / あり」で行う。
- 焙煎機は 2 工場 × 6 台（仮の命名 `F1-R01`〜`F2-R06`）。V4 の毒メッセージは `F1-R03`。

## 前提

- Node.js 22 以上、npm、AWS CLI
- ローカルの AWS プロファイル（`AWS_PROFILE`、未指定なら `default`）。認証情報はリポジトリに置かない
- 対象リージョンで `cdk bootstrap` 済みであること（初回のみ）

ローカルのプロファイル（または EC2 のインスタンスロール）に必要な権限。そのまま使えるポリシーは `docs/iam/operator-policy.json`（`<ACCOUNT_ID>` を置き換える）。`cdk deploy` / `cdk destroy` の権限は含まない:

| サービス | 権限 | リソース |
|---|---|---|
| SQS | `SendMessage` `ReceiveMessage` `DeleteMessage` `ChangeMessageVisibility` `GetQueueUrl` `GetQueueAttributes` `SetQueueAttributes` `PurgeQueue` `StartMessageMoveTask` `ListMessageMoveTasks` `ListQueues` | `arn:aws:sqs:<region>:<account>:sqsrp-*` |
| DynamoDB | `PutItem` `UpdateItem` `GetItem` `Query` | `arn:aws:dynamodb:<region>:<account>:table/sqsrp-ledger` |
| Lambda | `GetFunctionConfiguration` `UpdateFunctionConfiguration` `ListEventSourceMappings` `GetEventSourceMapping` `UpdateEventSourceMapping` | `sqsrp-*` の関数と ESM |
| Pipes | `ListPipes` `DescribePipe` `StartPipe` `StopPipe` `CreatePipe` `DeletePipe` `TagResource` | `sqsrp-*` |
| IAM | `PassRole` | `arn:aws:iam::<account>:role/sqsrp-v1-pipe-role` のみ |
| その他 | `sts:GetCallerIdentity`、`cloudwatch:GetMetricData`、`logs:FilterLogEvents`（`/aws/lambda/sqsrp-*`） | |

## デプロイ

```bash
npm install
npm test            # 単体テストと CDK アサーション
npx cdk synth
npx cdk deploy      # SqsRoasteryPocStack（約 5 分）
npm run ops -- status
```

> `npm install` の後に vitest が `Cannot find native binding` で落ちる場合は、`node_modules` と `package-lock.json` を消して `npm install` をやり直す（npm の optional dependency の既知の不具合）。

## 手動で 1 手ずつ流す

計画ファイル（`plans/*.yaml`）の 1 試行を、フェーズごとに実行できる。フェーズは `preflight → configure → idle → seed → drain → collect → teardown`。

```bash
# 1 試行を最後まで（--pause-after で途中確認）
npm run trial -- --plan plans/calibrate-v3.yaml --run delay100-r1 --metrics-wait 150
npm run trial -- --plan plans/calibrate-v3.yaml --run delay100-r1 --pause-after seed

# フェーズを 1 つずつ（状態は docs/poc/data/<run_id>.state.json に残り、完了済みは飛ばす）
npm run trial -- --plan plans/calibrate-v3.yaml --run delay100-r1 --only configure
npm run trial -- --plan plans/calibrate-v3.yaml --run delay100-r1 --only seed

# 相当する個別コマンドを表示（実行しない）
npm run trial -- --plan plans/calibrate-v3.yaml --run delay100-r1 --print-commands
```

個別のコマンド:

| コマンド | 内容 |
|---|---|
| `npm run seed -- --scenario v1\|v2\|v3\|v4 --queue <名> --run-id <id> --reader <種別> ...` | 投入。直前に空き時間を表示して台帳（META）に記録。`--dry-run` で内容だけ確認 |
| `npm run worker -- --queue <名> --visibility 30 --heartbeat 10 --batch 1` | 自前ワーカー（1 本ループ）。`--heartbeat` で `ChangeMessageVisibility` による延長 |
| `npm run ops -- status` | キュー・ESM・Pipe・関数の状態と、読み手の競合・設定の食い違いの警告 |
| `npm run ops -- set-env <fn> K=V ...` / `set-timeout` / `set-visibility` / `esm enable\|disable\|set` / `set-report` | 再デプロイなしで条件を変える |
| `npm run ops -- pipe create-v1` | V1 の Pipe を CDK の外で作る（短い可視性で作れるかも検証対象。エラーはそのまま出力） |
| `npm run ops -- redrive <dlq>` | DLQ からの再投入（`StartMessageMoveTask`） |
| `npm run ops -- purge <queue>` / `cleanup` | キューを空にする / ops が作った Pipe を削除 |
| `npm run analyze -- --run-id <id> [--save]` | 台帳と CloudWatch から検証別の指標を出す |
| `npm run report -- --plan plans/<file>.yaml` | `docs/poc/verification-results.md` を生成・更新 |

### V1 の「関数タイムアウトだけ上がる」再現

Lambda は ESM の作成・更新・有効化のときに「関数タイムアウト ≦ 可視性タイムアウト」を検証するが、関数タイムアウトだけを変えるときは検証しない。
`trial` の `configure` フェーズは、関数タイムアウトを可視性以下に下げる → ESM を有効化 → 目標の 60 秒に上げる、の順で行う。手動なら次の順で行う。

```bash
npm run ops -- set-visibility sqsrp-v1-inspect 30
npm run ops -- set-timeout sqsrp-v1-esm 30
npm run ops -- esm enable sqsrp-v1-esm
npm run ops -- set-timeout sqsrp-v1-esm 60     # ここで ESM は再検証されない
```

### 自動で収集する（キャンペーン）

```bash
npm run campaign -- --plan plans/<file>.yaml            # 見積りだけ表示（実行しない）
npm run campaign -- --plan plans/<file>.yaml --yes      # 承認して実行
npm run campaign -- --plan plans/<file>.yaml --yes --resume
npm run report -- --plan plans/<file>.yaml
```

- 試行は A B A B A B の順（`order: sequential` で A A A B B B）。
- 次の場合は停止し、理由と再開方法を表示する: 件数・時間の上限超過、他の読み手が有効、キューや DLQ が空でない、`drain` の時間切れ、認証エラー、想定外の DLQ 滞留。
- 最後に CloudWatch メトリクス（1〜3 分遅れる）をまとめて取得し、Errors が 0 でないものを警告する。

## 記録のルール

前回の検証（`jus2024/serverless-poc-packing-batch`）で、直前の稼働からの空き時間が SQS ESM の立ち上がりを変え、方式の差と誤読しかけた。その対策として次を守る。

- 各回の投入直前に、その読み手が前回動いてからの空き時間を記録する（`seed` が自動で記録）。計画ファイルの `idle_before_sec` で、条件間で同じ値にそろえる。
- 1 回に変える条件は 1 つ。各条件 3 回以上。条件ごとの設定は毎回すべて書き直し、実機の設定（実測）を試行の記録に残す。
- 件数・レート・spike 確率は、予備実験（`plans/calibrate-*.yaml`、run_id の接頭辞 `cal-`）で「数十件に 1 件」出る値を探してから本番にする。
- 環境変数を変えた直後の Lambda はコールドスタートが入る。条件を変えた後は捨て投入をはさむ。
- 因果は条件をそろえた比較でのみ主張する。3 回未満は「傾向」。

## 後片付けとコスト

```bash
npm run ops -- status            # すべての ESM が Disabled、Pipe が STOPPED であること
npm run ops -- purge <queue>     # 必要なら各キューを空にする
npm run ops -- cleanup           # ops が作った V1 の Pipe を削除（cdk destroy の前に）
npx cdk destroy
```

- 全リソースに `project=sqs-roastery-poc` タグが付く。`cdk destroy` で、台帳・キュー・ロググループを含めて消える。
- 費用の大半は V1 の Lambda 実行時間（1 件 20 秒以上）。`campaign` の見積りに GB 秒と概算が出る。ダッシュボード 1 つは月数ドル。使わないときは削除する。

## 範囲外

業務画面、認証、API Gateway、DynamoDB Streams、梱包工程、プロビジョンドモード。
