#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { PharmaNewsAggregatorStack } from '../lib/pharma-news-aggregator-stack';

const app = new cdk.App();

// Get environment from context or default to 'dev'
const environment = app.node.tryGetContext('environment') || 'dev';
const region = app.node.tryGetContext('region') || process.env.CDK_DEFAULT_REGION || 'eu-central-1';

new PharmaNewsAggregatorStack(app, `PharmaNewsAggregatorStack-${environment}`, {
  env: { 
    account: process.env.CDK_DEFAULT_ACCOUNT, 
    region: region 
  },
  environment: environment,
});