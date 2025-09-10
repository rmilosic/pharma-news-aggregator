import { config } from 'dotenv';

// Load environment variables for tests
config({ path: '.env' });


console.log("env vars: ", process.env)

// Set test environment variables if not already set
if (!process.env.ANTHROPIC_API_KEY) {
  process.env.ANTHROPIC_API_KEY = 'test-key';
}

if (!process.env.AWS_REGION) {
  process.env.AWS_REGION = 'us-east-1';
}

if (!process.env.ARTICLES_TABLE_NAME) {
  process.env.ARTICLES_TABLE_NAME = 'test-articles-table';
}

