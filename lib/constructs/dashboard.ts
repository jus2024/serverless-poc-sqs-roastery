import * as cdk from "aws-cdk-lib";
import * as cw from "aws-cdk-lib/aws-cloudwatch";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { NAMES } from "../names.js";

export interface DashboardProps {
  functions: lambda.IFunction[];
  queues: sqs.IQueue[];
  dlqs: sqs.IQueue[];
}

const PIPES_NS = "AWS/EventBridge/Pipes";
const P1 = cdk.Duration.minutes(1);

export class Dashboard extends Construct {
  constructor(scope: Construct, id: string, p: DashboardProps) {
    super(scope, id);
    const d = new cw.Dashboard(this, "Dashboard", { dashboardName: NAMES.dashboard });
    const fm = (m: (f: lambda.IFunction) => cw.IMetric) => p.functions.map(m);
    const pipeNames = [NAMES.pipes.v1, NAMES.pipes.v4NoDlq, NAMES.pipes.v4SrcDlq];
    const pm = (metricName: string, statistic = "Sum") =>
      pipeNames.map((PipeName) => new cw.Metric({ namespace: PIPES_NS, metricName, dimensionsMap: { PipeName }, statistic, period: P1 }));

    d.addWidgets(
      new cw.GraphWidget({ title: "Lambda Invocations", left: fm((f) => f.metricInvocations({ period: P1 })), width: 12 }),
      new cw.GraphWidget({ title: "Lambda Errors (V1 expects 0)", left: fm((f) => f.metricErrors({ period: P1 })), width: 12 }),
    );
    d.addWidgets(
      new cw.GraphWidget({
        title: "Lambda ConcurrentExecutions (max)",
        left: p.functions.map(
          (f) => new cw.Metric({ namespace: "AWS/Lambda", metricName: "ConcurrentExecutions", dimensionsMap: { FunctionName: f.functionName }, statistic: "Maximum", period: P1 }),
        ),
        width: 12,
      }),
      new cw.GraphWidget({ title: "Lambda Duration (max)", left: fm((f) => f.metricDuration({ period: P1, statistic: "Maximum" })), width: 12 }),
    );
    d.addWidgets(
      new cw.GraphWidget({ title: "SQS NumberOfMessagesReceived", left: p.queues.map((q) => q.metricNumberOfMessagesReceived({ period: P1 })), width: 12 }),
      new cw.GraphWidget({ title: "SQS NumberOfMessagesSent", left: p.queues.map((q) => q.metricNumberOfMessagesSent({ period: P1 })), width: 12 }),
    );
    d.addWidgets(
      new cw.GraphWidget({ title: "SQS visible (backlog)", left: p.queues.map((q) => q.metricApproximateNumberOfMessagesVisible({ period: P1, statistic: "Maximum" })), width: 12 }),
      new cw.GraphWidget({ title: "SQS not visible (in flight)", left: p.queues.map((q) => q.metricApproximateNumberOfMessagesNotVisible({ period: P1, statistic: "Maximum" })), width: 12 }),
    );
    d.addWidgets(
      new cw.GraphWidget({ title: "DLQ visible", left: p.dlqs.map((q) => q.metricApproximateNumberOfMessagesVisible({ period: P1, statistic: "Maximum" })), width: 12 }),
      new cw.GraphWidget({
        title: "Pipes Concurrency / Invocations / Throttled",
        // Concurrency has no PipeName dimension in practice (see packing-batch §4.11)
        left: [new cw.Metric({ namespace: PIPES_NS, metricName: "Concurrency", statistic: "Maximum", period: P1 })],
        right: [...pm("Invocations"), ...pm("ExecutionThrottled")],
        width: 12,
      }),
    );
  }
}
