import { APIGatewayProxyEvent } from 'aws-lambda';
import { handler } from '../lambda/pharma-news-feed/index';

// Mock API Gateway event
const mockEvent: APIGatewayProxyEvent = {
  httpMethod: 'GET',
  path: '/',
  queryStringParameters: null,
  headers: {
    'Content-Type': 'application/json',
  },
  body: null,
  isBase64Encoded: false,
  pathParameters: null,
  stageVariables: null,
  requestContext: {
    requestId: 'test-request-id-123',
    stage: 'test',
    httpMethod: 'GET',
    path: '/',
    protocol: 'HTTP/1.1',
    requestTime: new Date().toISOString(),
    requestTimeEpoch: Date.now(),
    identity: {
      sourceIp: '127.0.0.1',
      userAgent: 'test-user-agent',
      accessKey: null,
      accountId: null,
      apiKey: null,
      apiKeyId: null,
      caller: null,
      cognitoAuthenticationProvider: null,
      cognitoAuthenticationType: null,
      cognitoIdentityId: null,
      cognitoIdentityPoolId: null,
      principalOrgId: null,
      user: null,
      userArn: null,
      clientCert: null,
    },
    accountId: 'test-account',
    resourceId: 'test-resource',
    apiId: 'test-api',
    resourcePath: '/',
    authorizer: null,
  },
  resource: '/',
  multiValueHeaders: {},
  multiValueQueryStringParameters: null,
};

async function testLambda() {
  console.log('🚀 Testing Lambda handler locally...\n');
  console.log('📅 Testing date:', new Date().toDateString());
  console.log('⏰ Current time:', new Date().toISOString());
  console.log('\n' + '='.repeat(50) + '\n');

  try {
    const startTime = Date.now();
    const result = await handler(mockEvent);
    const endTime = Date.now();
    
    console.log('✅ Lambda execution completed');
    console.log(`⏱️  Execution time: ${endTime - startTime}ms`);
    console.log(`📊 Status Code: ${result.statusCode}`);
    console.log('\n📄 Response Headers:');
    console.log(JSON.stringify(result.headers, null, 2));
    
    console.log('\n📋 Response Body:');
    const responseBody = JSON.parse(result.body);
    console.log(JSON.stringify(responseBody, null, 2));
    
    if (responseBody.articles) {
      console.log(`\n📰 Found ${responseBody.articles.length} articles published today:`);
      responseBody.articles.forEach((article: any, index: number) => {
        console.log(`\n${index + 1}. ${article.title}`);
        console.log(`   📡 Feed: ${article.feedName} (${article.category})`);
        console.log(`   🔗 Link: ${article.link}`);
        console.log(`   📅 Published: ${article.pubDate}`);
        if (article.contentSnippet) {
          console.log(`   📝 Snippet: ${article.contentSnippet.substring(0, 100)}...`);
        }
      });
    }
    
  } catch (error) {
    console.error('❌ Lambda execution failed:');
    console.error(error);
    process.exit(1);
  }
}

testLambda();