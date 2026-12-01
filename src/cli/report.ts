import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { keyMetrics, parsePlan, summarize, upsertGenerated } from "../core/plan.js";
import { DATA_DIR } from "./trial.js";

const OUT = "docs/poc/verification-results.md";
const HEADER = `# 検証結果

各試行の「事実」は \`npm run report\` が \`docs/poc/data/*.json\` から生成する。
\`<!-- generated:start ... -->\` と \`<!-- generated:end ... -->\` の間は再生成で上書きされる。それ以外（解釈・残る交絡）は手書きで、再生成しても残る。
因果は条件をそろえた比較でのみ主張する。各条件 3 回未満のものは「傾向」と書く。
`;

const fmtMs = (v: unknown) => (v === "never" ? "never（初回）" : typeof v === "number" ? `${(v / 1000).toFixed(1)} 秒` : "-");
const j = (v: unknown) => (v === undefined ? "-" : "`" + JSON.stringify(v) + "`");

function trialBlock(r: Record<string, any>): string {
  const km = keyMetrics(r);
  const lines = [
    `- 目的: ${r.purpose || "-"}`,
    `- 条件: 条件 \`${r.condition}\` / 読み手 \`${r.reader_kind ?? r.reader}\` / キュー \`${r.queue}\``,
    `  - 設定値: ${j(r.conditions)}`,
    `  - 実機の設定（実測）: ${j(r.configuration)}`,
    `- 空き時間: 実測 ${fmtMs(r.idle_ms)}（目標 ${r.idle_target_sec ?? "なし"} 秒）`,
    `- 投入: ${r.sent} 件、要求レート ${r.rate_requested}/秒、実測 ${r.rate_actual}/秒、ロット ${r.lots ?? "-"}、グループ ${r.groups ?? "-"}、交互投入 ${r.interleave ?? "-"}`,
    `- 観測値: ${j(km)}`,
  ];
  if (r.v1) lines.push(`  - V1: ${j(r.v1)}`);
  if (r.order) lines.push(`  - 順序: ${j(r.order)}`);
  if (r.order_by_start_ms) lines.push(`  - 順序（開始時刻基準）: ${j(r.order_by_start_ms)}`);
  if (r.parallelism) lines.push(`  - 並列度: ${j(r.parallelism)}`);
  if (r.v4) lines.push(`  - V4: ${j(r.v4)}`);
  if (r.metrics) lines.push(`  - CloudWatch: ${j(r.metrics)}`);
  return lines.join("\n");
}

function summaryBlock(planName: string, runs: Record<string, any>[]): string {
  const byCond = new Map<string, Record<string, any>[]>();
  for (const r of runs) byCond.set(r.condition, [...(byCond.get(r.condition) ?? []), r]);
  const metricNames = [...new Set(runs.flatMap((r) => Object.keys(keyMetrics(r))))].filter((k) => runs.some((r) => keyMetrics(r)[k] !== undefined));
  const rows = [`| 条件 | 回数 | ${metricNames.map((m) => `${m}（平均 [最小, 最大]）`).join(" | ")} | 判定 |`, `|---|---|${metricNames.map(() => "---").join("|")}|---|`];
  for (const [c, rs] of [...byCond].sort()) {
    const cells = metricNames.map((m) => {
      const s = summarize(rs.map((r) => keyMetrics(r)[m]));
      return s.n ? `${s.mean} [${s.min}, ${s.max}]` : "-";
    });
    rows.push(`| ${c} | ${rs.length} | ${cells.join(" | ")} | ${rs.length >= 3 ? "3 回以上" : "**傾向**（3 回未満）"} |`);
  }
  return `条件ごとの集計（${planName}）\n\n${rows.join("\n")}`;
}

function main() {
  const { values: v } = parseArgs({ options: { plan: { type: "string" }, out: { type: "string", default: OUT }, all: { type: "boolean", default: false } } });
  let names: string[];
  if (v.all) names = [...new Set(readdirSync(DATA_DIR).filter((f) => f.endsWith(".json") && !f.includes(".state") && !f.startsWith("campaign-")).map((f) => JSON.parse(readFileSync(`${DATA_DIR}/${f}`, "utf8")).plan).filter(Boolean))] as string[];
  else if (v.plan) names = [parsePlan(readFileSync(v.plan, "utf8")).plan];
  else {
    console.log("Usage: npm run report -- --plan plans/<file>.yaml   (or --all)");
    process.exit(1);
  }
  let doc = existsSync(v.out as string) ? readFileSync(v.out as string, "utf8") : HEADER;
  for (const name of names) {
    const runs = readdirSync(DATA_DIR)
      .filter((f) => f.endsWith(".json") && !f.includes(".state") && !f.startsWith("campaign-"))
      .map((f) => JSON.parse(readFileSync(`${DATA_DIR}/${f}`, "utf8")) as Record<string, any>)
      .filter((r) => r.plan === name)
      .sort((a, b) => (a.rep - b.rep) || String(a.condition).localeCompare(String(b.condition)));
    if (runs.length === 0) {
      console.log(`no data for plan ${name}`);
      continue;
    }
    doc = upsertGenerated(doc, `plan:${name}`, summaryBlock(name, runs), `## ${name}`, "**まとめ・解釈**: TODO(interpretation)\n\n**残る交絡**: TODO(confounds)");
    for (const r of runs) {
      doc = upsertGenerated(doc, `run:${r.run_id}`, trialBlock(r), `### ${r.run_id}`, "**解釈**: TODO(interpretation)\n\n**残る交絡**: TODO(confounds)");
    }
    console.log(`${name}: ${runs.length} runs written`);
  }
  mkdirSync("docs/poc", { recursive: true });
  writeFileSync(v.out as string, doc);
  console.log(`wrote ${v.out}`);
}

main();
