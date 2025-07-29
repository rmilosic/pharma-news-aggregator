import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import Parser from 'rss-parser';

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

interface ArticleItem {
  title: string;
  link: string;
  pubDate: string;
  contentSnippet?: string;
  category: string;
  feedName: string;
}

function loadRssConfig(): RssConfig {
  try {
    const configPath = path.join(__dirname, '../../rss-feeds.yaml');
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

async function fetchRssFeed(feed: RssFeed, parser: Parser, maxArticles: number, timeoutMs: number): Promise<ArticleItem[]> {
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
            feedName: feed.name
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

async function ingestAllFeeds(config: RssConfig): Promise<ArticleItem[]> {
  const parser = new Parser();
  const enabledFeeds = config.feeds.filter(feed => feed.enabled);
  const timeoutMs = config.settings.timeout_seconds * 1000;
  
  const feedPromises = enabledFeeds.map(feed => 
    fetchRssFeed(feed, parser, config.settings.max_articles_per_feed, timeoutMs)
  );
  
  const results = await Promise.allSettled(feedPromises);
  const allArticles: ArticleItem[] = [];
  
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      allArticles.push(...result.value);
    } else {
      console.error(`Failed to fetch feed ${enabledFeeds[index].name}:`, result.reason);
    }
  });
  
  return allArticles.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Event: ', JSON.stringify(event, null, 2));

  try {
    const config = loadRssConfig();
    console.log('Starting RSS feed ingestion...');
    
    const todaysArticles = await ingestAllFeeds(config);
    
    console.log(`Found ${todaysArticles.length} articles published today`);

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
          totalArticles: todaysArticles.length,
          enabledFeeds: config.feeds.filter(feed => feed.enabled).length,
          totalFeeds: config.feeds.length,
          date: new Date().toDateString(),
        },
        articles: todaysArticles,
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