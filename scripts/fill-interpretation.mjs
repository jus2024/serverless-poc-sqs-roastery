// One-off: write the hand-written parts (解釈 / 残る交絡) of docs/poc/verification-results.md (tasks.md 6.8).
// Replaces only TODO(interpretation) / TODO(confounds) lines; generated blocks are untouched.
// usage: node scripts/fill-interpretation.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const DOC = "docs/poc/verification-results.md";
const DATA = "docs/poc/data";
const load = (id) => (existsSync(`${DATA}/${id}.json`) ? JSON.parse(readFileSync(`${DATA}/${id}.json`, "utf8")) : {});
const idle = (j) => (j.idle_ms === "never" || j.idle_ms === undefined || Number.isNaN(Number(j.idle_ms)) ? "この読み手の初回（空き時間は never）" : `空き時間は実測 ${Math.round(Number(j.idle_ms) / 1000)} 秒`);

const EC2 = "実行環境は EC2（r6a.large、ap-northeast-1a）で、AWS リソースは us-west-2。シーダと自前ワーカーの API 呼び出しにはリージョン間の往復遅延が乗る";
const LOCAL = "予備実験としてローカル macOS から実行した。値を決めるためのもので、EC2 の本番の数値とは比べない";
const CW = "CloudWatch の NumberOfMessagesReceived・Invocations は 1 分〜5 分の集計窓に前後の試行が混ざる（たとえば 200 件の試行で Sent が 600 になる）。試行単位の件数は台帳（ledger）で見る";
const QUIET = "試行の間に 90 秒の静止時間を置き、試行後に台帳の読み手が計画の読み手だけかを確かめた（V1 Lambda・V1 Pipe・V2 の最初の 4 試行より後）";
const CAL = "予備実験は各 1 回なので、結果は「傾向」";

// spike = a record whose processing took > 30 s (DELAY_BASE 20 s + SPIKE_EXTRA 20 s), counted from the ledger
const SPIKES = {
  "v1-lambda-vis30-idem-off": [5, 8, 4], "v1-lambda-vis30-idem-on": [6, 2, 4], "v1-lambda-vis360-idem-off": [5, 9, 3], "v1-lambda-vis360-idem-on": [11, 9, 7],
  "v1-pipe-vis30": [5, 6, 6], "v1-self-fixed30": [3, 3, 5, 2], "v1-self-hb-heartbeat10": [1, 1, 1],
  "v1-lambda-b-vis30-idem-off": [3, 9, 4], "v1-lambda-b-vis360-idem-off": [4, 2, 8],
  "v1-self-b-fixed30": [12, 14, 12], "v1-self-hb-b-heartbeat10": [17, 14, 19],
  "v1-self-c-fixed30": [16, 19, 14], "v1-self-hb-c-heartbeat10": [16, 18, 13],
};
const AFTER_SEED = "自前ワーカーは投入（seed）が終わってから起動しており、開始時点でキューに全件がたまっていた（ハーネスの既定の動き）";
const BEFORE_SEED = "自前ワーカーは投入の前に起動し、投入と同時に処理した（LIVE_WORKERS=1）";
const DIRTY = {
  "v1-self-fixed30-r1": "**この試行は除外（dirty）**。直前の V1 Pipe 計画が ConflictException で止まり、停止中だった Pipe がこの試行のメッセージの一部を処理した（台帳の読み手に pipe が混ざる）。r4 で置き換えた",
  "v2-self-self1-r2": "**この試行は除外（dirty）**。直前の Lambda 試行の teardown で ESM は Disabled を返したが、その後も約 12 秒、Lambda が 34 件を処理した。r4 で置き換えた",
  "v2-self-self1-r3": "**この試行は除外（dirty）**。r2 と同じく、Disabled 後の ESM が 82 件を処理した。r5 で置き換えた",
};

