export const PREFIX = "sqsrp-";
import { REGION } from "../src/core/region.js";

export { REGION };

export const NAMES = {
  table: `${PREFIX}ledger`,
  dashboard: `${PREFIX}dashboard`,
  stack: "SqsRoasteryPocStack",
  queues: {
    v1: `${PREFIX}v1-inspect`,
    v2: `${PREFIX}v2-roast-std`,
    v3: `${PREFIX}v3-roast.fifo`,
    v3Dlq: `${PREFIX}v3-roast-dlq.fifo`,
    v3ht: `${PREFIX}v3-roast-ht.fifo`,
    v3htDlq: `${PREFIX}v3-roast-ht-dlq.fifo`,
    v4std: `${PREFIX}v4-roast-std`,
    v4stdDlq: `${PREFIX}v4-roast-std-dlq`,
    v4pipeNoDlq: `${PREFIX}v4-pipe-nodlq.fifo`,
  },
  functions: {
    v1Esm: `${PREFIX}v1-esm`,
    v1Pipe: `${PREFIX}v1-pipe`,
    v2Esm: `${PREFIX}v2-esm`,
    fifoEsm: `${PREFIX}fifo-esm`,
    v4StdEsm: `${PREFIX}v4-std-esm`,
    v4Pipe: `${PREFIX}v4-pipe`,
  },
  pipes: {
    /** created by `ops pipe create-v1` (outside CDK), uses the role below */
    v1: `${PREFIX}v1-pipe`,
    v4NoDlq: `${PREFIX}v4-pipe-nodlq`,
    v4SrcDlq: `${PREFIX}v4-pipe-srcdlq`,
  },
  v1PipeRole: `${PREFIX}v1-pipe-role`,
} as const;
