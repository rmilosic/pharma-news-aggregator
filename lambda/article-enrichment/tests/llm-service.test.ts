import { readFileSync } from "fs";
import path from "path";
import { LLMService } from '../llm-service';
import { PromptTemplate } from '@langchain/core/prompts';

// import setup



describe('LLMService', () => {
  it('should generate a response', async () => {
    const llmService = new LLMService({ provider: 'anthropic', model: 'claude-3-haiku-20240307' });
    
    console.log("api key: ", process.env.ANTHROPIC_API_KEY)
    const promptTemplate = PromptTemplate.fromTemplate(`
      Analyze the following pharmaceutical news article and extract structured metadata.
      
      Title: {title}
      Content: {content}
      
      Provide the analysis as structured data with the following fields:
      - summary: Brief summary of the article
      - therapeuticAreas: Array of therapeutic areas mentioned
      - activeSubstances: Array of active substances mentioned
      - medicinalProducts: Array of medicinal products mentioned
      - regulatoryTopic: One of 'Clinical', 'Quality/CMC', 'Post-Market', 'Submission'
      - sentiment: 'positive', 'negative', or 'neutral'
      - significance: 'high', 'medium', or 'low'
      - productEntityType: Array of product entity types
      - topics: Array of main topics
      - relevanceScore: Number between 0 and 1
    `);
    
    const response = await llmService.enrichArticle(
        "Meeting highlights from the Pharmacovigilance Risk Assessment Committee (PRAC) 1 – 4 September 2025",
        readFileSync(path.join(__dirname, 'article.txt'), 'utf8'),
        promptTemplate
    );

    console.log(response)
    
    expect(response).toBeDefined();
    expect(response.summary).toBeDefined();
    expect(Array.isArray(response.therapeuticAreas)).toBe(true);
    expect(Array.isArray(response.activeSubstances)).toBe(true);
    expect(Array.isArray(response.medicinalProducts)).toBe(true);
    expect(['Clinical', 'Quality/CMC', 'Post-Market', 'Submission']).toContain(response.regulatoryTopic);
    expect(['positive', 'negative', 'neutral']).toContain(response.sentiment);
    expect(['high', 'medium', 'low']).toContain(response.significance);
    expect(typeof response.relevanceScore).toBe('number');
    expect(response.relevanceScore).toBeGreaterThanOrEqual(0);
    expect(response.relevanceScore).toBeLessThanOrEqual(1);
  });
});
