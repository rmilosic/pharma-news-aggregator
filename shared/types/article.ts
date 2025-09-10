export interface RssFeed {
  name: string;
  url: string;
  category: string;
  enabled: boolean;
}

export interface RssConfig {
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

export interface EnrichedMetadata {
  summary: string;
  publicationEffectiveDate?: string;
  therapeuticAreas: string[];
  activeSubstances: string[];
  medicinalProducts: string[];
  regulatoryTopic: 'Pre-Clinical' | 'Clinical' | 'Quality/CMC' | 'Post-Market' | 'Submission';
  sentiment: 'positive' | 'negative' | 'neutral';
  significance: 'high' | 'medium' | 'low';
  productEntityType: string[];
  topics: string[];
  relevanceScore: number;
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
  enrichedMetadata?: EnrichedMetadata;
  enrichedAt?: string;
  enrichmentVersion?: string;
}

export interface EnrichmentConfig {
  settings: {
    batch_size: number;
    max_articles_per_run: number;
    api_delay_ms: number;
    model_version: string;
    enrichment_version: string;
  };
  prompts: {
    analysis_prompt: string;
  };
  filters: {
    min_content_length: number;
    max_key_findings: number;
    max_therapeutic_areas: number;
    max_companies: number;
    max_activeSubstance: number;
    max_products: number;
    max_topics: number;
  };
}

export interface ProcessingResult {
  processed: number;
  successful: number;
  failed: number;
}

export interface FeedProcessingResult {
  articles: ArticleItem[];
  savedCount: number;
}