#!/bin/bash

# Deployment script for Pharma News Aggregator
# Usage: ./deploy.sh [environment] [region]
# Examples:
#   ./deploy.sh dev
#   ./deploy.sh prod eu-west-1
#   ./deploy.sh staging us-east-1

# Set default values
ENVIRONMENT=${1:-dev}
REGION=${2:-eu-central-1}

echo "🚀 Deploying Pharma News Aggregator to ${ENVIRONMENT} environment in ${REGION} region..."

# Build the project
echo "📦 Building TypeScript..."
npx tsc

# Deploy using CDK
echo "☁️  Deploying to AWS..."
npx cdk deploy \
  --context environment=${ENVIRONMENT} \
  --context region=${REGION} \
  --require-approval never

echo "✅ Deployment completed!"
echo "Environment: ${ENVIRONMENT}"
echo "Region: ${REGION}"
echo "Stack Name: PharmaNewsAggregatorStack-${ENVIRONMENT}"