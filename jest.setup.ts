// Mock AWS SDK
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/lib-dynamodb');

// Set environment variables for tests
process.env.ARTICLES_TABLE_NAME = 'test-articles-table';
process.env.AWS_REGION = 'us-east-1';