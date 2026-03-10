# 🍌 Fashion AI Agent

A standalone AI agent for fashion image analysis and generation. Combines **Drip Ripper** (prompt extraction from images) and **Nano Banana** (image generation) into a single, easy-to-use package that can be dropped into any project.

## Features

- 🎨 **Extract fashion prompts from images** using Vision AI (Claude, Gemini, OpenAI)
- 🖼️ **Generate fashion images from prompts** using Gemini 2.5 Flash, Replicate, or FAL.ai
- 🔄 **Complete pipeline**: Analyze image → Extract prompt → Generate new image
- 🌐 **Universal compatibility**: Works in Node.js, browsers, and any JavaScript environment
- ⚡ **Batch processing**: Process multiple images at once
- 🔌 **Pluggable storage**: Optional storage adapters for saving generated images

## Installation

```bash
npm install fashion-ai-agent
```

Or use directly in your project:

```bash
# Copy the package to your project
cp -r fashion-ai-agent ./your-project/
```

## Quick Start

### Node.js / Server-Side

```javascript
import { FashionAIAgent } from 'fashion-ai-agent';

// Initialize the agent
const agent = new FashionAIAgent({
  // Extraction provider (analyzes images)
  extractionProvider: 'gemini', // or 'claude', 'openai'
  googleApiKey: 'your-google-api-key',
  
  // Generation provider (creates images)
  generationProvider: 'gemini', // or 'replicate', 'fal'
  
  // Optional: Custom style
  defaultStyle: 'photorealistic, high resolution, raw iPhone aesthetic'
});

// Extract prompt from an image
const prompt = await agent.extractPrompt('https://example.com/fashion-photo.jpg');
console.log('Extracted prompt:', prompt);

// Generate image from a prompt
const result = await agent.generateImage(prompt);
console.log('Generated image:', result.dataUrl); // Base64 data URL

// Complete pipeline: Extract + Generate
const processed = await agent.processImage('https://example.com/fashion-photo.jpg');
console.log('Extracted prompt:', processed.extractedPrompt);
console.log('Generated image:', processed.generatedImage);
```

### Browser / Frontend

```html
<!DOCTYPE html>
<html>
<head>
  <title>Fashion AI Agent</title>
</head>
<body>
  <input type="file" id="imageInput" accept="image/*">
  <button onclick="processImage()">Process Image</button>
  <div id="result"></div>

  <script type="module">
    import { FashionAIAgent } from './fashion-ai-agent/browser.js';
    
    const agent = new FashionAIAgent({
      extractionProvider: 'gemini',
      googleApiKey: 'your-google-api-key',
      generationProvider: 'gemini'
    });
    
    window.processImage = async function() {
      const fileInput = document.getElementById('imageInput');
      const file = fileInput.files[0];
      
      if (!file) {
        alert('Please select an image');
        return;
      }
      
      try {
        const result = await agent.processImage(file);
        
        document.getElementById('result').innerHTML = `
          <h3>Extracted Prompt:</h3>
          <p>${result.extractedPrompt}</p>
          <h3>Generated Image:</h3>
          <img src="${result.generatedImage}" style="max-width: 500px;">
        `;
      } catch (error) {
        console.error('Error:', error);
        alert('Error processing image: ' + error.message);
      }
    };
  </script>
</body>
</html>
```

## API Reference

### FashionAIAgent

Main class that combines extraction and generation capabilities.

#### Constructor

```javascript
new FashionAIAgent(config)
```

**Config Options:**

- `extractionProvider` (string): `'gemini'`, `'claude'`, or `'openai'` - AI provider for prompt extraction
- `generationProvider` (string): `'gemini'`, `'replicate'`, or `'fal'` - AI provider for image generation
- `googleApiKey` (string): Google API key (for Gemini)
- `anthropicApiKey` (string): Anthropic API key (for Claude)
- `openaiApiKey` (string): OpenAI API key (for GPT-4 Vision)
- `replicateApiToken` (string): Replicate API token
- `falApiKey` (string): FAL.ai API key
- `defaultWidth` (number): Default image width (default: 1024)
- `defaultHeight` (number): Default image height (default: 1024)
- `defaultStyle` (string): Default style prompt
- `extractionPrompt` (string): Custom prompt for extraction
- `delayBetweenRequests` (number): Delay between batch requests in ms (default: 6000)
- `storage` (object): Storage adapter for saving images (optional)
- `fetch` (function): Custom fetch function (default: global fetch)

#### Methods

##### `extractPrompt(image, mimeType?)`

Extract a fashion prompt from an image.

**Parameters:**
- `image`: Image URL (string), base64 string, Buffer (Node.js), Blob, or File (browser)
- `mimeType` (optional): MIME type of the image

**Returns:** `Promise<string>` - Extracted fashion prompt

**Example:**
```javascript
const prompt = await agent.extractPrompt('https://example.com/outfit.jpg');
// or
const prompt = await agent.extractPrompt(fileInput.files[0]);
```

##### `extractPrompts(images)`

