# Integration Guide

This guide shows you how to integrate the Fashion AI Agent into different types of projects.

## Table of Contents

- [Web Applications](#web-applications)
- [Mobile Apps](#mobile-apps)
- [Backend Services](#backend-services)
- [Serverless Functions](#serverless-functions)
- [Desktop Applications](#desktop-applications)

## Web Applications

### Vanilla JavaScript

```html
<!DOCTYPE html>
<html>
<head>
  <title>Fashion AI</title>
</head>
<body>
  <input type="file" id="imageInput" accept="image/*">
  <button onclick="process()">Process</button>
  <div id="result"></div>

  <script type="module">
    import { FashionAIAgent } from './fashion-ai-agent/browser.js';
    
    const agent = new FashionAIAgent({
      extractionProvider: 'gemini',
      generationProvider: 'gemini',
      googleApiKey: 'YOUR_KEY'
    });
    
    window.process = async () => {
      const file = document.getElementById('imageInput').files[0];
      const result = await agent.processImage(file);
      document.getElementById('result').innerHTML = `
        <p>${result.extractedPrompt}</p>
        <img src="${result.generatedImage}">
      `;
    };
  </script>
</body>
</html>
```

### React

```bash
npm install fashion-ai-agent
```

```jsx
import React, { useState } from 'react';
import { FashionAIAgent } from 'fashion-ai-agent';

function App() {
  const [agent] = useState(() => new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: process.env.REACT_APP_GOOGLE_API_KEY
  }));
  
  const [result, setResult] = useState(null);
  
  const handleFile = async (e) => {
    const file = e.target.files[0];
    const processed = await agent.processImage(file);
    setResult(processed);
  };
  
  return (
    <div>
      <input type="file" onChange={handleFile} />
      {result && (
        <>
          <p>{result.extractedPrompt}</p>
          <img src={result.generatedImage} alt="Generated" />
        </>
      )}
    </div>
  );
}
```

### Vue.js

```bash
npm install fashion-ai-agent
```

```vue
<template>
  <div>
    <input type="file" @change="handleFile" />
    <div v-if="result">
      <p>{{ result.extractedPrompt }}</p>
      <img :src="result.generatedImage" />
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: import.meta.env.VITE_GOOGLE_API_KEY
});

const result = ref(null);

const handleFile = async (e) => {
  const file = e.target.files[0];
  result.value = await agent.processImage(file);
};
</script>
```

### Angular

```bash
npm install fashion-ai-agent
```

```typescript
import { Component } from '@angular/core';
import { FashionAIAgent } from 'fashion-ai-agent';

@Component({
  selector: 'app-fashion',
  template: `
    <input type="file" (change)="handleFile($event)" />
    <div *ngIf="result">
      <p>{{ result.extractedPrompt }}</p>
      <img [src]="result.generatedImage" />
    </div>
  `
})
export class FashionComponent {
  private agent = new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: environment.googleApiKey
  });
  
  result: any = null;
  
  async handleFile(event: any) {
    const file = event.target.files[0];
    this.result = await this.agent.processImage(file);
  }
}
```

## Mobile Apps

### React Native

```bash
npm install fashion-ai-agent
npm install react-native-fs  # For file handling
```

```jsx
import { FashionAIAgent } from 'fashion-ai-agent';
import { launchImageLibrary } from 'react-native-image-picker';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'YOUR_KEY'
});

const processImage = async () => {
  const result = await launchImageLibrary({ mediaType: 'photo' });
  if (result.assets?.[0]) {
    const processed = await agent.processImage(result.assets[0].uri);
    // Display result
  }
};
```

### Flutter (via JavaScript Bridge)

Use a JavaScript bridge or create a REST API endpoint that uses the agent.

## Backend Services

### Express.js

```bash
npm install express fashion-ai-agent multer
```

```javascript
import express from 'express';
import multer from 'multer';
import { FashionAIAgent } from 'fashion-ai-agent';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY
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

### FastAPI (Python with JavaScript Bridge)

Use Node.js subprocess or create a microservice:

```python
import subprocess
import json

def process_fashion_image(image_path):
    result = subprocess.run(
        ['node', 'process.js', image_path],
        capture_output=True,
        text=True
    )
    return json.loads(result.stdout)
```

### Next.js API Routes

```javascript
// app/api/fashion/route.js
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY
});

export async function POST(request) {
  const { imageUrl } = await request.json();
  const result = await agent.processImage(imageUrl);
  return Response.json(result);
}
```

## Serverless Functions

### Vercel Serverless Function

```javascript
// api/fashion.js
import { FashionAIAgent } from 'fashion-ai-agent';

export default async function handler(req, res) {
  const agent = new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: process.env.GOOGLE_API_KEY
  });
  
  const { imageUrl } = req.body;
  const result = await agent.processImage(imageUrl);
  
  res.json(result);
}
```

### AWS Lambda

```javascript
// lambda.js
import { FashionAIAgent } from 'fashion-ai-agent';

export const handler = async (event) => {
  const agent = new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: process.env.GOOGLE_API_KEY
  });
  
  const { imageUrl } = JSON.parse(event.body);
  const result = await agent.processImage(imageUrl);
  
  return {
    statusCode: 200,
    body: JSON.stringify(result)
  };
};
```

### Google Cloud Functions

```javascript
// index.js
import { FashionAIAgent } from 'fashion-ai-agent';

