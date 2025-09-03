# Deployment Guide

## Environment Configuration

The application supports multiple environments with configurable regions. Default region is `eu-central-1`.

## Deployment Methods

### Method 1: Using npm scripts (Recommended)

```bash
# Deploy to dev environment (default)
npm run deploy:dev

# Deploy to staging environment
npm run deploy:staging

# Deploy to prod environment
npm run deploy:prod
```

### Method 2: Using deployment script

```bash
# Deploy to dev environment in default region (eu-central-1)
./deploy.sh dev

# Deploy to prod environment in eu-west-1
./deploy.sh prod eu-west-1

# Deploy to staging environment in us-east-1
./deploy.sh staging us-east-1
```

### Method 3: Using CDK directly

```bash
# Deploy to dev environment
npx cdk deploy --context environment=dev --require-approval never

# Deploy to specific environment and region
npx cdk deploy --context environment=prod --context region=eu-west-1 --require-approval never
```

## Environment Resources

Each environment creates:
- DynamoDB Table: `pharma-news-articles-{environment}`
- Lambda Function: `PharmaNewsAggregatorStack-{environment}-HelloWorldFunction`
- API Gateway: `Pharma News Aggregator API - {environment}`
- Stack Name: `PharmaNewsAggregatorStack-{environment}`

## Examples

```bash
# Development deployment
npm run deploy:dev
# Creates: pharma-news-articles-dev, PharmaNewsAggregatorStack-dev

# Production deployment
./deploy.sh prod eu-west-1  
# Creates: pharma-news-articles-prod, PharmaNewsAggregatorStack-prod

# Staging deployment
npx cdk deploy --context environment=staging --context region=us-east-1
# Creates: pharma-news-articles-staging, PharmaNewsAggregatorStack-staging
```

## Prerequisites

1. AWS CLI configured with appropriate credentials
2. CDK CLI installed
3. Node.js and npm installed
4. Run `npm install` to install dependencies

## Testing Deployment

After deployment, you can test the Lambda function by accessing the API Gateway endpoint that will be output in the deployment logs.