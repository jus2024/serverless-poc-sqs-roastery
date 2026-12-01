import * as cdk from "aws-cdk-lib";
import { REGION } from "../src/core/region.js";
import { SqsRoasteryPocStack } from "../lib/stack.js";

const app = new cdk.App();

// The region is pinned: this PoC runs in us-west-2 (Oregon) regardless of the profile's default region.
// The account comes from the active AWS profile at deploy time (never written to the repo).
new SqsRoasteryPocStack(app, "SqsRoasteryPocStack", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: REGION },
});

cdk.Tags.of(app).add("project", "sqs-roastery-poc");
