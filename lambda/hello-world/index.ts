import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
const Parser = require('rss-parser');
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

interface RssFeed {
  name: string;
  url: string;
  category: string;
  enabled: boolean;
}

interface RssConfig {
  feeds: RssFeed[];
  settings: {
    refresh_interval_minutes: number;
    max_articles_per_feed: number;
    timeout_seconds: number;
  };
}

export interface ArticleItem {
  title: string;
  link: string;
  pubDate: string;
  contentSnippet?: string;
  category: string;
  feedName: string;
  guid?: string;
  creator?: string;
  isoDate?: string;
}

export interface ArticleRecord {
  url: string;
  title: string;
  pubDate: string;
  content?: string;
  category: string;
  feedName: string;
  feedUrl: string;
  guid?: string;
  creator?: string;
  isoDate?: string;
  crawlDate: string;
  createdAt: string;
  updatedAt: string;
}

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const ARTICLES_TABLE_NAME = process.env.ARTICLES_TABLE_NAME!;

function loadRssConfig(): RssConfig {
  try {
    const configPath = path.join(__dirname, 'rss-feeds.yaml');
    const configFile = fs.readFileSync(configPath, 'utf8');
    return yaml.load(configFile) as RssConfig;
  } catch (error) {
    console.error('Error loading RSS config:', error);
    throw new Error('Failed to load RSS configuration');
  }
}

function isToday(date: Date): boolean {
  const today = new Date();
  return date.toDateString() === today.toDateString();
}

export async function saveArticlesToDynamoDB(articles: ArticleItem[], feedUrl: string): Promise<number> {
  let savedCount = 0;
  const currentTime = new Date().toISOString();
  
  for (const article of articles) {
    try {
      const record: ArticleRecord = {
        url: article.link,
        title: article.title,
        pubDate: article.pubDate,
        content: article.contentSnippet,
        category: article.category,
        feedName: article.feedName,
        feedUrl: feedUrl,
        guid: article.guid,
        creator: article.creator,
        isoDate: article.isoDate,
        crawlDate: currentTime,
        createdAt: currentTime,
        updatedAt: currentTime
      };

      const command = new PutCommand({
        TableName: ARTICLES_TABLE_NAME,
        Item: record,
        ConditionExpression: 'attribute_not_exists(#url)',
        ExpressionAttributeNames: {
          '#url': 'url'
        }
      });

      await docClient.send(command);
      savedCount++;
      console.log(`Saved article: ${article.title}`);
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        console.log(`Article already exists, updating: ${article.title}`);
        try {
          const updateCommand = new PutCommand({
            TableName: ARTICLES_TABLE_NAME,
            Item: {
              url: article.link,
              title: article.title,
              pubDate: article.pubDate,
              content: article.contentSnippet,
              category: article.category,
              feedName: article.feedName,
              feedUrl: feedUrl,
              guid: article.guid,
              creator: article.creator,
              isoDate: article.isoDate,
              crawlDate: currentTime,
              updatedAt: currentTime
            }
          });
          await docClient.send(updateCommand);
          console.log(`Updated existing article: ${article.title}`);
        } catch (updateError) {
          console.error(`Error updating article ${article.title}:`, updateError);
        }
      } else {
        console.error(`Error saving article ${article.title}:`, error);
      }
    }
  }
  
  return savedCount;
}

export async function fetchRssFeed(feed: RssFeed, parser: any, maxArticles: number, timeoutMs: number): Promise<ArticleItem[]> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    const response = await fetch(feed.url, {
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const xml = await response.text();
    const parsedFeed = await parser.parseString(xml);
    
    const articles: ArticleItem[] = [];
    const items = parsedFeed.items?.slice(0, maxArticles) || [];
    
    for (const item of items) {
      if (item.pubDate) {
        const pubDate = new Date(item.pubDate);
        if (isToday(pubDate)) {
          articles.push({
            title: item.title || 'No title',
            link: item.link || '',
            pubDate: item.pubDate,
            contentSnippet: item.contentSnippet || item.content || '',
            category: feed.category,
            feedName: feed.name,
            guid: item.guid,
            creator: item.creator,
            isoDate: item.isoDate
          });
        }
      }
    }
    
    return articles;
  } catch (error) {
    console.error(`Error fetching RSS feed ${feed.name}:`, error);
    return [];
  }
}

async function ingestAllFeeds(config: RssConfig): Promise<{articles: ArticleItem[], savedCount: number}> {
  const parser = new Parser();
  const enabledFeeds = config.feeds.filter(feed => feed.enabled);
  const timeoutMs = config.settings.timeout_seconds * 1000;
  
  const feedPromises = enabledFeeds.map(feed => 
    fetchRssFeed(feed, parser, config.settings.max_articles_per_feed, timeoutMs)
  );
  
  const results = await Promise.allSettled(feedPromises);
  const allArticles: ArticleItem[] = [];
  let totalSavedCount = 0;
  
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const feed = enabledFeeds[i];
    
    if (result.status === 'fulfilled') {
      allArticles.push(...result.value);
      if (result.value.length > 0) {
        const savedCount = await saveArticlesToDynamoDB(result.value, feed.url);
        totalSavedCount += savedCount;
        console.log(`Saved ${savedCount} articles from ${feed.name}`);
      }
    } else {
      console.error(`Failed to fetch feed ${feed.name}:`, result.reason);
    }
  }
  
  const sortedArticles = allArticles.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  return { articles: sortedArticles, savedCount: totalSavedCount };
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Event: ', JSON.stringify(event, null, 2));

  try {
    const config = loadRssConfig();
    console.log('Starting RSS feed ingestion...');
    
    const result = await ingestAllFeeds(config);
    
    console.log(`Found ${result.articles.length} articles published today, saved ${result.savedCount} to database`);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        message: 'Pharma News Aggregator - Today\'s Articles',
        requestId: event.requestContext.requestId,
        timestamp: new Date().toISOString(),
        summary: {
          totalArticles: result.articles.length,
          savedToDatabase: result.savedCount,
          enabledFeeds: config.feeds.filter(feed => feed.enabled).length,
          totalFeeds: config.feeds.length,
          date: new Date().toDateString(),
        },
        articles: result.articles,
      }),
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