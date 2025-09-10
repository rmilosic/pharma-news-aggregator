import { PromptTemplate } from '@langchain/core/prompts';

export const ARTICLE_ENRICHMENT_PROMPT = PromptTemplate.fromTemplate(`
Analyze this pharmaceutical/healthcare news article and extract structured metadata. Be precise and factual.

Title: {title}
Content: {content}

Please provide a JSON response with the following structure:
{{
  "summary": "2-3 sentence executive summary",
  "publicationEffectiveDate": "YYYY-MM-DD or null if not mentioned",
  "therapeuticAreas": ["area1", "area2"],
  "companies": ["company1", "company2"],
  "activeSubstances": ["active substance 1", "active substance 2"],
  "regulatoryTopic": "Clinical|Quality/CMC|Post-Market|Submission",
  "sentiment": "positive|negative|neutral",
  "significance": "high|medium|low",
  "productEntityType": ["biologics", "small molecules", "medical device", "gene therapy"],
  "topics": ["topic1", "topic2", "topic3"],
  "relevanceScore": 0.85
}}

Guidelines:
- Extract only companies, drugs, and therapeutic areas explicitly mentioned
- Sentiment reflects the overall tone regarding the pharmaceutical industry/healthcare
- Significance assesses potential impact on industry/patients  
- Topics should be high-level categories (e.g., "clinical trials", "FDA approval", "drug pricing")
- Relevance score (0-1) indicates importance to pharma industry
- For regulatoryTopic: Clinical (trials, studies), Quality/CMC (manufacturing, quality), Post-Market (safety, surveillance), Submission (approvals, filings)
- For productEntityType: biologics, small molecules, medical device, gene therapy, combination product
- Return only valid JSON, no additional text
`);

export const ARTICLE_ENRICHMENT_PROMPT_V2 = PromptTemplate.fromTemplate(`
You are an expert pharmaceutical industry analyst. Analyze the following news article and extract key information.

Article Title: {title}
Article Content: {content}

Extract the following information and return as valid JSON only:

{{
  "summary": "Concise 2-3 sentence summary focusing on key business impact",
  "publicationEffectiveDate": "Date mentioned in article (YYYY-MM-DD) or null",
  "therapeuticAreas": ["List of therapeutic areas/indications mentioned"],
  "companies": ["All pharmaceutical/biotech companies mentioned"],
  "drugs": ["Drug names, generic or brand names mentioned"],
  "regulatoryTopic": "Primary regulatory focus: Clinical|Quality/CMC|Post-Market|Submission",
  "sentiment": "Overall industry sentiment: positive|negative|neutral",
  "significance": "Business impact level: high|medium|low",
  "productEntityType": ["Type of products: biologics|small molecules|medical device|gene therapy"],
  "topics": ["High-level categorization like 'FDA approval', 'clinical trial results', 'merger', 'drug pricing'"],
  "relevanceScore": 0.0-1.0
}}

Analysis Rules:
1. Only extract explicitly mentioned entities (no inference)
2. Significance = high for major approvals/failures/deals, medium for progress updates, low for routine news
3. Sentiment = positive for good news (approvals, positive results), negative for setbacks, neutral for factual reporting
4. Relevance = 0.8+ for major pharma news, 0.5-0.8 for important updates, <0.5 for tangential health news
5. Return ONLY the JSON object, no explanations or markdown
`);

export const QUICK_ENRICHMENT_PROMPT = PromptTemplate.fromTemplate(`
Extract key pharma metadata from this article in JSON format:

Title: {title}
Content: {content}

Return JSON:
{{
  "summary": "Brief summary",
  "companies": ["company names"],
  "drugs": ["drug names"], 
  "therapeuticAreas": ["medical areas"],
  "sentiment": "positive|negative|neutral",
  "significance": "high|medium|low",
  "topics": ["key topics"],
  "relevanceScore": 0.0-1.0
}}
`);

export const EVALUATION_PROMPT = PromptTemplate.fromTemplate(`
Evaluate this article enrichment result for accuracy and completeness.

Original Article:
Title: {title}
Content: {content}

Enrichment Result: {enrichmentResult}

Rate each aspect (1-5 scale):
1. Summary Accuracy
2. Entity Extraction Completeness  
3. Sentiment Appropriateness
4. Significance Assessment
5. Overall Quality

Provide feedback as JSON:
{{
  "scores": {{
    "summaryAccuracy": 1-5,
    "entityCompleteness": 1-5, 
    "sentimentAccuracy": 1-5,
    "significanceAccuracy": 1-5,
    "overallQuality": 1-5
  }},
  "feedback": "Detailed feedback on improvements",
  "missingEntities": ["entities that should have been extracted"],
  "incorrectExtractions": ["entities that were incorrectly extracted"]
}}
`);

// Prompt registry for easy management
export class PromptRegistry {
  private static prompts = new Map<string, PromptTemplate>([
    ['default', ARTICLE_ENRICHMENT_PROMPT],
    ['v2', ARTICLE_ENRICHMENT_PROMPT_V2], 
    ['quick', QUICK_ENRICHMENT_PROMPT],
    ['evaluation', EVALUATION_PROMPT],
  ]);

  static getPrompt(name: string): PromptTemplate {
    const prompt = this.prompts.get(name);
    if (!prompt) {
      throw new Error(`Prompt '${name}' not found. Available prompts: ${Array.from(this.prompts.keys()).join(', ')}`);
    }
    return prompt;
  }

  static registerPrompt(name: string, prompt: PromptTemplate): void {
    this.prompts.set(name, prompt);
  }

  static listPrompts(): string[] {
    return Array.from(this.prompts.keys());
  }

  static removePrompt(name: string): boolean {
    return this.prompts.delete(name);
  }
}

export default {
  ARTICLE_ENRICHMENT_PROMPT,
  ARTICLE_ENRICHMENT_PROMPT_V2,
  QUICK_ENRICHMENT_PROMPT,
  EVALUATION_PROMPT,
  PromptRegistry
};