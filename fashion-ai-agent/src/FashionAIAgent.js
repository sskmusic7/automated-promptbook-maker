/**
 * =============================================================================
 * 🍌 FASHION AI AGENT - Unified Agent for Fashion Image Processing
 * =============================================================================
 * 
 * Combines Drip Ripper (prompt extraction) and Image Generator (image creation)
 * into a single, easy-to-use agent that can be dropped into any project.
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

import { DripRipper } from './DripRipper.js';
import { ImageGenerator } from './ImageGenerator.js';

export class FashionAIAgent {
  constructor(config = {}) {
    // Extract configs for each component
    const dripRipperConfig = {
      aiProvider: config.extractionProvider || config.aiProvider || 'gemini',
      anthropicApiKey: config.anthropicApiKey,
      googleApiKey: config.googleApiKey,
      openaiApiKey: config.openaiApiKey,
      extractionPrompt: config.extractionPrompt,
      fetch: config.fetch
    };
    
    const imageGeneratorConfig = {
      generationProvider: config.generationProvider || 'gemini',
      googleApiKey: config.googleApiKey,
      replicateApiToken: config.replicateApiToken,
      falApiKey: config.falApiKey,
      defaultWidth: config.defaultWidth,
      defaultHeight: config.defaultHeight,
      defaultStyle: config.defaultStyle,
      storage: config.storage,
      storageConfig: config.storageConfig,
      delayBetweenRequests: config.delayBetweenRequests,
      fetch: config.fetch
    };
    
    // Initialize components
    this.dripRipper = new DripRipper(dripRipperConfig);
    this.imageGenerator = new ImageGenerator(imageGeneratorConfig);
    
    this.config = config;
  }
  
  /**
   * Extract a fashion prompt from an image
   * @param {string|Buffer|Blob|File} image - Image to analyze
   * @param {string} mimeType - Optional MIME type
   * @returns {Promise<string>} Extracted fashion prompt
   */
  async extractPrompt(image, mimeType = null) {
    return await this.dripRipper.extractPrompt(image, mimeType);
  }
  
  /**
   * Extract prompts from multiple images
   * @param {Array} images - Array of images
   * @returns {Promise<Array>} Array of extracted prompts
   */
  async extractPrompts(images) {
    return await this.dripRipper.extractPrompts(images);
  }
  
  /**
   * Generate an image from a prompt
   * @param {string} prompt - Fashion prompt
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Generated image data
   */
  async generateImage(prompt, options = {}) {
    return await this.imageGenerator.generate(prompt, options);
  }
  
  /**
   * Generate multiple images from prompts
   * @param {Array<string>} prompts - Array of prompts
   * @param {Object} options - Generation options
   * @returns {Promise<Array>} Array of generated images
   */
  async generateImages(prompts, options = {}) {
    return await this.imageGenerator.generateBatch(prompts, options);
  }
  
  /**
   * Complete pipeline: Extract prompt from image, then generate new image
   * @param {string|Buffer|Blob|File} sourceImage - Source image to analyze
   * @param {Object} options - Options for extraction and generation
   * @returns {Promise<Object>} Extracted prompt and generated image
   */
  async processImage(sourceImage, options = {}) {
    // Extract prompt
    const prompt = await this.extractPrompt(sourceImage, options.mimeType);
    
    // Generate image
    const generatedImage = await this.generateImage(prompt, {
      width: options.width,
      height: options.height,
      filename: options.filename
    });
    
    return {
      sourceImage,
      extractedPrompt: prompt,
      generatedImage: generatedImage.dataUrl || generatedImage.imageUrl,
      generatedImageData: generatedImage,
      success: true
    };
  }
  
  /**
   * Process multiple images: Extract prompts and generate new images
   * @param {Array} sourceImages - Array of source images
   * @param {Object} options - Options for extraction and generation
   * @returns {Promise<Array>} Array of processed results
   */
  async processImages(sourceImages, options = {}) {
    const results = [];
    
    // Extract all prompts first
    const extractionResults = await this.extractPrompts(sourceImages);
    
    // Filter successful extractions
    const successfulExtractions = extractionResults.filter(r => r.success);
    const prompts = successfulExtractions.map(r => r.prompt);
    
    // Generate images from extracted prompts
    const generationResults = await this.generateImages(prompts, {
      width: options.width,
      height: options.height,
      filenames: options.filenames
    });
    
    // Combine results
    let genIndex = 0;
    for (let i = 0; i < extractionResults.length; i++) {
      const extraction = extractionResults[i];
      
      if (extraction.success && genIndex < generationResults.length) {
        const generation = generationResults[genIndex];
        results.push({
          index: i,
          sourceImage: sourceImages[i],
          extractedPrompt: extraction.prompt,
          generatedImage: generation.dataUrl || generation.imageUrl,
          generatedImageData: generation,
          success: true
        });
        genIndex++;
      } else {
        results.push({
          index: i,
          sourceImage: sourceImages[i],
          extractedPrompt: extraction.prompt,
          generatedImage: null,
          success: false,
          error: extraction.error || 'Extraction failed'
        });
      }
    }
    
    return results;
  }
  
  /**
   * Health check - verify API keys and connectivity
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    const status = {
      extractionProvider: this.dripRipper.config.aiProvider,
      generationProvider: this.imageGenerator.config.generationProvider,
      extractionReady: false,
      generationReady: false,
      errors: []
    };
    
    // Check extraction provider
    try {
      const hasKey = 
        (status.extractionProvider === 'claude' && this.dripRipper.config.anthropicApiKey) ||
        (status.extractionProvider === 'gemini' && this.dripRipper.config.googleApiKey) ||
        (status.extractionProvider === 'openai' && this.dripRipper.config.openaiApiKey);
      
      status.extractionReady = !!hasKey;
      if (!hasKey) {
        status.errors.push(`Missing API key for extraction provider: ${status.extractionProvider}`);
      }
    } catch (error) {
      status.errors.push(`Extraction provider error: ${error.message}`);
    }
    
    // Check generation provider
    try {
      const hasKey = 
        (status.generationProvider === 'gemini' && this.imageGenerator.config.googleApiKey) ||
        (status.generationProvider === 'replicate' && this.imageGenerator.config.replicateApiToken) ||
        (status.generationProvider === 'fal' && this.imageGenerator.config.falApiKey);
      
      status.generationReady = !!hasKey;
      if (!hasKey) {
        status.errors.push(`Missing API key for generation provider: ${status.generationProvider}`);
      }
    } catch (error) {
      status.errors.push(`Generation provider error: ${error.message}`);
    }
    
    status.healthy = status.extractionReady && status.generationReady && status.errors.length === 0;
    
    return status;
  }
}
