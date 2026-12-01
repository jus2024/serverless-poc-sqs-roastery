import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as pipes from "aws-cdk-lib/aws-pipes";
import * as sqs from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { NAMES } from "../names.js";

function pipeRole(scope: Construct, id: string, roleName: string, sources: sqs.IQueue[], target: lambda.IFunction): iam.Role {
  const role = new iam.Role(scope, id, {
    roleName,
    assumedBy: new iam.ServicePrincipal("pipes.amazonaws.com"),
  });
  role.addToPolicy(
    new iam.PolicyStatement({
      actions: ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
      resources: sources.map((q) => q.queueArn),
    }),
  );
  role.addToPolicy(new iam.PolicyStatement({ actions: ["lambda:InvokeFunction"], resources: [target.functionArn] }));
  return role;
}

export interface PipesProps {
  v1Source: sqs.IQueue;
  v1Target: lambda.IFunction;
  v4NoDlqSource: sqs.IQueue;
  v4SrcDlqSource: sqs.IQueue;
  v4Target: lambda.IFunction;
}

/**
 * V1's Pipe is NOT created here: whether a Pipe can be created with a visibility timeout shorter than the
 * processing time is part of the experiment (`ops pipe create-v1`). Only its role is prepared.
 *
 * V4's two Pipes are created STOPPED. The Pipes API has no DLQ setting for SQS sources (DeadLetterConfig exists
 * only for DynamoDB/Kinesis sources), so the comparison is: source queue without a redrive policy vs. with one.
 */
export class Pipes extends Construct {
  public readonly v1Role: iam.Role;
  public readonly v4Role: iam.Role;

  constructor(scope: Construct, id: string, p: PipesProps) {
    super(scope, id);
    this.v1Role = pipeRole(this, "V1Role", NAMES.v1PipeRole, [p.v1Source], p.v1Target);
    this.v4Role = pipeRole(this, "V4Role", `${NAMES.pipes.v4NoDlq}-role`, [p.v4NoDlqSource, p.v4SrcDlqSource], p.v4Target);

    const mk = (cid: string, name: string, source: sqs.IQueue) =>
      new pipes.CfnPipe(this, cid, {
        name,
        roleArn: this.v4Role.roleArn,
        source: source.queueArn,
        target: p.v4Target.functionArn,
        desiredState: "STOPPED",
        sourceParameters: { sqsQueueParameters: { batchSize: 10 } },
        targetParameters: { lambdaFunctionParameters: { invocationType: "REQUEST_RESPONSE" } },
      });
    mk("V4NoDlq", NAMES.pipes.v4NoDlq, p.v4NoDlqSource);
    mk("V4SrcDlq", NAMES.pipes.v4SrcDlq, p.v4SrcDlqSource);
  }
}
