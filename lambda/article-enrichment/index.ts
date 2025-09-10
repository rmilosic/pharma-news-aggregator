import { APIGatewayProxyEvent, APIGatewayProxyResult, ScheduledEvent } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

// Import shared types
import { 
  ArticleRecord, 
  EnrichedMetadata, 
  ProcessingResult,
  EnrichmentResponse 
} from '../../shared/types';

// Import LangChain services
import { LLMService, ModelConfig } from './llm-service';
import { PromptRegistry } from './prompts';

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const ARTICLES_TABLE_NAME = process.env.ARTICLES_TABLE_NAME!;

// Initialize LLM service with configuration from environment variables
const modelConfig: ModelConfig = {
  provider: (process.env.LLM_PROVIDER as 'anthropic' | 'openai') || 'anthropic',
  model: process.env.LLM_MODEL || 'claude-3-haiku-20240307',
  temperature: parseFloat(process.env.LLM_TEMPERATURE || '0'),
  maxTokens: parseInt(process.env.LLM_MAX_TOKENS || '1000'),
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY
};

const llmService = new LLMService(modelConfig);

// Get the prompt template (default to 'v2' for better performance)
const enrichmentPrompt = PromptRegistry.getPrompt(process.env.ENRICHMENT_PROMPT || 'v2');

async function enrichArticleWithLLM(title: string, content: string): Promise<EnrichedMetadata> {
  try {
    console.log(`Using LLM service: ${llmService.getModelInfo().provider}/${llmService.getModelInfo().model}`);
    return await llmService.enrichArticle(title, content, enrichmentPrompt);
  } catch (error) {
    console.error('Error enriching article with LLM service:', error);
    throw error;
  }
}

async function enrichArticle(article: ArticleRecord): Promise<boolean> {
  try {
    // Skip if already enriched (version check can be added later)
    if (article.enrichedMetadata) {
      console.log(`Article already enriched: ${article.title}`);
      return true;
    }

    // Combine title and content for analysis
    const contentToAnalyze = `${article.title}\n\n${article.content || ''}`;
    
    if (contentToAnalyze.trim().length < 50) {
      console.log(`Skipping article with insufficient content: ${article.title}`);
      return false;
    }

    console.log(`Enriching article: ${article.title}`);
    
    // Get enriched metadata using LLM service
    const enrichedMetadata = await enrichArticleWithLLM(article.title, contentToAnalyze);
    
    // Update article in DynamoDB
    const updateCommand = new UpdateCommand({
      TableName: ARTICLES_TABLE_NAME,
      Key: { url: article.url },
      UpdateExpression: 'SET enrichedMetadata = :metadata, enrichedAt = :enrichedAt, enrichmentVersion = :version, updatedAt = :updatedAt',
      ExpressionAttributeValues: {
        ':metadata': enrichedMetadata,
        ':enrichedAt': new Date().toISOString(),
        ':version': '2.0-llm-service',
        ':updatedAt': new Date().toISOString()
      }
    });

    await docClient.send(updateCommand);
    console.log(`Successfully enriched article: ${article.title}`);
    return true;
  } catch (error) {
    console.error(`Error enriching article ${article.title}:`, error);
    return false;
  }
}

async function scanUnenrichedArticles(): Promise<ArticleRecord[]> {
  const articles: ArticleRecord[] = [];
  let lastEvaluatedKey: any = undefined;

  do {
    const params = {
      TableName: ARTICLES_TABLE_NAME,
      FilterExpression: 'attribute_not_exists(enrichedMetadata)',
      Limit: 25, // Process in batches
      ExclusiveStartKey: lastEvaluatedKey
    };

    const result = await docClient.send(new ScanCommand(params));
    
    if (result.Items) {
      articles.push(...result.Items as ArticleRecord[]);
    }
    
    lastEvaluatedKey = result.LastEvaluatedKey;
  } while (lastEvaluatedKey && articles.length < 100); // Limit to 100 articles per run

  return articles;
}

async function processArticleEnrichment(): Promise<ProcessingResult> {
  console.log('Starting article enrichment process...');
  
  // Get articles that haven't been enriched
  const unenrichedArticles = await scanUnenrichedArticles();
  console.log(`Found ${unenrichedArticles.length} unenriched articles`);

  if (unenrichedArticles.length === 0) {
    return { processed: 0, successful: 0, failed: 0 };
  }

  let successful = 0;
  let failed = 0;

  // Process articles sequentially to avoid rate limits
  for (const article of unenrichedArticles) {
    const success = await enrichArticle(article);
    if (success) {
      successful++;
    } else {
      failed++;
    }
    
    // Add delay between API calls to respect rate limits
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return {
    processed: unenrichedArticles.length,
    successful,
    failed
  };
}

export const handler = async (
  event: ScheduledEvent | APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Event: ', JSON.stringify(event, null, 2));

  try {
    const result = await processArticleEnrichment();
    
    console.log(`Enrichment complete: ${result.successful}/${result.processed} articles enriched successfully`);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        message: 'Article enrichment process completed',
        timestamp: new Date().toISOString(),
        results: result,
      } as EnrichmentResponse),
    };
  } catch (error) {
    console.error('Handler error:', error);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};