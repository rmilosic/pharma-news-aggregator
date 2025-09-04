import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';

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

    // Lambda function
    const pharmaNewsFeedFunction = new lambda.Function(this, 'PharmaNewsFeedFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      code: lambda.Code.fromAsset('lambda/pharma-news-feed'),
      handler: 'index.handler',
      timeout: cdk.Duration.seconds(30),
      environment: {
        ARTICLES_TABLE_NAME: articlesTable.tableName,
      },
    });

    // Grant Lambda permissions to read/write to DynamoDB table
    articlesTable.grantReadWriteData(pharmaNewsFeedFunction);

    // API Gateway
 
    const api = new apigateway.RestApi(this, 'PharmaNewsFeedApi', {
      restApiName: `Pharma News Aggregator API - ${props.environment}`,
      description: `Pharma news aggregation service for ${props.environment} environment.`,
    });

    const pharmaNewsFeedIntegration = new apigateway.LambdaIntegration(pharmaNewsFeedFunction, {
      requestTemplates: { 'application/json': '{ "statusCode": "200" }' },
    });

    api.root.addMethod('GET', pharmaNewsFeedIntegration);
  }
}
