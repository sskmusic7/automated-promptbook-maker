/**
 * =============================================================================
 * 🍌 DRIP RIPPER - GCP Cloud Function
 * =============================================================================
 * 
 * Vision AI processing to extract fashion/outfit prompts from images.
 * Based on the drip-extractor from banana-builder suite.
 * 
 * Supports multiple AI providers:
 * - Claude (Anthropic)
 * - Gemini (Google)
 * - OpenAI (GPT-4 Vision)
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

const { Storage } = require('@google-cloud/storage');
const Anthropic = require('@anthropic-ai/sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
const fetch = require('node-fetch');

// Initialize clients
const storage = new Storage();

// Configuration
const CONFIG = {
  // AI Provider: 'claude', 'gemini', or 'openai'
  AI_PROVIDER: process.env.AI_PROVIDER || 'gemini',
  
  // API Keys (set via environment variables)
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  
  // GCS Bucket
  BUCKET_NAME: process.env.BUCKET_NAME || 'your-ebook-pipeline-bucket',
  
  // Prompt Template for fashion extraction
  EXTRACTION_PROMPT: `You are a fashion AI assistant specialized in analyzing outfit photos and generating precise prompts for AI image generation.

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

Respond ONLY with the prompt, no additional commentary.`
};

/**
 * Main Cloud Function entry point
 */
exports.dripRipper = async (req, res) => {
  // Enable CORS
  res.set('Access-Control-Allow-Origin', '*');
  
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.status(204).send('');
    return;
  }
  
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }
  
  try {
    const { batchId, batchFolderId, images, callbackUrl } = req.body;
    
    if (!batchId || !images || !Array.isArray(images)) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }
    
    console.log(`Processing batch: ${batchId} with ${images.length} images`);
    
    // Process all images
    const prompts = await Promise.all(
      images.map(async (imageData) => {
        try {
          const extractedPrompt = await extractPromptFromImage(imageData);
          return {
            promptFolderId: imageData.promptFolderId,
            promptFolderName: imageData.promptFolderName,
            extractedPrompt: extractedPrompt,
            success: true
          };
        } catch (error) {
          console.error(`Error processing ${imageData.promptFolderName}:`, error);
          return {
            promptFolderId: imageData.promptFolderId,
            promptFolderName: imageData.promptFolderName,
            extractedPrompt: null,
            success: false,
            error: error.message
          };
        }
      })
    );
    
    // Send callback to Google Apps Script
    if (callbackUrl) {
      await sendCallback(callbackUrl, {
        action: 'dripRipperComplete',
        batchId: batchId,
        batchFolderId: batchFolderId,
        prompts: prompts
      });
    }
    
    res.status(200).json({
      status: 'success',
      batchId: batchId,
      processedCount: prompts.filter(p => p.success).length,
      prompts: prompts
    });
    
  } catch (error) {
    console.error('Drip Ripper error:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Extracts a fashion prompt from an image using the configured AI provider
 */
async function extractPromptFromImage(imageData) {
  const { references } = imageData;
  
  if (!references || references.length === 0) {
    throw new Error('No reference images provided');
  }
  
  // Use the first reference image
  const primaryImage = references[0];
  const imageBytes = await downloadImage(primaryImage.gcsUrl);
  const base64Image = imageBytes.toString('base64');
  const mimeType = getMimeType(primaryImage.fileName);
  
  switch (CONFIG.AI_PROVIDER) {
    case 'claude':
      return await extractWithClaude(base64Image, mimeType);
    case 'gemini':
      return await extractWithGemini(base64Image, mimeType);
    case 'openai':
      return await extractWithOpenAI(base64Image, mimeType);
    default:
      throw new Error(`Unknown AI provider: ${CONFIG.AI_PROVIDER}`);
  }
}

/**
 * Extract prompt using Claude (Anthropic)
 */
async function extractWithClaude(base64Image, mimeType) {
  const anthropic = new Anthropic({
    apiKey: CONFIG.ANTHROPIC_API_KEY
  });
  
  const response = await anthropic.messages.create({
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
            text: CONFIG.EXTRACTION_PROMPT
          }
        ]
      }
    ]
  });
  
  return response.content[0].text;
}

/**
 * Extract prompt using Gemini (Google)
 */
async function extractWithGemini(base64Image, mimeType) {
  const genAI = new GoogleGenerativeAI(CONFIG.GOOGLE_API_KEY);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  
  const imagePart = {
    inlineData: {
      data: base64Image,
      mimeType: mimeType
    }
  };
  
  const result = await model.generateContent([CONFIG.EXTRACTION_PROMPT, imagePart]);
  const response = await result.response;
  
  return response.text();
}

/**
 * Extract prompt using OpenAI (GPT-4 Vision)
 */
async function extractWithOpenAI(base64Image, mimeType) {
  const openai = new OpenAI({
    apiKey: CONFIG.OPENAI_API_KEY
  });
  
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: CONFIG.EXTRACTION_PROMPT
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

/**
 * Downloads an image from GCS or URL
 */
async function downloadImage(url) {
  if (url.startsWith('gs://')) {
    // GCS URL
    const [bucket, ...objectParts] = url.replace('gs://', '').split('/');
    const objectName = objectParts.join('/');
    const [fileContents] = await storage.bucket(bucket).file(objectName).download();
    return fileContents;
  } else if (url.startsWith('https://storage.googleapis.com/')) {
    // Public GCS URL
    const response = await fetch(url);
    const buffer = await response.buffer();
    return buffer;
  } else {
    // Generic URL
    const response = await fetch(url);
    const buffer = await response.buffer();
    return buffer;
  }
}

/**
 * Sends callback to Google Apps Script
 */
async function sendCallback(callbackUrl, data) {
  try {
    const response = await fetch(callbackUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    
    if (!response.ok) {
      console.error('Callback failed:', response.status, await response.text());
    }
  } catch (error) {
    console.error('Error sending callback:', error);
  }
}

/**
 * Gets MIME type from filename
 */
function getMimeType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const mimeTypes = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp'
  };
  return mimeTypes[ext] || 'image/jpeg';
}

/**
 * Health check endpoint
 */
exports.health = (req, res) => {
  res.status(200).json({
    status: 'healthy',
    provider: CONFIG.AI_PROVIDER,
    version: '1.0.0'
  });
};
