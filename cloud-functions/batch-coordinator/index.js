/**
 * =============================================================================
 * 🍌 BATCH COORDINATOR - GCP Cloud Function
 * =============================================================================
 * 
 * Coordinates batch image generation using the Banana Suite methodology.
 * Takes prompts + reference images and generates new images via AI.
 * 
 * Integrates with:
 * - Gemini 2.5 Flash Image Generation
 * - Or external generation APIs (Replicate, FAL, etc.)
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

const { Storage } = require('@google-cloud/storage');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fetch = require('node-fetch');

// Initialize clients
const storage = new Storage();

// Configuration
const CONFIG = {
  // Generation Provider: 'gemini', 'replicate', 'fal', or 'custom'
  GENERATION_PROVIDER: process.env.GENERATION_PROVIDER || 'gemini',
  
  // API Keys
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
  REPLICATE_API_TOKEN: process.env.REPLICATE_API_TOKEN,
  FAL_API_KEY: process.env.FAL_API_KEY,
  
  // GCS Configuration
  BUCKET_NAME: process.env.BUCKET_NAME || process.env.GCS_BUCKET_NAME,
  OUTPUT_PREFIX: 'generated/',
  
  // Generation Settings
  DEFAULT_WIDTH: 1024,
  DEFAULT_HEIGHT: 1024,
  DEFAULT_STYLE: 'photorealistic, high resolution, raw iPhone aesthetic',
  
  // Rate Limiting
  REQUESTS_PER_MINUTE: 10,
  DELAY_BETWEEN_REQUESTS_MS: 6000
};

/**
 * Main Cloud Function entry point
 */
