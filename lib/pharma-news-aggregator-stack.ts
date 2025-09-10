import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';

interface PharmaNewsAggregatorStackProps extends cdk.StackProps {
  environment: string;
}

export class PharmaNewsAggregatorStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: PharmaNewsAggregatorStackProps) {
    super(scope, id, props);

    // DynamoDB table for storing articles
    const articlesTable = new dynamodb.Table(this, 'ArticlesTable', {
      tableName: `pharma-news-articles-${props.environment}`,
      partitionKey: {
        name: 'url',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecovery: true,
    });

    // Lambda function for RSS feed ingestion
    const pharmaNewsFeedFunction = new lambda.Function(this, 'PharmaNewsFeedFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromAsset('lambda/pharma-news-feed'),
      handler: 'index.handler',
      timeout: cdk.Duration.seconds(30),
      environment: {
        ARTICLES_TABLE_NAME: articlesTable.tableName,
      },
    });

    // Lambda function for article enrichment
    const articleEnrichmentFunction = new lambda.Function(this, 'ArticleEnrichmentFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromAsset('lambda/article-enrichment'),
      handler: 'index.handler',
      timeout: cdk.Duration.minutes(15), // Longer timeout for LLM processing
      environment: {
        ARTICLES_TABLE_NAME: articlesTable.tableName,
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '', // Set this in your environment
      },
    });

    // Grant Lambda permissions to read/write to DynamoDB table
    articlesTable.grantReadWriteData(pharmaNewsFeedFunction);
    articlesTable.grantReadWriteData(articleEnrichmentFunction);

    // API Gateway
 
    const api = new apigateway.RestApi(this, 'PharmaNewsFeedApi', {
      restApiName: `Pharma News Aggregator API - ${props.environment}`,
      description: `Pharma news aggregation service for ${props.environment} environment.`,
    });

    const pharmaNewsFeedIntegration = new apigateway.LambdaIntegration(pharmaNewsFeedFunction, {
      requestTemplates: { 'application/json': '{ "statusCode": "200" }' },
    });

    api.root.addMethod('GET', pharmaNewsFeedIntegration);

    // EventBridge rule to trigger Lambda daily at 9 AM UTC
    const dailyScheduleRule = new events.Rule(this, 'DailyPharmaNewsFeedRule', {
      ruleName: `pharma-news-feed-daily-${props.environment}`,
      description: 'Trigger pharma news feed aggregation daily at 9 AM UTC',
      schedule: events.Schedule.cron({ minute: '0', hour: '9' }),
    });

    // Add the Lambda function as a target for the EventBridge rule
    dailyScheduleRule.addTarget(new targets.LambdaFunction(pharmaNewsFeedFunction));

    // EventBridge rule to trigger article enrichment daily at 10 AM UTC (1 hour after ingestion)
    const dailyEnrichmentRule = new events.Rule(this, 'DailyArticleEnrichmentRule', {
      ruleName: `article-enrichment-daily-${props.environment}`,
      description: 'Trigger article enrichment daily at 10 AM UTC',
      schedule: events.Schedule.cron({ minute: '0', hour: '10' }),
    });

    // Add the enrichment Lambda function as a target
    dailyEnrichmentRule.addTarget(new targets.LambdaFunction(articleEnrichmentFunction));
  }
}