const plan = {
  "cal-v1-calibrate": [`p=0.03 で 60 件中 6 件、p=0.08 で 3 件が二重になった。spike の頻度は乱数に左右され、確率と二重件数の大小は一致しなかった。本番は p=0.03、200 件にして、1 回あたり数件の二重が出る規模にした。${CAL}`, LOCAL],
  "cal-v2-calibrate": [`Lambda 並列（MaximumConcurrency 5、交互投入なし）でロット 30/30 が順序崩れになった。ただしシーダのレートが頭打ち（要求 50/秒 → 実測 9.3/秒）だったので、レートの条件は効いていない。EC2 で cal-v2-calibrate2 として取り直した。${CAL}`, LOCAL],
  "cal-v2-calibrate2": [`EC2 ではシーダが 25 件/秒に届いた（実測 25.3/秒）。Lambda 並列は、レート 5 でロット 0/30、レート 25 で 30/30 が順序崩れだった。レートが低いとキューに滞留せず同時処理も 3 本までなので、崩れが出にくいと考えられる。本番は 25 件/秒・交互投入のままにした。${CAL}`, `${EC2}。${CW}`],
  "cal-v2-calibrate2-self": [`自前ワーカー 1 本は、レート 5 でも 25 でもロット 30/30 が順序崩れだった。ワーカーの処理は約 1.7 件/秒で投入に追いつかず、キューに数百件たまってから受信している。本番の V2 で 3 回取り直す前提で値を決めた。${CAL}`, `${EC2}。自前ワーカーのスループット（1 件ごとに受信・処理・削除の往復）は実行環境に依存する`],
  "cal-v3-calibrate": [`処理遅延 100ms でも 500ms でもグループ内の順序崩れは 0、並列度のピークはグループ数と同じ 6 だった。100ms で並列度が見えたので、本番は 100ms にした。${CAL}`, LOCAL],
  "cal-v4-calibrate": [`F1-R03 の後続が約 150 秒止まり（可視性 30 秒 × 受信 5 回）、ほかの焙煎機は処理を続けた。DLQ には毒 2 件より多いメッセージが入った（報告あり 7 件、なし 12 件）。本番は毒の比率 0.1、可視性 30 秒のままにした。${CAL}`, LOCAL],

  "v1-lambda": [
    "可視性 30 秒・冪等なしでは、処理が 40 秒になった spike が 3 回とも全件二重記録になった（spike 5 / 8 / 4 件 → 二重 5 / 8 / 4 件）。冪等あり（台帳への条件付き書き込み）では、可視性 30 秒でも 360 秒でも二重記録は 0 だった（spike は 6 / 2 / 4 件と 11 / 9 / 7 件）。可視性 360 秒・冪等なしでは 3 回中 2 回が 0、1 回だけ 1 件の二重が出た。この 1 件は spike のキーだが、処理 40 秒は可視性 360 秒より短いので、可視性切れでは説明できない。原因は特定していない（標準キューの少なくとも 1 回配信と考えられるが、未確認）。各条件 3 回の比較で言えるのは次の 2 点。可視性が処理時間より短いと、遅い処理はそのまま二重処理になる。冪等化すれば二重記録は防げる。Errors は 12 試行すべて 0。",
    `spike は確率 0.03 の乱数で、件数が試行ごとに 2〜11 件とばらつく。冪等ありでは 2 回目の処理が台帳に書かれないので、二重処理自体が起きたかは台帳では見えない（防げたと言えるのは二重「記録」まで）。最初の試行（vis30-idem-off-r1）は約 8 時間ぶりの実行で、コールドスタートが入っている。${CW}。${EC2}`,
  ],
  "v1-self": [
    "可視性 30 秒固定（ハートビートなし）の自前ワーカー 10 本では、有効な 3 回（r2・r3・r4）で spike 3 / 5 / 2 件に対して二重は 1 / 1 / 0 件だった。spike の一部しか二重にならず、全件が二重になった Lambda・Pipe とは違う。仮説として、ワーカー 10 本 × 処理 20 秒 ＝ 約 0.5 件/秒で投入 5 件/秒に追いつかず、キューに滞留している。可視性が切れたメッセージが再受信される前に元のワーカーが 40 秒で処理を終えると、古い受信ハンドルでも削除が成功し、二重にならない。この仮説は再受信までの時間を測っていないので未検証。r1 は除外。",
    `処理能力が投入に追いつかない状態での結果で、追いつく条件（ワーカーを増やす、投入を遅くする）では二重の割合が変わりうる。${EC2}。${QUIET}`,
  ],
  "v1-self-hb": [
    "可視性 30 秒を 10 秒ごとに延長するハートビートでは、3 回とも二重は 0 だった。ただし spike は各回 1 件、計 3 件しか出ていない。v1-self（固定 30 秒）の二重も 10 件中 2 件と少ないので、ハートビートの効果は差として言い切れない（傾向）。",
    `spike の件数が少なく、v1-self と spike 数がそろっていない。${EC2}。${QUIET}`,
  ],
  "v1-pipe": [
    "`ops pipe create-v1` で、可視性 30 秒のキューを関数タイムアウト 60 秒の Lambda につなぐ Pipe はエラーなく作成できた（出力: `CREATED: sqsrp-v1-pipe state=CREATING`）。Lambda の ESM は作成・有効化のときに「関数タイムアウト ≦ 可視性」を検証するが、Pipes の作成ではこの検証が働かなかった。3 回とも spike が全件二重記録になった（spike 5 / 6 / 6 件 → 二重 5 / 6 / 6 件）。Lambda ESM の可視性 30 秒・冪等なしと同じ挙動で、Pipe を使っても可視性の設計は必要。Errors は 0。",
    `1 回目と 2 回目の間で計画が ConflictException（Pipe の更新が並行した）で止まり、再開している。r2 以降は前回の Pipe 実行から約 13 時間空いた。${CW}。${EC2}`,
  ],
  "v2-self": [
    "有効な 3 回（r1・r4・r5）すべてで、標準キューから 1 本・1 件ずつ受信しても焙煎機ごとの順序はロット 30/30 が崩れた（遅れて届いた件数 272 / 260 / 217）。並列処理がなくても、標準キュー自体が順序を保証しないことは条件をそろえて確認できた。r2・r3 は除外。",
    `自前ワーカーの処理は約 1.7 件/秒で、投入 25 件/秒に追いつかずキューに数百件たまる。崩れの大きさには、この滞留の深さが効いている可能性がある。${EC2}。${QUIET}`,
  ],
  "v2-lambda": [
    "Lambda 並列（MaximumConcurrency 5、バッチ 10）では、3 回ともロット 28 / 30 / 28 が順序崩れ、遅れて届いた件数は 139 / 148 / 140 だった。同時処理のピークは 5 本、スループットは約 25.8 件/秒で投入に追いついている。崩れることは自前ワーカー 1 本と同じだが、件数は自前ワーカー（217〜272）より少ない。この差は並列化の効果ではなく、滞留の深さの違い（自前ワーカーは数百件、Lambda はほぼ 0）と分けられない。",
    `自前ワーカーとは滞留の深さとスループットが違い、崩れの件数の大小は比べられない。予備実験（cal-v2-calibrate2、1 回）ではレート 5 で崩れ 0 だったので、Lambda の崩れはレートや同時処理数でも変わる。${CW}。${EC2}`,
  ],
  "v3-std": [
    "FIFO キュー（高スループットなし）で、グループ数 1 / 6 / 12 の 9 試行すべて、グループ内の順序崩れは 0 だった。同時処理のピークは 3 回ともグループ数と一致した（1 / 6 / 12）。スループットはグループ 1 で約 7.8 件/秒、6 で 37.6〜42.0、12 で 40.7〜52.0 件/秒。グループ 1 から 6 への増加ははっきりしている。12 は投入レート 50 件/秒（504 件を約 10 秒で投入）に頭打ちしている。",
    `合計 504 件にそろえるため、グループ数ごとに 1 台あたりのロット数（36 / 6 / 3）が違う。グループ 12 のスループットは投入レートで頭打ちしており、グループ数の効果をそれ以上は測れていない。${CW}。${EC2}`,
  ],
  "v3-ht": [
    "高スループットモードありでも、グループ内の順序崩れは 0、並列度のピークはグループ数と一致した。スループットはグループ 1 で 7.7〜8.1、6 で 31.7〜42.4、12 で 37.8〜52.1 件/秒で、v3-std と同じ範囲だった。この規模（最大 50 件/秒）では高スループットモードの有無で差は出なかった。高スループットモードは FIFO の上限（API あたり 300 件/秒）を上げる設定で、上限に届かない負荷では差が出ないのは想定どおり。",
    `負荷は高スループットなしの上限よりはるかに低く、高スループットモードが効く領域は試していない。${CW}。${EC2}`,
  ],
  "v4-fifo": [
    "報告あり・なしとも 3 回すべて、毒メッセージ 2 件は 5 回受信されて DLQ に移り、F1-R03 の後続は約 150 秒（可視性 30 秒 × 5 回）止まった。その間もほかの焙煎機は処理を続けた（129〜130 件）。DLQ に入った件数は報告ありで 9 件、なしで 13 件で、毒 2 件より多い。v4-redrive で DLQ の中身を見ると、毒の後ろにあった同じ焙煎機のメッセージ 7 件も入っていた。FIFO では失敗した位置から後ろのバッチ内メッセージも一緒に戻るため、無実のメッセージも受信回数が上限に達して DLQ に移る。報告なしでは台帳の記録が 259 件（報告ありは 243 件）で、バッチ内の成功済みメッセージが再処理されて二重記録になった。Errors は報告なしで 10（バッチ全体の失敗）、ありで 0。",
    `DLQ の中身を確かめたのは v4-redrive（報告あり）の 1 回だけで、報告なしの 13 件の内訳は見ていない。${CW}。${EC2}`,
  ],
  "v4-std": [
    "標準キューでは、報告あり・なしとも毒メッセージ 2 件が 5 回受信されて DLQ に移った。DLQ は 3 回とも 2 件で、毒以外は入らなかった。F1-R03 の後続は止まらなかった（停止時間はほぼ 0）。FIFO と違い、毒が同じ焙煎機の後続を巻き込まない。報告なしでは台帳の記録が 251〜254 件（報告ありは 250 件）で、バッチの再処理による二重が 1〜4 件出た。",
    `標準キューは順序を保証しないので、「後続が止まらない」ことは順序を犠牲にした結果でもある（V2 参照）。${CW}。${EC2}`,
  ],
  "v4-redrive": [
    "毒の原因を直した（POISON_ENABLED=false）あとに `ops redrive` で DLQ の 9 件を元のキューへ戻すと、すべて処理され、台帳は 252 件（送信数と同じ）になった。リドライブは成功した。ただし戻したメッセージは後のロットより後に処理されるので、F1-R03 の 2 ロットで順序が崩れた（遅れて届いた件数 9）。FIFO でもリドライブ後の順序は保たれないので、順序が必要なら受け側で直す必要がある。",
    `1 回だけなので傾向。ops の出力は status=COMPLETED moved=0/9 で、完了時点で件数のカウンタが更新されていなかった（DLQ の深さ 0 と台帳の件数で成功を確認した）。${EC2}`,
  ],
  "v4-pipe-nodlq": [
    "ソースキューに DLQ（リドライブポリシー）がないと、毒メッセージ 1 件目（F1-R03#000017）は Pipe を止めるまでずっとキューに残り、受信され続けた。Lambda のログで受信の時刻を見ると、3 回とも間隔は 29.9〜30.1 秒で、可視性 30 秒のとおりだった（Pipe 側の追加の再試行はない）。集計の受信 16 回は、drain（300 秒）だけでなく、そのあとの collect（メトリクス待ち約 158 秒）の間も Pipe が動いていたため。投入開始から約 7 秒で最初の受信があり、teardown で Pipe を止めるまで 30 秒おきに続いた（r1 では teardown の約 12 秒後にもう 1 回受信があり、計 17 回）。F1-R03 は毒を含む後ろの 26 件が処理されず、2 件目の毒には届かなかった。ほかの焙煎機の 210 件は処理された。SQS ソースの Pipe には Pipe 側の DLQ 設定がない（DeadLetterConfig は DynamoDB・Kinesis ソースだけ）ので、ソースキューに DLQ を付けないと毒が永久に回り続ける。teardown で Pipe を止めてキューを削除（purge）した。",
    `drain は 300 秒の固定待ちで、それより長く回り続けることは、受信の間隔が一定だったことからの外挿。受信の時刻は Lambda のログ（poison_failed）から取った。${CW}。${EC2}`,
  ],
  "v1-lambda-b": [
    "追加検証 A。可視性の変更のあと 90 秒待ってから投入した（SetQueueAttributes の反映待ち）。可視性 30 秒では 3 回とも spike が全件二重記録になった（spike 3 / 9 / 4 件 → 二重 3 / 9 / 4 件）。可視性 360 秒では 3 回とも二重は 0（spike 4 / 2 / 8 件）。v1-lambda の可視性 360 秒で 1 件出た二重は、可視性の変更が反映される前の受信が原因で、反映を待てば出ないことを確かめた。可視性 30 秒と 360 秒を交互に流し、毎回可視性を変えている。Errors は 0。",
    `可視性の反映を「待った」ことは確かめたが、反映した時刻そのものは測っていない（GetQueueAttributes は変更直後から新しい値を返す）。${CW}。${EC2}`,
  ],
  "v1-self-b": [
    "追加検証 B（最初の版）。spike の確率を 0.15 に上げ、投入を 0.3 件/秒にした。ただしハーネスの既定どおりワーカーは投入の後に起動したので、開始時に 100 件たまっていた（投入から処理開始までの待ち p50 約 290 秒、10 本すべてが処理中の時間が約 8 割）。可視性 30 秒固定では spike 12 / 14 / 12 件に対し二重 5 / 5 / 3 件で、spike の約 3 分の 1 だけが二重になった。二重になったものの 2 回目の受信は、1 回目の開始から 30〜40 秒後だった。v1-self と同じく、滞留があると、可視性が切れて戻ったメッセージがすぐには再受信されないことと合う。",
    `${AFTER_SEED}。ハートビートとの比較（v1-self-hb-b）は滞留の条件がそろっているので比べられる。${EC2}。${QUIET}`,
  ],
  "v1-self-hb-b": [
    "追加検証 B（最初の版）のハートビート側。spike 17 / 14 / 19 件に対し二重は 3 回とも 0。v1-self-b（固定 30 秒、二重 5 / 5 / 3 件）と滞留の条件をそろえた比較で、ハートビートが二重処理を防いだと言える。",
    `${AFTER_SEED}。${EC2}。${QUIET}`,
  ],
  "v1-self-c": [
    "追加検証 B（取り直し）。ワーカーを投入の前に起動し、投入（0.3 件/秒）と同時に処理させた。投入から処理開始までの待ちは p50 0 秒で、滞留はない。この条件では、可視性 30 秒固定で spike が 3 回とも全件二重記録になった（spike 16 / 19 / 14 件 → 二重 16 / 19 / 14 件）。2 回目の受信は 1 回目の開始から 30〜37 秒後。Lambda・Pipes と同じ結果で、v1-self・v1-self-b で二重が一部だけだったのは滞留のせい、という仮説を確かめた。",
    `${BEFORE_SEED}。${EC2}。${QUIET}`,
  ],
  "v1-self-hb-c": [
    "追加検証 B（取り直し）のハートビート側。滞留なしの条件で、spike 16 / 18 / 13 件に対し二重は 3 回とも 0。v1-self-c（全件二重）と条件をそろえた比較で、ハートビートが二重処理を防ぐことが言える。",
    `${BEFORE_SEED}。${EC2}。${QUIET}`,
  ],
  "v2-self-b": [
    "追加検証 C の最初の試み（1 回で中止）。投入を 1 件/秒にしたが、ワーカーが投入の後に起動したので 420 件がたまった状態で処理した（投入から処理終了まで p50 約 337 秒）。順序崩れはロット 30/30、遅れて届いた件数 275 で、v2-self と同じ傾向。滞留がない条件にはなっていないので、v2-self-c で取り直した。",
    `${AFTER_SEED}。1 回だけなので傾向。${EC2}`,
  ],
  "v2-self-c": [
    "追加検証 C（取り直し）。自前ワーカー 1 本を投入の前に起動し、投入 1 件/秒（処理能力約 1.7 件/秒より低い）と同時に処理させた。投入から処理終了までは p50 約 210ms で、滞留はない。この条件では 3 回とも順序崩れは 0（ロット 0/30、遅れて届いた件数 0）だった。v2-self（滞留 420 件で 30/30 が崩れた）と並べると、自前ワーカー 1 本で並列がなくても、キューにメッセージがたまると標準キューは順序を崩し、たまらなければこの規模では崩れなかった。ただし標準キューは順序を保証しないので、崩れが 0 だったことは「守られる」ことを意味しない。",
    `v2-self との違いは、ワーカーの起動時刻（滞留の有無）と投入レート（25 件/秒 → 1 件/秒）の 2 つで、どちらが効いたかは分けていない（滞留の有無はレートとワーカーの起動時刻の両方で決まる）。${BEFORE_SEED}。${EC2}。${QUIET}`,
  ],
  "v2-lambda-b": [
    "追加検証 D。Lambda 並列（MaximumConcurrency 5、バッチ 10）で投入を 5 件/秒にすると、3 回とも順序崩れは 0（ロット 0/30）だった。同時処理のピークは 3 本、投入から処理終了まで p50 約 97ms で、滞留はない。予備実験（cal-v2-calibrate2、1 回）と同じ結果を 3 回で確かめた。v2-lambda（25 件/秒で 28〜30/30 が崩れた）との違いはレートだけ。",
    `レートを上げると、同時処理の本数（3 → 5）と、バッチに複数のメッセージが入ること、わずかな滞留の 3 つが同時に変わるので、崩れの原因をどれか 1 つには絞れない。${CW}。${EC2}。${QUIET}`,
  ],
  "v2-lambda-h": [
    "追加検証 H。投入 25 件/秒で、設定を 1 つずつ変えた。基本（バッチ 10、MaximumConcurrency 5）は 3 回ともロット 30/30 が崩れた（遅れて届いた件数 134 / 146 / 107）。バッチ 1 にしても 30/30（139 / 168 / 139）、MaximumConcurrency を最小の 2 にしても 30 / 29 / 30（227 / 219 / 239）で、どちらも崩れは減らなかった。同時実行 2 では処理が追いつかず（スループット 18〜22 件/秒、投入から処理終了まで p50 2〜3 秒）、滞留ができて遅れて届いた件数はむしろ増えた。バッチをまとめることや同時実行の本数は主因ではなく、2 本以上で並列に処理する限り 25 件/秒では崩れる。投入 5 件/秒（v2-lambda-b）で崩れなかったのは、同じ焙煎機のメッセージの間隔（6 台を交互に投入するので 5 件/秒で約 1.2 秒、25 件/秒で約 0.24 秒）が処理時間より長く、後のメッセージが前を追い越せなかったからと考えられる。追加検証 I（v2-lambda-i）で、5 件/秒のまま焙煎機を 1 台にして間隔を 0.2 秒に縮めると 3 回とも 30/30 が崩れ、この説明を支持した。",
    `基本条件は v2-lambda と同じ設定で、別の日にも同じ結果になった。${CW}。${EC2}。${QUIET}`,
  ],
  "v2-lambda-i": [
    "追加検証 I（v2-lambda-b の仮説の確認）。投入 5 件/秒・420 件・Lambda 並列（バッチ 10、MaximumConcurrency 5）はそのままで、焙煎機を 6 台から 1 台（30 ロット）にした。同じ焙煎機のメッセージの間隔は約 1.2 秒から 0.2 秒に縮む。3 回ともロット 30/30 が崩れた（遅れて届いた件数 248 / 245 / 243）。6 台で崩れなかった v2-lambda-b とは焙煎機の台数だけが違い、投入レート・件数・設定は同じ。崩れを決めるのは全体のレートではなく、同じ順序を守りたいメッセージどうしの間隔で、間隔が処理時間（p50 約 120ms）に近いと並列の処理で追い越しが起きる、という仮説を支持する。",
    `焙煎機 1 台では、ロットの数（30）とロットあたりの件数は v2-lambda-b と同じだが、同じ焙煎機の連番が長く続く。同時処理のピークは 4（v2-lambda-b は 3）。${CW}。${EC2}。${QUIET}`,
  ],
  "v4-pipe-srcdlq": [
    "ソースキューに DLQ（maxReceiveCount 5）があると、Pipe でも毒 2 件が 5 回受信されて DLQ に移り、F1-R03 は約 150 秒止まったあとに流れ出した。DLQ は 3 回とも 9 件で、Lambda ESM の FIFO・報告ありと同じだった。Pipe を使う場合も、DLQ はソースキューのリドライブポリシーで付ける。",
    `ソースキューは v4-fifo と同じ sqsrp-v3-roast.fifo を使い、読み手だけを Pipe に変えた。${CW}。${EC2}`,
  ],
};

