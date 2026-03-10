# Usage Examples

## Basic Usage

### Extract Prompt from Image

```javascript
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

// From URL
const prompt = await agent.extractPrompt('https://example.com/outfit.jpg');

// From File (browser)
const fileInput = document.querySelector('input[type="file"]');
const prompt = await agent.extractPrompt(fileInput.files[0]);

// From Buffer (Node.js)
const fs = require('fs');
const imageBuffer = fs.readFileSync('outfit.jpg');
const prompt = await agent.extractPrompt(imageBuffer);
```

### Generate Image from Prompt

```javascript
const agent = new FashionAIAgent({
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

const result = await agent.generateImage(
  'A stylish woman wearing a black leather jacket...'
);

// Display in browser
const img = document.createElement('img');
img.src = result.dataUrl;
document.body.appendChild(img);

// Save in Node.js
const fs = require('fs');
const base64Data = result.dataUrl.replace(/^data:image\/\w+;base64,/, '');
fs.writeFileSync('output.jpg', base64Data, 'base64');
```

### Complete Pipeline

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

// Process single image
const result = await agent.processImage('https://example.com/outfit.jpg');
console.log('Prompt:', result.extractedPrompt);
console.log('Image:', result.generatedImage);

// Process multiple images
const results = await agent.processImages([
  'https://example.com/outfit1.jpg',
  'https://example.com/outfit2.jpg'
]);

results.forEach((result, index) => {
  if (result.success) {
    console.log(`Image ${index}:`, result.generatedImage);
  }
});
```

## React Example

```jsx
import React, { useState, useRef } from 'react';
import { FashionAIAgent } from 'fashion-ai-agent';

function FashionProcessor() {
  const [agent] = useState(() => new FashionAIAgent({
    extractionProvider: 'gemini',
    generationProvider: 'gemini',
    googleApiKey: process.env.REACT_APP_GOOGLE_API_KEY
  }));
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);
  
  const handleProcess = async () => {
    const file = fileInputRef.current?.files[0];
    if (!file) return;
    
    setLoading(true);
    try {
      const processed = await agent.processImage(file);
      setResult(processed);
    } catch (error) {
      console.error('Error:', error);
      alert('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div>
      <input 
        type="file" 
        ref={fileInputRef} 
        accept="image/*" 
      />
      <button onClick={handleProcess} disabled={loading}>
        {loading ? 'Processing...' : 'Process Image'}
      </button>
      
      {result && (
        <div>
          <h3>Extracted Prompt:</h3>
          <p>{result.extractedPrompt}</p>
          <h3>Generated Image:</h3>
          <img 
            src={result.generatedImage} 
            alt="Generated" 
            style={{ maxWidth: '500px' }}
          />
        </div>
      )}
    </div>
  );
}

export default FashionProcessor;
```

## Next.js API Route

```javascript
// app/api/fashion/process/route.js (App Router)
import { NextResponse } from 'next/server';
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: process.env.GOOGLE_API_KEY
});

export async function POST(request) {
  try {
    const { imageUrl } = await request.json();
    
    if (!imageUrl) {
      return NextResponse.json(
        { error: 'imageUrl is required' },
        { status: 400 }
      );
    }
    
    const result = await agent.processImage(imageUrl);
    
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

## Express.js Server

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
    if (!req.file) {
      return res.status(400).json({ error: 'No image provided' });
    }
    
    const result = await agent.processImage(req.file.buffer);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
```

## Vue.js Example

```vue
<template>
  <div>
    <input 
      type="file" 
      @change="handleFileChange" 
      accept="image/*"
      ref="fileInput"
    />
    <button @click="processImage" :disabled="loading">
      {{ loading ? 'Processing...' : 'Process Image' }}
    </button>
    
    <div v-if="result">
      <h3>Extracted Prompt:</h3>
      <p>{{ result.extractedPrompt }}</p>
      <h3>Generated Image:</h3>
      <img :src="result.generatedImage" alt="Generated" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: import.meta.env.VITE_GOOGLE_API_KEY
});

const fileInput = ref(null);
const loading = ref(false);
const result = ref(null);
let selectedFile = null;

const handleFileChange = (e) => {
  selectedFile = e.target.files[0];
};

const processImage = async () => {
  if (!selectedFile) return;
  
  loading.value = true;
  try {
    result.value = await agent.processImage(selectedFile);
  } catch (error) {
    console.error('Error:', error);
    alert('Error: ' + error.message);
  } finally {
    loading.value = false;
  }
};
</script>
```

## Using Different Providers

### Claude for Extraction

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'claude',
  anthropicApiKey: 'your-anthropic-key',
  generationProvider: 'gemini',
  googleApiKey: 'your-google-key'
});
```

### Replicate for Generation

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  googleApiKey: 'your-google-key',
  generationProvider: 'replicate',
  replicateApiToken: 'your-replicate-token'
});
```

### FAL.ai for Generation

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  googleApiKey: 'your-google-key',
  generationProvider: 'fal',
  falApiKey: 'your-fal-key'
});
```

## Batch Processing

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key',
  delayBetweenRequests: 3000 // 3 seconds between requests
});

// Process 10 images
const imageUrls = [
  'https://example.com/outfit1.jpg',
  'https://example.com/outfit2.jpg',
  // ... 8 more
];

const results = await agent.processImages(imageUrls);

// Filter successful results
const successful = results.filter(r => r.success);
console.log(`Successfully processed ${successful.length} images`);
```

## Custom Storage Adapter

```javascript
// Custom storage adapter for AWS S3
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3Client = new S3Client({ region: 'us-east-1' });

const storageAdapter = {
  async save(imageBuffer, filename, config) {
    const command = new PutObjectCommand({
      Bucket: config.bucket || 'my-bucket',
      Key: `${config.folder || 'generated'}/${filename}`,
      Body: imageBuffer,
      ContentType: 'image/jpeg',
      ACL: 'public-read'
    });
    
    await s3Client.send(command);
    
    return `https://${config.bucket}.s3.amazonaws.com/${config.folder}/${filename}`;
  }
};

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key',
  storage: storageAdapter,
  storageConfig: {
    bucket: 'my-fashion-bucket',
    folder: 'generated'
  }
});
```

## Error Handling

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

try {
  const result = await agent.processImage('https://example.com/image.jpg');
  console.log('Success:', result);
} catch (error) {
  if (error.message.includes('API key')) {
    console.error('Invalid API key');
  } else if (error.message.includes('rate limit')) {
    console.error('Rate limit exceeded, please wait');
  } else {
    console.error('Error:', error.message);
  }
}
```

## Health Check

```javascript
const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

const health = await agent.healthCheck();

if (health.healthy) {
  console.log('Agent is ready!');
} else {
  console.error('Agent configuration issues:');
  health.errors.forEach(error => console.error(' -', error));
}
```
