import * as cdk from "aws-cdk-lib";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from "constructs";
import { fileURLToPath } from "node:url";

export interface WorkerFunctionProps {
  functionName: string;
  table: dynamodb.ITable;
  timeoutSec: number;
  environment: Record<string, string>;
}

const ENTRY = fileURLToPath(new URL("../../src/lambda/handler.ts", import.meta.url));

/** The same handler code is deployed once per reader so that per-function metrics do not mix. */
export class WorkerFunction extends Construct {
  public readonly fn: NodejsFunction;

  constructor(scope: Construct, id: string, props: WorkerFunctionProps) {
    super(scope, id);
    const logGroup = new logs.LogGroup(this, "Logs", {
      logGroupName: `/aws/lambda/${props.functionName}`,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.fn = new NodejsFunction(this, "Fn", {
      functionName: props.functionName,
      entry: ENTRY,
      handler: "handler",
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: cdk.Duration.seconds(props.timeoutSec),
      logGroup,
      environment: { TABLE_NAME: props.table.tableName, ...props.environment },
      bundling: { minify: false, sourceMap: false, target: "node22" },
    });
    // least privilege: only the actions the worker uses, only on the ledger table
    props.table.grant(this.fn, "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:GetItem");
  }
}
