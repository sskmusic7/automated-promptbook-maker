/**
 * =============================================================================
 * 🍌 IMAGE GENERATOR - Nano Banana Image Generation
 * =============================================================================
 * 
 * Generates images from fashion prompts using AI.
 * Supports: Gemini 2.5 Flash Image, Replicate, FAL.ai
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

export class ImageGenerator {
  constructor(config = {}) {
    this.config = {
      // Generation Provider: 'gemini', 'replicate', 'fal', or 'custom'
      generationProvider: config.generationProvider || 'gemini',
      
      // API Keys
      googleApiKey: config.googleApiKey || (typeof process !== 'undefined' ? process.env.GOOGLE_API_KEY : undefined),
      replicateApiToken: config.replicateApiToken || (typeof process !== 'undefined' ? process.env.REPLICATE_API_TOKEN : undefined),
      falApiKey: config.falApiKey || (typeof process !== 'undefined' ? process.env.FAL_API_KEY : undefined),
      
      // Generation Settings
      defaultWidth: config.defaultWidth || 1024,
      defaultHeight: config.defaultHeight || 1024,
      defaultStyle: config.defaultStyle || 'photorealistic, high resolution, raw iPhone aesthetic',
      
      // Storage (optional - for saving generated images)
      storage: config.storage || null, // Storage adapter (GCS, S3, local, etc.)
      storageConfig: config.storageConfig || {},
      
      // Fetch function (for browser compatibility)
      fetch: config.fetch || (typeof fetch !== 'undefined' ? fetch : null),
      
      // Rate Limiting
      delayBetweenRequests: config.delayBetweenRequests || 6000
    };
    
    if (!this.config.fetch) {
      throw new Error('Fetch function is required. Provide fetch in config or ensure it\'s available globally.');
    }
    
    this._initializeClients();
  }
  
  _initializeClients() {
    if (this.config.generationProvider === 'gemini' && !this.config.googleApiKey) {
      throw new Error('Google API key is required for Gemini provider');
    }
    if (this.config.generationProvider === 'replicate' && !this.config.replicateApiToken) {
      throw new Error('Replicate API token is required for Replicate provider');
    }
    if (this.config.generationProvider === 'fal' && !this.config.falApiKey) {
      throw new Error('FAL API key is required for FAL provider');
    }
    
    // Lazy load clients when needed
    this._geminiClient = null;
  }
  
  /**
   * Generate an image from a prompt
   * @param {string} prompt - Fashion prompt to generate image from
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Generated image data (URL or base64)
   */
  async generate(prompt, options = {}) {
    const enhancedPrompt = `${prompt}\n\nStyle: ${this.config.defaultStyle}`;
    
    let result;
    
    switch (this.config.generationProvider) {
      case 'gemini':
        result = await this._generateWithGemini(enhancedPrompt, options);
        break;
      case 'replicate':
        result = await this._generateWithReplicate(enhancedPrompt, options);
        break;
      case 'fal':
        result = await this._generateWithFal(enhancedPrompt, options);
        break;
      default:
        throw new Error(`Unknown provider: ${this.config.generationProvider}`);
    }
    
    // Save to storage if configured
    if (this.config.storage && result.imageBuffer) {
      const storageUrl = await this.config.storage.save(
        result.imageBuffer,
        options.filename || `generated-${Date.now()}.jpg`,
        this.config.storageConfig
      );
      result.storageUrl = storageUrl;
    }
    
    return result;
  }
  
  /**
   * Generate multiple images from prompts
   * @param {Array<string>} prompts - Array of prompts
   * @param {Object} options - Generation options
   * @returns {Promise<Array>} Array of generated images
   */
  async generateBatch(prompts, options = {}) {
    const results = [];
    
    for (let i = 0; i < prompts.length; i++) {
      try {
        const result = await this.generate(prompts[i], {
          ...options,
          filename: options.filenames?.[i] || `generated-${i}-${Date.now()}.jpg`
        });
        
        results.push({
          index: i,
          prompt: prompts[i],
          ...result,
          success: true
        });
        
        // Rate limiting delay
        if (i < prompts.length - 1 && this.config.delayBetweenRequests > 0) {
          await this._sleep(this.config.delayBetweenRequests);
        }
      } catch (error) {
        results.push({
          index: i,
          prompt: prompts[i],
          success: false,
          error: error.message
        });
      }
    }
    
    return results;
  }
  
  async _generateWithGemini(prompt, options) {
    if (!this._geminiClient) {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      this._geminiClient = new GoogleGenerativeAI(this.config.googleApiKey);
    }
    
    // Use Gemini 2.5 Flash Image (Nano Banana) - Official model for image generation
    const model = this._geminiClient.getGenerativeModel({ 
      model: 'gemini-2.5-flash-image',
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT']
      }
    });
    
    const result = await model.generateContent({
      contents: [{
        role: 'user',
        parts: [{
          text: `Generate a high-quality fashion photograph based on this description:\n\n${prompt}\n\nCreate a stunning, professional-looking image.`
        }]
      }]
    });
    
    const response = await result.response;
    
    // Extract image from response
    for (const candidate of response.candidates) {
      for (const part of candidate.content.parts) {
        if (part.inlineData && part.inlineData.mimeType.startsWith('image/')) {
          // Return as data URL for browser compatibility
          const base64 = part.inlineData.data;
          const dataUrl = `data:${part.inlineData.mimeType};base64,${base64}`;
          
          // Create buffer if Buffer is available (Node.js)
          let imageBuffer = null;
          if (typeof Buffer !== 'undefined') {
            imageBuffer = Buffer.from(part.inlineData.data, 'base64');
          }
          
          return {
            ...(imageBuffer && { imageBuffer }),
            dataUrl,
            mimeType: part.inlineData.mimeType,
            width: options.width || this.config.defaultWidth,
            height: options.height || this.config.defaultHeight
          };
        }
      }
    }
    
    throw new Error('No image generated by Gemini');
  }
  
  async _generateWithReplicate(prompt, options) {
    const response = await this.config.fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${this.config.replicateApiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        version: options.model || 'black-forest-labs/flux-1.1-pro',
        input: {
          prompt: prompt,
          width: options.width || this.config.defaultWidth,
          height: options.height || this.config.defaultHeight,
          num_outputs: 1,
          output_format: 'jpg',
          output_quality: 90
        }
      })
    });
    
    if (!response.ok) {
      throw new Error(`Replicate API error: ${response.status}`);
    }
    
    const prediction = await response.json();
    
    // Poll for completion
    let result = prediction;
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await this._sleep(2000);
      
      const pollResponse = await this.config.fetch(result.urls.get, {
        headers: {
          'Authorization': `Token ${this.config.replicateApiToken}`
        }
      });
      
      result = await pollResponse.json();
    }
    
    if (result.status === 'failed') {
      throw new Error(`Replicate generation failed: ${result.error}`);
    }
    
    // Download image
    const imageUrl = result.output[0];
    const imageResponse = await this.config.fetch(imageUrl);
    const arrayBuffer = await imageResponse.arrayBuffer();
    
    // Convert to base64
    let base64;
    let imageBuffer = null;
    
    if (typeof Buffer !== 'undefined') {
      imageBuffer = Buffer.from(arrayBuffer);
      base64 = imageBuffer.toString('base64');
    } else {
      // Browser: convert ArrayBuffer to base64
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      base64 = btoa(binary);
    }
    
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    return {
      ...(imageBuffer && { imageBuffer }),
      dataUrl,
      imageUrl,
      mimeType: 'image/jpeg',
      width: options.width || this.config.defaultWidth,
      height: options.height || this.config.defaultHeight
    };
  }
  
  async _generateWithFal(prompt, options) {
    // Submit generation request
    const submitResponse = await this.config.fetch('https://queue.fal.run/fal-ai/flux-pro', {
      method: 'POST',
      headers: {
        'Authorization': `Key ${this.config.falApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        prompt: prompt,
        image_size: {
          width: options.width || this.config.defaultWidth,
          height: options.height || this.config.defaultHeight
        },
        num_images: 1,
        enable_safety_checker: true
      })
    });
    
    if (!submitResponse.ok) {
      throw new Error(`FAL API error: ${submitResponse.status}`);
    }
    
    const { request_id } = await submitResponse.json();
    
    // Poll for completion
    let result;
    let attempts = 0;
    const maxAttempts = 60;
    
    while (attempts < maxAttempts) {
      await this._sleep(2000);
      
      const statusResponse = await this.config.fetch(
        `https://queue.fal.run/fal-ai/flux-pro/requests/${request_id}/status`,
        {
          headers: {
            'Authorization': `Key ${this.config.falApiKey}`
          }
        }
      );
      
      const status = await statusResponse.json();
      
      if (status.status === 'COMPLETED') {
        const resultResponse = await this.config.fetch(
          `https://queue.fal.run/fal-ai/flux-pro/requests/${request_id}`,
          {
            headers: {
              'Authorization': `Key ${this.config.falApiKey}`
            }
          }
        );
        
        result = await resultResponse.json();
        break;
      } else if (status.status === 'FAILED') {
        throw new Error(`FAL generation failed: ${status.error}`);
      }
      
      attempts++;
    }
    
    if (!result) {
      throw new Error('FAL generation timeout');
    }
    
    // Download image
    const imageUrl = result.images[0].url;
    const imageResponse = await this.config.fetch(imageUrl);
    const arrayBuffer = await imageResponse.arrayBuffer();
    
    // Convert to base64
    let base64;
    let imageBuffer = null;
    
    if (typeof Buffer !== 'undefined') {
      imageBuffer = Buffer.from(arrayBuffer);
      base64 = imageBuffer.toString('base64');
    } else {
      // Browser: convert ArrayBuffer to base64
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      base64 = btoa(binary);
    }
    
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    
    return {
      ...(imageBuffer && { imageBuffer }),
      dataUrl,
      imageUrl,
      mimeType: 'image/jpeg',
      width: options.width || this.config.defaultWidth,
      height: options.height || this.config.defaultHeight
    };
  }
  
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