function runText(id) {
  const j = load(id);
  const m = /^(.+)-r(\d+)$/.exec(id);
  const base = m?.[1] ?? id, rep = Number(m?.[2] ?? 1);
  const p = j.plan ? (j.plan.startsWith("cal-") ? j.plan : j.plan) : base;
  const planKey = Object.keys(plan).filter((k) => id.startsWith(k + "-")).sort((a, b) => b.length - a.length)[0];
  const cal = id.startsWith("cal-");
  const parts = [];
  if (DIRTY[id]) parts.push(DIRTY[id]);
  if (j.v1) {
    const sp = SPIKES[base]?.[rep - 1];
    parts.push(`spike（処理 30 秒超）${sp ?? "-"} 件、二重記録 ${j.v1.duplicateRecords} 件、欠落 ${j.v1.missing} 件。`);
  } else if (j.v4 && j.redrive) {
    const r = j.redrive;
    parts.push(`DLQ ${j.v4.dlqDepth} 件（中身: ${r.dlq_messages.join("、")}${r.dlq_peek_note ? "。DLQ は FIFO なので、最初の受信でグループがロックされ、13 件中 10 件しか見られなかった" : ""}）。原因を直してリドライブした後、DLQ とキューは空、台帳は ${r.ledger_records_after} 件、順序崩れのロット ${r.order_after.lotsOutOfOrder}、遅れて届いた件数 ${r.order_after.lateMessages}。`);
  } else if (j.v4) {
    const att = Object.values(j.v4.attemptsPerKey ?? {}).join(" / ");
    const b = j.v4.blockedMs?.["F1-R03"];
    parts.push(`毒の受信回数 ${att}、F1-R03 の停止 ${b === undefined ? "（流れ出さなかった）" : `${Math.max(0, Math.round(b / 1000))} 秒`}、停止中にほかの焙煎機が処理した件数 ${j.v4.othersProcessedDuringPoison}、DLQ ${j.v4.dlqDepth ?? "なし"}、台帳 ${j.ledger_records} 件。`);
  } else if (j.order) {
    parts.push(`順序崩れのロット ${j.order.lotsOutOfOrder}/${j.order.lots}、遅れて届いた件数 ${j.order.lateMessages}、同時処理のピーク ${j.parallelism?.peakConcurrentProcessing}、スループット ${j.parallelism?.throughputPerSec} 件/秒。`);
  }
  parts.push(cal ? "計画全体の解釈は上の「まとめ・解釈」を参照（予備実験、1 回）。" : `計画全体の解釈は上の「まとめ・解釈」を参照。`);
  const conf = [`${idle(j)}。`, cal && /^cal-v[134]-|^cal-v2-calibrate-/.test(id) ? `${LOCAL}。` : `${EC2}。`];
  if (String(j.reader_kind ?? "").startsWith("self")) conf.push(`${j.workers_started === "before-seed" ? BEFORE_SEED : AFTER_SEED}。`);
  if (DIRTY[id]) conf.push("台帳に計画以外の読み手が混ざっており、観測値は比較に使わない。");
  return [parts.join(""), conf.join("")];
  void p; void planKey;
}

const lines = readFileSync(DOC, "utf8").split("\n");
let cur = "", kind = "";
let filled = 0;
for (let i = 0; i < lines.length; i++) {
  const h2 = /^## (.+)$/.exec(lines[i]); const h3 = /^### (.+)$/.exec(lines[i]);
  if (h2) { cur = h2[1].trim(); kind = "plan"; continue; }
  if (h3) { cur = h3[1].trim(); kind = "run"; continue; }
  if (!lines[i].includes("TODO(")) continue;
  const [interp, conf] = kind === "plan" ? (plan[cur] ?? [undefined, undefined]) : runText(cur);
  if (lines[i].includes("TODO(interpretation)") && interp) { lines[i] = lines[i].replace("TODO(interpretation)", interp); filled++; }
  if (lines[i].includes("TODO(confounds)") && conf) { lines[i] = lines[i].replace("TODO(confounds)", conf); filled++; }
}
writeFileSync(DOC, lines.join("\n"));
const left = lines.filter((l) => l.includes("TODO(")).length;
console.log(`filled ${filled}, TODO left ${left}`);
