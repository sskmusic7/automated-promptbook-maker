/**
 * TypeScript definitions for Fashion AI Agent
 */

export interface FashionAIAgentConfig {
  extractionProvider?: 'gemini' | 'claude' | 'openai';
  generationProvider?: 'gemini' | 'replicate' | 'fal';
  googleApiKey?: string;
  anthropicApiKey?: string;
  openaiApiKey?: string;
  replicateApiToken?: string;
  falApiKey?: string;
  defaultWidth?: number;
  defaultHeight?: number;
  defaultStyle?: string;
  extractionPrompt?: string;
  delayBetweenRequests?: number;
  storage?: StorageAdapter;
  storageConfig?: Record<string, any>;
  fetch?: typeof fetch;
}

export interface StorageAdapter {
  save(imageBuffer: Buffer, filename: string, config?: Record<string, any>): Promise<string>;
}

export interface GenerationOptions {
  width?: number;
  height?: number;
  filename?: string;
  filenames?: string[];
  model?: string;
}

export interface GenerationResult {
  imageBuffer?: Buffer;
  dataUrl: string;
  imageUrl?: string;
  mimeType: string;
  storageUrl?: string;
  width: number;
  height: number;
}

export interface ExtractionResult {
  index: number;
  prompt: string | null;
  success: boolean;
  error?: string;
}

export interface ProcessingResult {
  index?: number;
  sourceImage: any;
  extractedPrompt: string;
  generatedImage: string | null;
  generatedImageData?: GenerationResult;
  success: boolean;
  error?: string;
}

export interface HealthStatus {
  extractionProvider: string;
  generationProvider: string;
  extractionReady: boolean;
  generationReady: boolean;
  healthy: boolean;
  errors: string[];
}

export declare class DripRipper {
  constructor(config?: Partial<FashionAIAgentConfig>);
  extractPrompt(image: string | Buffer | Blob | File, mimeType?: string): Promise<string>;
  extractPrompts(images: Array<string | Buffer | Blob | File>): Promise<ExtractionResult[]>;
}

export declare class ImageGenerator {
  constructor(config?: Partial<FashionAIAgentConfig>);
  generate(prompt: string, options?: GenerationOptions): Promise<GenerationResult>;
  generateBatch(prompts: string[], options?: GenerationOptions): Promise<Array<GenerationResult & { index: number; prompt: string; success: boolean; error?: string }>>;
}

export declare class FashionAIAgent {
  constructor(config?: FashionAIAgentConfig);
  dripRipper: DripRipper;
  imageGenerator: ImageGenerator;
  extractPrompt(image: string | Buffer | Blob | File, mimeType?: string): Promise<string>;
  extractPrompts(images: Array<string | Buffer | Blob | File>): Promise<ExtractionResult[]>;
  generateImage(prompt: string, options?: GenerationOptions): Promise<GenerationResult>;
  generateImages(prompts: string[], options?: GenerationOptions): Promise<Array<GenerationResult & { index: number; prompt: string; success: boolean; error?: string }>>;
  processImage(sourceImage: string | Buffer | Blob | File, options?: GenerationOptions): Promise<ProcessingResult>;
  processImages(sourceImages: Array<string | Buffer | Blob | File>, options?: GenerationOptions): Promise<ProcessingResult[]>;
  healthCheck(): Promise<HealthStatus>;
}

export default FashionAIAgent;
