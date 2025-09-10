import { ArticleItem, ProcessingResult } from './article';

export interface FeedAggregatorResponse {
  message: string;
  requestId: string;
  timestamp: string;
  summary: {
    totalArticles: number;
    savedToDatabase: number;
    enabledFeeds: number;
    totalFeeds: number;
    date: string;
  };
  articles: ArticleItem[];
}

export interface EnrichmentResponse {
  message: string;
  timestamp: string;
  results: ProcessingResult;
}

export interface ErrorResponse {
  error: string;
  message: string;
}