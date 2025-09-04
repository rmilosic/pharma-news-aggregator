import { fetchRssFeed, ArticleItem } from '../lambda/pharma-news-feed/index';
const Parser = require('rss-parser');
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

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

function loadRssFeeds(): RssFeed[] {
  const configPath = path.join(__dirname, '../lambda/pharma-news-feed/rss-feeds.yaml');
  const configFile = fs.readFileSync(configPath, 'utf8');
  const config = yaml.load(configFile) as RssConfig;
  return config.feeds;
}

const parser = new Parser();
const feeds = loadRssFeeds();
const timeoutMs = 30000; // 30 seconds
const maxArticles = 10;

describe('RSS Feed Validation Tests', () => {
  // Track failed feeds
  const failedFeeds: string[] = [];
  
  // Only test enabled feeds
  const enabledFeeds = feeds.filter(feed => feed.enabled);

  test.each(enabledFeeds)('should fetch and parse $name feed', async (feed) => {
    try {
      console.log(`Testing feed: ${feed.name} - ${feed.url}`);
      const result: ArticleItem[] = await fetchRssFeed(feed, parser, maxArticles, timeoutMs);

      // The function should return an array (even if empty)
      expect(Array.isArray(result)).toBe(true);
      
      console.log(`✅ ${feed.name}: Successfully fetched ${result.length} articles`);
      
      // If articles are returned, validate their structure
      if (result.length > 0) {
        const article = result[0];
        expect(article).toHaveProperty('title');
        expect(article).toHaveProperty('link');
        expect(article).toHaveProperty('pubDate');
        expect(article).toHaveProperty('category', feed.category);
        expect(article).toHaveProperty('feedName', feed.name);
        
        // Validate required fields are not empty
        expect(article.title).toBeTruthy();
        expect(article.link).toBeTruthy();
        expect(article.pubDate).toBeTruthy();
      }
    } catch (error) {
      console.error(`❌ ${feed.name}: Failed - ${error}`);
      failedFeeds.push(feed.name);
      // Re-throw to fail the test
      throw error;
    }
  }, 60000); // 60 second timeout for network requests

  afterAll(() => {
    if (failedFeeds.length > 0) {
      console.log('\n=== FAILED FEEDS ===');
      failedFeeds.forEach(feedName => {
        console.log(`- ${feedName}`);
      });
      console.log(`\nTotal failed feeds: ${failedFeeds.length}`);
    } else {
      console.log('\n✅ All feeds passed successfully!');
    }
  });
});

//     test('BBC Health - should be accessible', async () => {
//       const bbcFeed = feeds.find(f => f.name === "BBC Health")!;
//       const result = await fetchRssFeed(bbcFeed, parser, maxArticles, timeoutMs);
//       expect(Array.isArray(result)).toBe(true);
//     }, 45000);

//     test('Science Daily Health - should be accessible', async () => {
//       const scienceFeed = feeds.find(f => f.name === "Science Daily Health")!;
//       const result = await fetchRssFeed(scienceFeed, parser, maxArticles, timeoutMs);
//       expect(Array.isArray(result)).toBe(true);
//     }, 45000);

//     test('Medical News Today - should be accessible', async () => {
//       const mntFeed = feeds.find(f => f.name === "Medical News Today")!;
//       const result = await fetchRssFeed(mntFeed, parser, maxArticles, timeoutMs);
//       expect(Array.isArray(result)).toBe(true);
//     }, 45000);

//     test('WebMD Health News - should be accessible', async () => {
//       const webmdFeed = feeds.find(f => f.name === "WebMD Health News")!;
//       const result = await fetchRssFeed(webmdFeed, parser, maxArticles, timeoutMs);
//       expect(Array.isArray(result)).toBe(true);
//     }, 45000);
//   });

//   describe('Feed validation', () => {
//     test('all feeds should have valid URLs', () => {
//       feeds.forEach(feed => {
//         expect(feed.url).toMatch(/^https?:\/\/.+/);
//         expect(feed.name).toBeTruthy();
//         expect(feed.category).toBeTruthy();
//       });
//     });
//   });
// });