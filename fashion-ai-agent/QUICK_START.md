# Quick Start Guide

## Installation

### Option 1: Copy to Your Project

Simply copy the `fashion-ai-agent` folder to your project:

```bash
cp -r fashion-ai-agent /path/to/your/project/
```

### Option 2: Install as NPM Package (if published)

```bash
npm install fashion-ai-agent
```

## Basic Setup

### 1. Get API Keys

You'll need at least one API key:

- **Gemini** (recommended): Get from [Google AI Studio](https://makersuite.google.com/app/apikey)
- **Claude**: Get from [Anthropic Console](https://console.anthropic.com/)
- **OpenAI**: Get from [OpenAI Platform](https://platform.openai.com/api-keys)

### 2. Initialize the Agent

```javascript
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',  // Analyzes images
  generationProvider: 'gemini',   // Generates images
  googleApiKey: 'your-api-key-here'
});
```

### 3. Use It!

```javascript
// Extract prompt from image
const prompt = await agent.extractPrompt('https://example.com/outfit.jpg');

// Generate image from prompt
const result = await agent.generateImage(prompt);
console.log(result.dataUrl); // Base64 image data

// Or do both at once
const processed = await agent.processImage('https://example.com/outfit.jpg');
console.log(processed.extractedPrompt);
console.log(processed.generatedImage);
```

## Browser Usage

1. Copy the `fashion-ai-agent` folder to your project
2. Import in your HTML:

```html
<script type="module">
  import { FashionAIAgent } from './fashion-ai-agent/browser.js';
  
  const agent = new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: 'your-api-key'
  });
  
  // Use file input
  const fileInput = document.querySelector('input[type="file"]');
  const result = await agent.processImage(fileInput.files[0]);
</script>
```

Or open `example.html` in your browser (after setting up a local server).

## Node.js Usage

```javascript
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY
});

// Process image from URL
const result = await agent.processImage('https://example.com/outfit.jpg');

// Or from file
import fs from 'fs';
const imageBuffer = fs.readFileSync('outfit.jpg');
const result = await agent.processImage(imageBuffer);
```

## Next Steps

- See [README.md](./README.md) for full documentation
- See [USAGE_EXAMPLES.md](./USAGE_EXAMPLES.md) for more examples
- Check `example.html` for a working browser demo

## Troubleshooting

**"Fetch function is required"**
- In Node.js < 18, install `node-fetch` and pass it in config:
  ```javascript
  import fetch from 'node-fetch';
  const agent = new FashionAIAgent({
    fetch: fetch,
    // ... other config
  });
  ```

**"Missing API key"**
- Make sure you've provided the correct API key for your chosen provider
- Check that the key is valid and has the right permissions

**Browser CORS errors**
- If using image URLs, make sure they allow CORS
- Consider using a proxy server or uploading images directly