exports.batchCoordinator = async (req, res) => {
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
    const { batchId, batchFolderId, prompts, callbackUrl } = req.body;
    
    if (!batchId || !prompts || !Array.isArray(prompts)) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }
    
    console.log(`Processing batch: ${batchId} with ${prompts.length} prompts`);
    
    // Process all prompts with rate limiting
    const results = [];
    
    for (let i = 0; i < prompts.length; i++) {
      const prompt = prompts[i];
      
      if (!prompt.success || !prompt.extractedPrompt) {
        results.push({
          promptFolderId: prompt.promptFolderId,
          promptFolderName: prompt.promptFolderName,
          success: false,
          error: 'No valid prompt available'
        });
        continue;
      }
      
      try {
        console.log(`Generating image ${i + 1}/${prompts.length}: ${prompt.promptFolderName}`);
        
        const generatedImageUrl = await generateImage(
          prompt.extractedPrompt,
          batchId,
          prompt.promptFolderName
        );
        
        results.push({
          promptFolderId: prompt.promptFolderId,
          promptFolderName: prompt.promptFolderName,
          generatedImageUrl: generatedImageUrl,
          success: true
        });
        
        // Rate limiting delay
        if (i < prompts.length - 1) {
          await sleep(CONFIG.DELAY_BETWEEN_REQUESTS_MS);
        }
        
      } catch (error) {
        console.error(`Error generating for ${prompt.promptFolderName}:`, error);
        results.push({
          promptFolderId: prompt.promptFolderId,
          promptFolderName: prompt.promptFolderName,
          success: false,
          error: error.message
        });
      }
    }
    
    // Send callback to Google Apps Script
    if (callbackUrl) {
      await sendCallback(callbackUrl, {
        action: 'batchGenerationComplete',
        batchId: batchId,
        batchFolderId: batchFolderId,
        results: results
      });
    }
    
    res.status(200).json({
      status: 'success',
      batchId: batchId,
      generatedCount: results.filter(r => r.success).length,
      totalCount: results.length,
      results: results
    });
    
  } catch (error) {
    console.error('Batch Coordinator error:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Generates an image using the configured provider
 */
async function generateImage(prompt, batchId, promptFolderName) {
  const enhancedPrompt = `${prompt}\n\nStyle: ${CONFIG.DEFAULT_STYLE}`;
  
  switch (CONFIG.GENERATION_PROVIDER) {
    case 'gemini':
      return await generateWithGemini(enhancedPrompt, batchId, promptFolderName);
    case 'replicate':
      return await generateWithReplicate(enhancedPrompt, batchId, promptFolderName);
    case 'fal':
      return await generateWithFal(enhancedPrompt, batchId, promptFolderName);
    default:
      throw new Error(`Unknown provider: ${CONFIG.GENERATION_PROVIDER}`);
  }
}

/**
 * Generate image using Gemini 2.5 Flash
 */
async function generateWithGemini(prompt, batchId, promptFolderName) {
  const genAI = new GoogleGenerativeAI(CONFIG.GOOGLE_API_KEY);
  
  // Use Gemini 2.5 Flash Image (Nano Banana) - Official model for image generation
  // Released: August 26, 2025 | Model ID: gemini-2.5-flash-image
  const model = genAI.getGenerativeModel({ 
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
        // Save to GCS
        const imageBuffer = Buffer.from(part.inlineData.data, 'base64');
        const gcsUrl = await saveToGCS(imageBuffer, batchId, promptFolderName, 'image/jpeg');
        return gcsUrl;
      }
    }
  }
  
  throw new Error('No image generated by Gemini');
}

/**
 * Generate image using Replicate (e.g., FLUX, SDXL)
 */
async function generateWithReplicate(prompt, batchId, promptFolderName) {
  const response = await fetch('https://api.replicate.com/v1/predictions', {
    method: 'POST',
    headers: {
      'Authorization': `Token ${CONFIG.REPLICATE_API_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      // Using FLUX for high quality fashion images
      version: 'black-forest-labs/flux-1.1-pro',
      input: {
        prompt: prompt,
        width: CONFIG.DEFAULT_WIDTH,
        height: CONFIG.DEFAULT_HEIGHT,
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
    await sleep(2000);
    
    const pollResponse = await fetch(result.urls.get, {
      headers: {
        'Authorization': `Token ${CONFIG.REPLICATE_API_TOKEN}`
      }
    });
    
    result = await pollResponse.json();
  }
  
  if (result.status === 'failed') {
    throw new Error(`Replicate generation failed: ${result.error}`);
  }
  
  // Download and save to GCS
  const imageUrl = result.output[0];
  const imageResponse = await fetch(imageUrl);
  const imageBuffer = await imageResponse.buffer();
  
  return await saveToGCS(imageBuffer, batchId, promptFolderName, 'image/jpeg');
}

/**
 * Generate image using FAL.ai (e.g., FLUX, SDXL Lightning)
 */
async function generateWithFal(prompt, batchId, promptFolderName) {
  // Submit generation request
  const submitResponse = await fetch('https://queue.fal.run/fal-ai/flux-pro', {
    method: 'POST',
    headers: {
      'Authorization': `Key ${CONFIG.FAL_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt: prompt,
      image_size: {
        width: CONFIG.DEFAULT_WIDTH,
        height: CONFIG.DEFAULT_HEIGHT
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
    await sleep(2000);
    
    const statusResponse = await fetch(`https://queue.fal.run/fal-ai/flux-pro/requests/${request_id}/status`, {
      headers: {
        'Authorization': `Key ${CONFIG.FAL_API_KEY}`
      }
    });
    
    const status = await statusResponse.json();
    
    if (status.status === 'COMPLETED') {
      // Get result
      const resultResponse = await fetch(`https://queue.fal.run/fal-ai/flux-pro/requests/${request_id}`, {
        headers: {
          'Authorization': `Key ${CONFIG.FAL_API_KEY}`
        }
      });
      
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
  
  // Download and save to GCS
  const imageUrl = result.images[0].url;
  const imageResponse = await fetch(imageUrl);
  const imageBuffer = await imageResponse.buffer();
  
  return await saveToGCS(imageBuffer, batchId, promptFolderName, 'image/jpeg');
}

/**
 * Saves an image buffer to Google Cloud Storage
 */
async function saveToGCS(imageBuffer, batchId, promptFolderName, mimeType) {
  const bucket = storage.bucket(CONFIG.BUCKET_NAME);
  const fileName = `${CONFIG.OUTPUT_PREFIX}${batchId}/${promptFolderName}/generated.jpg`;
  const file = bucket.file(fileName);
  
  await file.save(imageBuffer, {
    metadata: {
      contentType: mimeType
    }
  });
  
  // Make publicly accessible
  await file.makePublic();
  
  return `https://storage.googleapis.com/${CONFIG.BUCKET_NAME}/${fileName}`;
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
 * Sleep utility
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Health check endpoint
 */
exports.health = (req, res) => {
  res.status(200).json({
    status: 'healthy',
    provider: CONFIG.GENERATION_PROVIDER,
    version: '1.0.0'
  });
};