Extract prompts from multiple images.

**Parameters:**
- `images`: Array of images

**Returns:** `Promise<Array>` - Array of extraction results

**Example:**
```javascript
const results = await agent.extractPrompts([
  'https://example.com/outfit1.jpg',
  'https://example.com/outfit2.jpg'
]);
```

##### `generateImage(prompt, options?)`

Generate an image from a fashion prompt.

**Parameters:**
- `prompt`: Fashion prompt string
- `options`: Optional generation options
  - `width`: Image width
  - `height`: Image height
  - `filename`: Filename for storage

**Returns:** `Promise<Object>` - Generated image data
- `dataUrl`: Base64 data URL (for browser display)
- `imageBuffer`: Buffer (Node.js)
- `imageUrl`: URL (if using external provider)
- `mimeType`: Image MIME type
- `storageUrl`: Storage URL (if storage adapter configured)

**Example:**
```javascript
const result = await agent.generateImage('A stylish woman wearing...');
const img = document.createElement('img');
img.src = result.dataUrl;
document.body.appendChild(img);
```

##### `generateImages(prompts, options?)`

Generate multiple images from prompts.

**Parameters:**
- `prompts`: Array of prompt strings
- `options`: Optional generation options

**Returns:** `Promise<Array>` - Array of generation results

##### `processImage(sourceImage, options?)`

Complete pipeline: Extract prompt from image, then generate new image.

**Parameters:**
- `sourceImage`: Source image to analyze
- `options`: Optional options for extraction and generation

**Returns:** `Promise<Object>` - Processing result
- `extractedPrompt`: Extracted prompt
- `generatedImage`: Generated image (data URL or URL)
- `generatedImageData`: Full generation data
- `success`: Success status

**Example:**
```javascript
const result = await agent.processImage('https://example.com/outfit.jpg');
console.log('Prompt:', result.extractedPrompt);
console.log('Image:', result.generatedImage);
```

##### `processImages(sourceImages, options?)`

Process multiple images: Extract prompts and generate new images.

**Parameters:**
- `sourceImages`: Array of source images
- `options`: Optional options

**Returns:** `Promise<Array>` - Array of processing results

##### `healthCheck()`

Check API keys and connectivity.

**Returns:** `Promise<Object>` - Health status

**Example:**
```javascript
const health = await agent.healthCheck();
console.log('Healthy:', health.healthy);
console.log('Errors:', health.errors);
```

## Usage Examples

### React Component

```jsx
import React, { useState } from 'react';
import { FashionAIAgent } from 'fashion-ai-agent';

function FashionProcessor() {
  const [agent] = useState(() => new FashionAIAgent({
    extractionProvider: 'gemini',
    googleApiKey: process.env.REACT_APP_GOOGLE_API_KEY,
    generationProvider: 'gemini'
  }));
  
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setLoading(true);
    try {
      const processed = await agent.processImage(file);
      setResult(processed);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div>
      <input type="file" onChange={handleFileChange} accept="image/*" />
      {loading && <p>Processing...</p>}
      {result && (
        <div>
          <h3>Extracted Prompt:</h3>
          <p>{result.extractedPrompt}</p>
          <h3>Generated Image:</h3>
          <img src={result.generatedImage} alt="Generated" />
        </div>
      )}
    </div>
  );
}
```

### Next.js API Route

```javascript
// pages/api/fashion/process.js
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY,
  generationProvider: 'gemini'
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  try {
    const { imageUrl } = req.body;
    const result = await agent.processImage(imageUrl);
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
```

### Express.js Server

```javascript
import express from 'express';
import multer from 'multer';
import { FashionAIAgent } from 'fashion-ai-agent';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY,
  generationProvider: 'gemini'
});

app.post('/api/fashion/process', upload.single('image'), async (req, res) => {
  try {
    const result = await agent.processImage(req.file.buffer);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000);
```

## Storage Adapters

You can provide a custom storage adapter to save generated images:

```javascript
const storageAdapter = {
  async save(imageBuffer, filename, config) {
    // Save to your storage (S3, GCS, local, etc.)
    // Return the public URL
    return 'https://your-storage.com/path/to/image.jpg';
  }
};

const agent = new FashionAIAgent({
  // ... other config
  storage: storageAdapter,
  storageConfig: {
    bucket: 'my-bucket',
    folder: 'generated'
  }
});
```

## API Keys

You'll need API keys for the providers you want to use:

- **Gemini**: Get from [Google AI Studio](https://makersuite.google.com/app/apikey)
- **Claude**: Get from [Anthropic Console](https://console.anthropic.com/)
- **OpenAI**: Get from [OpenAI Platform](https://platform.openai.com/api-keys)
- **Replicate**: Get from [Replicate](https://replicate.com/account/api-tokens)
- **FAL.ai**: Get from [FAL.ai](https://fal.ai/dashboard)

## License

MIT

## Author

Big Mitch / Playbook MPR

---

Built with ❤️ using the Nano Banana Suite