export const processFashion = async (req, res) => {
  const agent = new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: process.env.GOOGLE_API_KEY
  });
  
  const { imageUrl } = req.body;
  const result = await agent.processImage(imageUrl);
  
  res.json(result);
};
```

## Desktop Applications

### Electron

```bash
npm install fashion-ai-agent
```

```javascript
// main.js
import { FashionAIAgent } from 'fashion-ai-agent';
import { ipcMain } from 'electron';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY
});

ipcMain.handle('process-image', async (event, imagePath) => {
  const result = await agent.processImage(imagePath);
  return result;
});
```

```javascript
// renderer.js
import { ipcRenderer } from 'electron';

const result = await ipcRenderer.invoke('process-image', imagePath);
```

### Tauri

Similar to Electron, use IPC for communication between Rust backend and JavaScript frontend.

## Environment Variables

Create a `.env` file or set environment variables:

```bash
GOOGLE_API_KEY=your-key-here
ANTHROPIC_API_KEY=your-key-here  # If using Claude
OPENAI_API_KEY=your-key-here      # If using OpenAI
REPLICATE_API_TOKEN=your-token    # If using Replicate
FAL_API_KEY=your-key-here         # If using FAL.ai
```

## Security Best Practices

1. **Never expose API keys in client-side code**
   - Use environment variables
   - Create a backend proxy for API calls
   - Use serverless functions as a proxy

2. **Rate Limiting**
   - Implement rate limiting on your backend
   - Use the `delayBetweenRequests` config option

3. **Error Handling**
   - Always wrap API calls in try-catch
   - Validate user input
   - Handle API errors gracefully

4. **CORS**
   - Configure CORS properly if using cross-origin requests
   - Use a proxy server if needed

## Performance Tips

1. **Batch Processing**: Use `processImages()` for multiple images
2. **Caching**: Cache extracted prompts to avoid re-processing
3. **Image Optimization**: Resize images before processing
4. **Async Operations**: Use async/await properly to avoid blocking

## Troubleshooting

### Module Not Found
- Make sure you've installed dependencies: `npm install`
- Check import paths are correct

### API Key Errors
- Verify API keys are set correctly
- Check API key permissions and quotas

### CORS Issues
- Use a backend proxy
- Configure CORS headers properly
- Consider using serverless functions

### Memory Issues
- Process images in batches
- Use streaming for large files
- Optimize image sizes before processing
