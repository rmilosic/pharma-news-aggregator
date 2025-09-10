# Shared Types Documentation

This document explains how to use and manage shared type definitions across lambda functions in the pharma news aggregator project.

## Overview

The shared types system allows you to:
- Define common interfaces once in `shared/types/`
- Import them consistently across all lambda functions
- Maintain type safety and consistency
- Reduce code duplication
- Enable easier refactoring and maintenance

## Directory Structure

```
shared/
├── types/
│   ├── index.ts          # Main export file
│   ├── article.ts        # Article-related interfaces
│   └── lambda-responses.ts # API response interfaces
├── package.json
└── tsconfig.json
```

## Available Types

### Core Article Types

```typescript
// From shared/types/article.ts
import { 
  RssFeed, 
  RssConfig, 
  ArticleItem, 
  ArticleRecord,
  EnrichedMetadata 
} from '../../shared/types';
```

### Processing Result Types

```typescript
// Processing results
import { 
  ProcessingResult,
  FeedProcessingResult 
} from '../../shared/types';
```

### API Response Types

```typescript
// API response shapes
import { 
  FeedAggregatorResponse,
  EnrichmentResponse,
  ErrorResponse 
} from '../../shared/types';
```

## Usage in Lambda Functions

### 1. Import Shared Types

```typescript
// In your lambda function (e.g., lambda/pharma-news-feed/index.ts)
import { 
  RssFeed, 
  RssConfig, 
  ArticleItem, 
  ArticleRecord,
  FeedProcessingResult,
  FeedAggregatorResponse 
} from '../../shared/types';
```

### 2. Use Types in Function Signatures

```typescript
// Function using shared types
async function ingestAllFeeds(config: RssConfig): Promise<FeedProcessingResult> {
  // Implementation
}

// Handler with typed response
export const handler = async (): Promise<APIGatewayProxyResult> => {
  return {
    statusCode: 200,
    body: JSON.stringify({
      // ... response data
    } as FeedAggregatorResponse)
  };
};
```

### 3. Type-safe Data Structures

```typescript
// Creating typed objects
const article: ArticleRecord = {
  url: 'https://example.com',
  title: 'Article Title',
  // ... other required fields
  enrichedMetadata: {
    summary: 'Article summary',
    therapeuticAreas: ['Oncology'],
    companies: ['Pfizer'],
    drugs: ['Drug Name'],
    sentiment: 'positive',
    significance: 'high',
    topics: ['Clinical Trials'],
    relevanceScore: 0.85
  }
};
```

## TypeScript Configuration

### 1. Lambda Function tsconfig.json

Each lambda needs to be configured to find shared types:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    // ... other options
    "baseUrl": "../..",
    "paths": {
      "@shared/*": ["shared/types/*"]
    }
  }
}
```

### 2. Alternative Import (Optional)

You can also use path aliases:

```typescript
// Instead of relative imports
import { ArticleRecord } from '../../shared/types';

// You could use (if configured):
import { ArticleRecord } from '@shared/article';
```

## Build Process

### 1. Build Order

The build process follows this sequence:
1. Build shared types (`npm run build:shared`)
2. Build lambda functions (`npm run build:lambdas`)
3. Build main CDK project (`tsc`)

### 2. Build Scripts

```bash
# Build everything
npm run build

# Build just shared types
npm run build:shared

# Build specific lambda
npm run build:pharma-news-feed
npm run build:article-enrichment
```

### 3. Development Workflow

```bash
# 1. Make changes to shared types
edit shared/types/article.ts

# 2. Build shared types
npm run build:shared

# 3. Build lambdas that use the types
npm run build:lambdas

# 4. Deploy
npm run deploy:dev
```

## Adding New Types

### 1. Create Type Definition

```typescript
// In shared/types/article.ts or new file
export interface NewFeature {
  id: string;
  name: string;
  config: FeatureConfig;
}

export interface FeatureConfig {
  enabled: boolean;
  settings: Record<string, any>;
}
```

### 2. Export from Index

```typescript
// In shared/types/index.ts
export * from './article';
export * from './lambda-responses';
export * from './new-feature'; // Add new file
```

### 3. Use in Lambda Functions

```typescript
// In lambda function
import { NewFeature, FeatureConfig } from '../../shared/types';

