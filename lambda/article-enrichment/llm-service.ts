import { BaseLanguageModel } from '@langchain/core/language_models/base';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatOpenAI } from '@langchain/openai';
import { PromptTemplate } from '@langchain/core/prompts';
import { JsonOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { EnrichedMetadata } from '../../shared/types';
import { z } from 'zod';

// Zod schema for EnrichedMetadata to use with structured output
const EnrichedMetadataSchema = z.object({
  summary: z.string(),
  publicationEffectiveDate: z.string().optional(),
  therapeuticAreas: z.array(z.string()),
  activeSubstances: z.array(z.string()),
  medicinalProducts: z.array(z.string()),
  regulatoryTopic: z.enum(['Clinical', 'Quality/CMC', 'Post-Market', 'Submission']),
  sentiment: z.enum(['positive', 'negative', 'neutral']),
  significance: z.enum(['high', 'medium', 'low']),
  productEntityType: z.array(z.string()),
  topics: z.array(z.string()),
  relevanceScore: z.number().min(0).max(1)
});

export type ModelProvider = 'anthropic' | 'openai';

export interface ModelConfig {
  provider: ModelProvider;
  model: string;
  temperature?: number;
  maxTokens?: number;
  apiKey?: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

export class LLMService {
  private model: BaseLanguageModel;
  private config: ModelConfig;

  constructor(config: ModelConfig) {
    this.config = config;
    this.model = this.createModel(config);
  }

  private createModel(config: ModelConfig): BaseLanguageModel {
    switch (config.provider) {
      case 'anthropic':
        return new ChatAnthropic({
          model: config.model || 'claude-3-haiku-20240307',
          temperature: config.temperature || 0,
          maxTokens: config.maxTokens || 1000,
          apiKey: config.apiKey || process.env.ANTHROPIC_API_KEY,
        });
      
      case 'openai':
        return new ChatOpenAI({
          model: config.model || 'gpt-4o-mini',
          temperature: config.temperature || 0,
          maxTokens: config.maxTokens || 1000,
          openAIApiKey: config.apiKey || process.env.OPENAI_API_KEY,
        });
      
      default:
        throw new Error(`Unsupported model provider: ${config.provider}`);
    }
  }

  async generateResponse(prompt: string): Promise<LLMResponse> {
    try {
      const response = await this.model.invoke(prompt);
      
      return {
        content: response.content as string,
        usage: response.usage_metadata ? {
          inputTokens: response.usage_metadata.input_tokens || 0,
          outputTokens: response.usage_metadata.output_tokens || 0,
          totalTokens: response.usage_metadata.total_tokens || 0,
        } : undefined,
      };
    } catch (error) {
      console.error('LLM generation error:', error);
      throw new Error(`LLM generation failed: ${error}`);
    }
  }

  async enrichArticle(title: string, content: string, promptTemplate: PromptTemplate): Promise<EnrichedMetadata> {
    try {
      // Check if model supports structured output
      // Use structured output approach
      // check if model exists
      if (!this.model || typeof this.model.withStructuredOutput !== 'function') {
        throw new Error("LLM model is not initialized or does not support structured output.");
      }
      if (!promptTemplate) {
        throw new Error("Prompt template is undefined.");
      }

      const chain = promptTemplate.pipe(this.model.withStructuredOutput(EnrichedMetadataSchema))
        
        
        const result = await chain.invoke({
          title,
          content,
        });
        
        // return this.validateEnrichedMetadata(result);
        return result;
      
    } catch (error) {
      console.error('Article enrichment error:', error);
      
      throw error
    }
  }

  // private validateEnrichedMetadata(metadata: any): EnrichedMetadata {
  //   return {
  //     summary: metadata.summary || '',
  //     publicationEffectiveDate: metadata.publicationEffectiveDate,
  //     therapeuticAreas: Array.isArray(metadata.therapeuticAreas) ? 
  //       metadata.therapeuticAreas.slice(0, 10) : [],
  //     companies: Array.isArray(metadata.companies) ? 
  //       metadata.companies.slice(0, 10) : [],
  //     drugs: Array.isArray(metadata.drugs) ? 
  //       metadata.drugs.slice(0, 10) : [],
  //     regulatoryTopic: ['Clinical', 'Quality/CMC', 'Post-Market', 'Submission'].includes(metadata.regulatoryTopic) ? 
  //       metadata.regulatoryTopic : 'Clinical',
  //     sentiment: ['positive', 'negative', 'neutral'].includes(metadata.sentiment) ? 
  //       metadata.sentiment : 'neutral',
  //     significance: ['high', 'medium', 'low'].includes(metadata.significance) ? 
  //       metadata.significance : 'medium',
  //     productEntityType: Array.isArray(metadata.productEntityType) ? 
  //       metadata.productEntityType.slice(0, 5) : [],
  //     topics: Array.isArray(metadata.topics) ? 
  //       metadata.topics.slice(0, 5) : [],
  //     relevanceScore: typeof metadata.relevanceScore === 'number' ? 
  //       Math.min(Math.max(metadata.relevanceScore, 0), 1) : 0.5
  //   };
  // }

  getModelInfo(): { provider: ModelProvider; model: string } {
    return {
      provider: this.config.provider,
      model: this.config.model
    };
  }
}