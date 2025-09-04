import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ArticleItem, saveArticlesToDynamoDB } from '../lambda/pharma-news-feed/index';

// Mock DynamoDB client
const mockSend = jest.fn();
const mockDocClient = {
  send: mockSend
} as unknown as DynamoDBDocumentClient;

describe('saveArticlesToDynamoDB', () => {
  const mockFeedUrl = 'https://example.com/rss';
  
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock console methods to avoid noise in tests
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createMockArticle = (overrides: Partial<ArticleItem> = {}): ArticleItem => ({
    title: 'Test Article',
    link: 'https://example.com/article1',
    pubDate: '2023-07-30T10:00:00Z',
    contentSnippet: 'Test content',
    category: 'news',
    feedName: 'Test Feed',
    guid: 'article-1',
    creator: 'Test Author',
    isoDate: '2023-07-30T10:00:00.000Z',
    ...overrides
  });

  test('should save new articles successfully', async () => {
    // Arrange
    const articles = [
      createMockArticle({ title: 'Article 1', link: 'https://example.com/article1' }),
      createMockArticle({ title: 'Article 2', link: 'https://example.com/article2' })
    ];
    
    mockSend.mockResolvedValue({});

    // Act
    const result = await saveArticlesToDynamoDB(articles, mockFeedUrl);

    // Assert
    expect(result).toBe(2);
  });

  test('should handle duplicate URLs by updating existing articles', async () => {
    // Arrange
    const articles = [createMockArticle()];
    const conditionalError = new Error('ConditionalCheckFailedException');
    conditionalError.name = 'ConditionalCheckFailedException';
    
    mockSend
      .mockRejectedValueOnce(conditionalError) // First call fails due to duplicate
      .mockResolvedValueOnce({}); // Second call (update) succeeds

    // Act
    const result = await saveArticlesToDynamoDB(articles, mockFeedUrl);

    // Assert
    expect(result).toBe(0); // No new articles saved, but one updated
  });

  test('should handle errors during article save', async () => {
    // Arrange
    const articles = [createMockArticle()];
    const genericError = new Error('DynamoDB Error');
    
    mockSend.mockRejectedValue(genericError);

    // Act
    const result = await saveArticlesToDynamoDB(articles, mockFeedUrl);

    // Assert
    expect(result).toBe(0);
    expect(console.error).toHaveBeenCalledWith(
      'Error saving article Test Article:',
      genericError
    );
  });

  test('should handle update errors after conditional check failure', async () => {
    // Arrange
    const articles = [createMockArticle()];
    const conditionalError = new Error('ConditionalCheckFailedException');
    conditionalError.name = 'ConditionalCheckFailedException';
    const updateError = new Error('Update failed');
    
    mockSend
      .mockRejectedValueOnce(conditionalError)
      .mockRejectedValueOnce(updateError);

    // Act
    const result = await saveArticlesToDynamoDB(articles, mockFeedUrl);

    // Assert
    expect(result).toBe(0);
    expect(console.error).toHaveBeenCalledWith(
      'Error updating article Test Article:',
      updateError
    );
  });

  test('should handle articles with missing optional fields', async () => {
    // Arrange
    const articles = [
      createMockArticle({
        contentSnippet: undefined,
        guid: undefined,
        creator: undefined,
        isoDate: undefined
      })
    ];
    
    mockSend.mockResolvedValue({});

    // Act
    const result = await saveArticlesToDynamoDB(articles, mockFeedUrl);

    // Assert
    expect(result).toBe(1);
  });

  test('should handle empty articles array', async () => {
    // Act
    const result = await saveArticlesToDynamoDB([], mockFeedUrl);

    // Assert
    expect(result).toBe(0);
    expect(mockSend).not.toHaveBeenCalled();
  });
});