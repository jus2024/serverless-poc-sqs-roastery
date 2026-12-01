import * as logs from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { PREFIX } from "../names.js";

/** `run_id` filter lines contain RUN_ID_HERE: edit it in the console before running. */
const RUN = `filter run_id = "RUN_ID_HERE"`;

export const QUERIES: { name: string; query: string }[] = [
  {
    name: "v1/duplicates",
    query: `fields @timestamp, business_key, reader_type, env_id, receive_count
| filter event = "process_end"
| ${RUN}
| stats count(*) as n, min(start_ms) as first_start, max(start_ms) as last_start by business_key
| filter n > 1
| sort n desc`,
  },
  {
    name: "v1/receive-count",
    query: `filter event = "process_start"
| ${RUN}
| stats count(*) as n by receive_count
| sort receive_count asc`,
  },
  {
    name: "v1/idempotent-skips",
    query: `filter event = "idempotent_skip"
| ${RUN}
| stats count(*) as skips by reader_type`,
  },
  {
    name: "v2/transitions",
    query: `filter event = "invalid_transition"
| ${RUN}
| stats count(*) as n by transition, reader_type`,
  },
  {
    name: "v3/group-order",
    query: `filter event = "process_start" and ispresent(machine_id)
| ${RUN}
| fields @timestamp, machine_id, business_key, start_ms
| sort machine_id asc, start_ms asc
| limit 10000`,
  },
  {
    name: "v3/throughput",
    query: `filter event = "process_end"
| ${RUN}
| stats count(*) as processed by bin(1s)
| sort @timestamp asc`,
  },
  {
    name: "v4/poison-receives",
    query: `filter event = "poison_failed"
| ${RUN}
| stats count(*) as attempts, max(receive_count) as max_receive_count, min(@timestamp) as first_seen, max(@timestamp) as last_seen by business_key`,
  },
  {
    name: "v4/throughput-by-machine",
    query: `filter event = "process_end" and ispresent(machine_id)
| ${RUN}
| stats count(*) as processed by machine_id, bin(10s)
| sort @timestamp asc`,
  },
];

export class SavedQueries extends Construct {
  constructor(scope: Construct, id: string, logGroupNames: string[]) {
    super(scope, id);
    QUERIES.forEach((q, i) => {
      new logs.CfnQueryDefinition(this, `Q${i}`, {
        name: `${PREFIX.replace(/-$/, "")}/${q.name}`,
        queryString: q.query,
        logGroupNames,
      });
    });
  }
}