function processFeature(feature: NewFeature): void {
  // Type-safe implementation
}
```

## Type Evolution and Versioning

### 1. Backward Compatibility

When modifying existing types:
- Make new fields optional (`field?: Type`)
- Don't remove existing fields without migration
- Consider creating new interfaces for breaking changes

```typescript
// Good: Adding optional field
export interface ArticleRecord {
  url: string;
  title: string;
  // ... existing fields
  newField?: string; // Optional - won't break existing code
}

// Better: Version for breaking changes
export interface ArticleRecordV2 extends ArticleRecord {
  requiredNewField: string;
}
```

### 2. Migration Strategy

For breaking changes:
1. Create new interface version
2. Update lambdas incrementally
3. Remove old interface after migration

### 3. Schema Versioning

```typescript
export interface EnrichedMetadata {
  summary: string;
  // ... fields
  schemaVersion?: string; // Track version for data migration
}
```

## Best Practices

### 1. Type Organization

- **article.ts**: Core business objects (Article, Feed, etc.)
- **lambda-responses.ts**: API response shapes
- **common.ts**: Utility types, enums, constants
- **validation.ts**: Validation schemas (if using runtime validation)

### 2. Naming Conventions

- Use descriptive names: `ArticleRecord` not `Article`
- Use consistent suffixes: `Config`, `Response`, `Request`
- Export interfaces, not classes (for serialization)

### 3. Documentation

```typescript
/**
 * Represents a pharma news article with enriched metadata
 * @interface ArticleRecord
 */
export interface ArticleRecord {
  /** Unique URL identifier */
  url: string;
  
  /** Article title */
  title: string;
  
  /** AI-generated metadata (optional) */
  enrichedMetadata?: EnrichedMetadata;
}
```

### 4. Avoid Circular Dependencies

- Keep types in separate files
- Import only what you need
- Use forward declarations if needed

## Troubleshooting

### 1. Import Errors

```
Error: Cannot resolve module '../../shared/types'
```

**Solution**: Check tsconfig.json paths and baseUrl settings

### 2. Build Failures

```
Error: Property 'newField' does not exist on type 'OldInterface'
```

**Solution**: 
1. Build shared types first: `npm run build:shared`
2. Make sure lambda imports are updated
3. Check for TypeScript version mismatches

### 3. Runtime Type Errors

```
TypeError: Cannot read property 'field' of undefined
```

**Solution**: 
- Shared types provide compile-time safety only
- Add runtime validation for external data
- Use optional chaining: `obj?.field?.subField`

### 4. Deployment Issues

```
Error: Cannot find module 'shared/types'
```

**Solution**:
- Make sure shared types are built before lambda compilation
- Check CDK asset bundling includes shared types
- Verify relative import paths in lambda functions

## Testing Shared Types

### 1. Unit Tests

```typescript
// In test files
import { ArticleRecord, EnrichedMetadata } from '../shared/types';

describe('ArticleRecord', () => {
  it('should create valid article record', () => {
    const article: ArticleRecord = {
      url: 'https://example.com',
      title: 'Test Article',
      // ... required fields
    };
    
    expect(article.url).toBe('https://example.com');
  });
});
```

### 2. Type Testing

```typescript
// Compile-time type checking
function testTypes() {
  const article: ArticleRecord = {} as ArticleRecord;
  
  // These should compile without errors
  const url: string = article.url;
  const metadata: EnrichedMetadata | undefined = article.enrichedMetadata;
  
  // This should cause TypeScript error
  // const invalid: number = article.url; // Error: Type 'string' is not assignable to type 'number'
}
```

## Performance Considerations

### 1. Bundle Size

Shared types are TypeScript interfaces that are erased at runtime, so they don't affect bundle size.

### 2. Build Time

- Shared types need to be compiled first
- Use incremental compilation for faster builds
- Consider using TypeScript project references for large projects

### 3. Import Optimization

```typescript
// Good: Import only what you need
import { ArticleRecord } from '../../shared/types/article';

// Less optimal: Import everything
import * as SharedTypes from '../../shared/types';
const article: SharedTypes.ArticleRecord = ...;
```

This shared types system ensures consistency, type safety, and maintainability across your entire lambda function ecosystem.