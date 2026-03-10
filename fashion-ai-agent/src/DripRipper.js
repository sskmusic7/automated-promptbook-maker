/**
 * =============================================================================
 * 🍌 DRIP RIPPER - Fashion Prompt Extractor
 * =============================================================================
 * 
 * Vision AI processing to extract fashion/outfit prompts from images.
 * Supports multiple AI providers: Claude, Gemini, OpenAI
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

export class DripRipper {
  constructor(config = {}) {
    this.config = {
      // AI Provider: 'claude', 'gemini', or 'openai'
      aiProvider: config.aiProvider || 'gemini',
      
      // API Keys
      anthropicApiKey: config.anthropicApiKey || (typeof process !== 'undefined' ? process.env.ANTHROPIC_API_KEY : undefined),
      googleApiKey: config.googleApiKey || (typeof process !== 'undefined' ? process.env.GOOGLE_API_KEY : undefined),
      openaiApiKey: config.openaiApiKey || (typeof process !== 'undefined' ? process.env.OPENAI_API_KEY : undefined),
      
      // Custom prompt template
      extractionPrompt: config.extractionPrompt || this.getDefaultPrompt(),
      
      // Fetch function (for browser compatibility)
      fetch: config.fetch || (typeof fetch !== 'undefined' ? fetch : null)
    };
    
    if (!this.config.fetch) {
      throw new Error('Fetch function is required. Provide fetch in config or ensure it\'s available globally.');
    }
    
    this._initializeClients();
  }
  
  getDefaultPrompt() {
    return `You are a fashion AI assistant specialized in analyzing outfit photos and generating precise prompts for AI image generation.

Analyze this image and extract a detailed prompt that could be used to recreate this outfit/look with AI image generation.

Your prompt should include:
1. **Subject Description**: Gender, approximate age range, ethnicity/skin tone (if visible), body type
2. **Clothing Items**: Every piece of clothing in detail (type, color, pattern, material, fit, brand style)
3. **Accessories**: Jewelry, bags, hats, sunglasses, watches, etc.
4. **Footwear**: Type, style, color, heel height if applicable
5. **Hair & Makeup**: Hairstyle, hair color, makeup style (if visible)
6. **Pose & Attitude**: Body language, facial expression, vibe/mood
7. **Setting/Background**: Location, lighting, atmosphere (for context)
8. **Photography Style**: Aesthetic, iPhone raw style, editorial, street style, etc.

Format your response as a single, detailed prompt paragraph that flows naturally and could be used directly for AI image generation. The prompt should evoke the "raw iPhone aesthetic" - candid, authentic, high-resolution mobile photography.

Example format:
"A [subject description] wearing [clothing details]. [Accessories]. [Footwear]. [Hair/makeup]. [Pose/attitude]. Shot in [setting] with [photography style]."

Respond ONLY with the prompt, no additional commentary.`;
  }
  
  _initializeClients() {
    if (this.config.aiProvider === 'claude' && !this.config.anthropicApiKey) {
      throw new Error('Anthropic API key is required for Claude provider');
    }
    if (this.config.aiProvider === 'gemini' && !this.config.googleApiKey) {
      throw new Error('Google API key is required for Gemini provider');
    }
    if (this.config.aiProvider === 'openai' && !this.config.openaiApiKey) {
      throw new Error('OpenAI API key is required for OpenAI provider');
    }
    
    // Lazy load clients when needed
    this._claudeClient = null;
    this._geminiClient = null;
    this._openaiClient = null;
  }
  
  /**
   * Extract fashion prompt from an image
   * @param {string|Buffer|Blob|File} image - Image URL, base64 string, Buffer, Blob, or File
   * @param {string} mimeType - Optional MIME type (auto-detected if not provided)
   * @returns {Promise<string>} Extracted fashion prompt
   */
  async extractPrompt(image, mimeType = null) {
    const { base64Image, detectedMimeType } = await this._prepareImage(image, mimeType);
    const finalMimeType = mimeType || detectedMimeType || 'image/jpeg';
    
    switch (this.config.aiProvider) {
      case 'claude':
        return await this._extractWithClaude(base64Image, finalMimeType);
      case 'gemini':
        return await this._extractWithGemini(base64Image, finalMimeType);
      case 'openai':
        return await this._extractWithOpenAI(base64Image, finalMimeType);
      default:
        throw new Error(`Unknown AI provider: ${this.config.aiProvider}`);
    }
  }
  
  /**
   * Extract prompts from multiple images
   * @param {Array} images - Array of images
   * @returns {Promise<Array>} Array of extracted prompts with metadata
   */
  async extractPrompts(images) {
    const results = await Promise.all(
      images.map(async (image, index) => {
        try {
          const prompt = await this.extractPrompt(image);
          return {
            index,
            prompt,
            success: true
          };
        } catch (error) {
          return {
            index,
            prompt: null,
            success: false,
            error: error.message
          };
        }
      })
    );
    
    return results;
  }
  
  async _prepareImage(image, mimeType) {
    // If it's already a base64 string
    if (typeof image === 'string') {
      if (image.startsWith('data:')) {
        // Data URL
        const [header, data] = image.split(',');
        const mimeMatch = header.match(/data:([^;]+)/);
        return {
          base64Image: data,
          detectedMimeType: mimeMatch ? mimeMatch[1] : mimeType || 'image/jpeg'
        };
      } else if (image.startsWith('http://') || image.startsWith('https://')) {
        // URL - fetch and convert
        const response = await this.config.fetch(image);
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        return {
          base64Image: buffer.toString('base64'),
          detectedMimeType: response.headers.get('content-type') || mimeType || 'image/jpeg'
        };
      } else {
        // Assume it's base64 without data URL prefix
        return {
          base64Image: image,
          detectedMimeType: mimeType || 'image/jpeg'
        };
      }
    }
    
    // If it's a Buffer (Node.js)
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(image)) {
      return {
        base64Image: image.toString('base64'),
        detectedMimeType: mimeType || 'image/jpeg'
      };
    }
    
    // If it's a Blob or File (Browser)
    if (image instanceof Blob || (typeof File !== 'undefined' && image instanceof File)) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result;
          if (typeof result === 'string') {
            const [header, data] = result.split(',');
            const mimeMatch = header.match(/data:([^;]+)/);
            resolve({
              base64Image: data,
              detectedMimeType: mimeMatch ? mimeMatch[1] : image.type || mimeType || 'image/jpeg'
            });
          } else {
            reject(new Error('Failed to read image as base64'));
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(image);
      });
    }
    
    throw new Error('Unsupported image format. Provide URL, base64 string, Buffer, Blob, or File.');
  }
  
  async _extractWithClaude(base64Image, mimeType) {
    if (!this._claudeClient) {
      const { Anthropic } = await import('@anthropic-ai/sdk');
      this._claudeClient = new Anthropic({
        apiKey: this.config.anthropicApiKey
      });
    }
    
    const response = await this._claudeClient.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mimeType,
                data: base64Image
              }
            },
            {
              type: 'text',
              text: this.config.extractionPrompt
            }
          ]
        }
      ]
    });
    
    return response.content[0].text;
  }
  
  async _extractWithGemini(base64Image, mimeType) {
    if (!this._geminiClient) {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      this._geminiClient = new GoogleGenerativeAI(this.config.googleApiKey);
    }
    
    const model = this._geminiClient.getGenerativeModel({ 
      model: 'gemini-2.5-flash-image' 
    });
    
    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: mimeType
      }
    };
    
    const result = await model.generateContent([
      this.config.extractionPrompt,
      imagePart
    ]);
    const response = await result.response;
    
    return response.text();
  }
  
  async _extractWithOpenAI(base64Image, mimeType) {
    if (!this._openaiClient) {
      const OpenAI = (await import('openai')).default;
      this._openaiClient = new OpenAI({
        apiKey: this.config.openaiApiKey
      });
    }
    
    const response = await this._openaiClient.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: this.config.extractionPrompt
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${mimeType};base64,${base64Image}`
              }
            }
          ]
        }
      ],
      max_tokens: 1024
    });
    
    return response.choices[0].message.content;
  }
}
