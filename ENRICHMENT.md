# Article Enrichment System

This document describes the AI-powered article enrichment system that automatically adds structured metadata to pharmaceutical news articles using Large Language Models (LLMs).

## Overview

The enrichment system runs daily to process articles stored in DynamoDB and adds rich metadata using Claude AI. It extracts key information like companies, drugs, therapeutic areas, sentiment, and relevance scores.

## Architecture

### Components

1. **Article Enrichment Lambda** (`lambda/article-enrichment/`)
   - Processes unenriched articles from DynamoDB
   - Calls Claude API to generate metadata
   - Updates articles with enriched data
   - Runs daily via EventBridge scheduler

2. **EventBridge Schedule**
   - Triggers enrichment daily at 10:00 AM UTC (1 hour after feed ingestion)
   - Rule name: `article-enrichment-daily-{environment}`

### Data Model

#### EnrichedMetadata Structure
```typescript
interface EnrichedMetadata {
  summary: string;                    // 2-3 sentence executive summary
  keyFindings: string[];              // Important findings (max 5)
  therapeuticAreas: string[];         // Medical areas mentioned (max 10)
  companies: string[];                // Companies mentioned (max 10)
  activeSubstances: string[];         // Drugs/treatments mentioned (max 10)
  sentiment: 'positive' | 'negative' | 'neutral';  // Overall industry sentiment
  significance: 'high' | 'medium' | 'low';         // Impact assessment
  topics: string[];                   // High-level categories (max 5)
  relevanceScore: number;             // 0-1 score for pharma industry relevance
}
```

#### Updated Article Record
```typescript
interface ArticleRecord {
  // ... existing fields ...
  enrichedMetadata?: EnrichedMetadata;
  enrichedAt?: string;               // ISO timestamp of enrichment
  enrichmentVersion?: string;        // Version for schema evolution
}
```

## Configuration

### Environment Variables

Set these environment variables for the enrichment lambda:

```bash
ARTICLES_TABLE_NAME=pharma-news-articles-{environment}
ANTHROPIC_API_KEY=your-claude-api-key
AWS_REGION=us-east-1
```

### Enrichment Settings

Configuration is stored in `lambda/article-enrichment/enrichment-config.yaml`:

```yaml
enrichment:
  settings:
    batch_size: 25                    # Articles per scan batch
    max_articles_per_run: 100        # Max articles per execution
    api_delay_ms: 1000               # Delay between API calls
    model_version: "claude-3-haiku-20240307"
    enrichment_version: "1.0"
  
  filters:
    min_content_length: 50           # Skip short articles
    max_key_findings: 5              # Limit array sizes
    # ... other limits
```

## Deployment

### Prerequisites

1. **Anthropic API Key**: Sign up at [Anthropic Console](https://console.anthropic.com/)
2. **Set Environment Variable**: 
   ```bash
   export ANTHROPIC_API_KEY="your-api-key-here"
   ```

### Deploy with CDK

```bash
# Deploy to development
npm run deploy:dev

# Deploy to production  
npm run deploy:prod
```

The CDK stack automatically:
- Creates the enrichment Lambda function
- Sets up IAM permissions for DynamoDB access
- Creates EventBridge rule for daily scheduling
- Configures environment variables

## Usage

### Automatic Processing

- Articles are automatically enriched daily at 10:00 AM UTC
- Only unenriched articles are processed
- Processing is limited to 100 articles per execution
- Failed enrichments are logged but don't stop processing

### Manual Trigger

You can manually trigger enrichment:

```bash
# Via AWS CLI
aws lambda invoke --function-name ArticleEnrichmentFunction output.json

# Via API Gateway (if exposed)
curl -X GET https://your-api-gateway-url/enrichment
```

### Rate Limiting

The system includes rate limiting to respect API quotas:
- 1 second delay between API calls
- Batch processing (25 articles per DynamoDB scan)
- Maximum 100 articles per execution

## Monitoring

### CloudWatch Logs

Monitor enrichment progress via CloudWatch logs:
- Function name: `ArticleEnrichmentFunction`
- Log group: `/aws/lambda/ArticleEnrichmentFunction`

### Key Metrics

Track these metrics:
- Articles processed per run
- Success/failure rates
- API response times
- DynamoDB read/write units

## Error Handling

### API Failures
- Individual article failures don't stop batch processing
- Failed enrichments return default metadata
- Errors are logged for debugging

### Rate Limits
- Built-in delays prevent hitting API limits
- Exponential backoff can be added for retries

### DynamoDB Errors
- Conditional writes prevent duplicate enrichments
- Update failures are logged and retried on next run

## Schema Evolution

### Versioning
- `enrichmentVersion` field tracks schema versions
- Allows for backward compatibility during updates
- Can trigger re-enrichment when version changes

### Adding New Fields
1. Update `EnrichedMetadata` interface
2. Modify Claude prompt to extract new data  
3. Increment `enrichment_version` in config
4. Deploy updated Lambda

## Cost Considerations

### Claude API Costs
- Haiku model: ~$0.25 per 1M input tokens
- Average article: ~500 tokens
- Cost per article: ~$0.000125
- Daily processing of 100 articles: ~$0.0125

### AWS Costs
- Lambda execution: ~$0.0000002 per 100ms
- DynamoDB: Pay-per-request pricing
- EventBridge: $0.000001 per event

## Security

### API Key Management
- Store Anthropic API key in environment variables
- Consider AWS Secrets Manager for production
- Rotate keys regularly

### IAM Permissions
- Lambda has minimal required DynamoDB permissions
- No public internet access beyond API calls
- CloudWatch logging enabled for auditing

## Troubleshooting

### Common Issues

1. **API Key Errors**
   ```
   Error: Claude API error: 401 Unauthorized
   ```
   - Verify ANTHROPIC_API_KEY is set correctly
   - Check API key hasn't expired

2. **DynamoDB Permissions**
   ```
   Error: User is not authorized to perform: dynamodb:UpdateItem
   ```
   - Verify Lambda execution role has DynamoDB permissions
   - Check table name environment variable

3. **Timeout Errors**
   ```
   Error: Task timed out after 900.00 seconds
   ```
   - Reduce batch size or max articles per run
   - Increase Lambda timeout (max 15 minutes)

### Debugging Tips

1. Check CloudWatch logs for detailed error messages
2. Test individual articles with smaller batches
3. Verify DynamoDB table structure matches expected schema
4. Test API connectivity with curl/Postman

## Future Enhancements

### Planned Features
- Support for multiple LLM providers (GPT-4, etc.)
- Custom prompts per article category
- Batch API calls for efficiency
- Real-time enrichment for high-priority articles
- A/B testing different prompts

### Performance Improvements
- Parallel processing with multiple Lambda instances
- Caching frequently extracted entities
- Incremental enrichment for updated articles
- Smart batching based on article length