# Fashion AI Agent - Package Summary

## What is This?

A standalone, drop-in AI agent that combines:
- **Drip Ripper**: Extracts fashion prompts from images using Vision AI
- **Nano Banana Image Generation**: Generates fashion images from prompts

## Package Structure

```
fashion-ai-agent/
├── src/
│   ├── DripRipper.js          # Prompt extraction from images
│   ├── ImageGenerator.js      # Image generation from prompts
│   └── FashionAIAgent.js      # Unified agent class
├── index.js                    # Main entry point (ES modules)
├── browser.js                  # Browser-compatible entry point
├── package.json                # Package configuration
├── index.d.ts                 # TypeScript definitions
├── README.md                   # Full documentation
├── QUICK_START.md             # Quick start guide
├── USAGE_EXAMPLES.md          # Usage examples
├── INTEGRATION_GUIDE.md       # Integration guide
├── example.html               # Browser demo
└── .gitignore                 # Git ignore rules
```

## Key Features

✅ **Universal Compatibility**: Works in Node.js, browsers, and any JavaScript environment  
✅ **Multiple AI Providers**: Supports Claude, Gemini, OpenAI for extraction  
✅ **Multiple Generation Providers**: Supports Gemini, Replicate, FAL.ai for generation  
✅ **Simple API**: Easy-to-use methods for common tasks  
✅ **Batch Processing**: Process multiple images at once  
✅ **TypeScript Support**: Includes type definitions  
✅ **No Dependencies on GCP**: Standalone package, no cloud function dependencies  

## Quick Usage

```javascript
import { FashionAIAgent } from 'fashion-ai-agent';

const agent = new FashionAIAgent({
  extractionProvider: 'gemini',
  generationProvider: 'gemini',
  googleApiKey: 'your-api-key'
});

// Extract prompt
const prompt = await agent.extractPrompt('image.jpg');

// Generate image
const result = await agent.generateImage(prompt);

// Or do both
const processed = await agent.processImage('image.jpg');
```

## Installation

### Option 1: Copy to Project
```bash
cp -r fashion-ai-agent /path/to/your/project/
```

### Option 2: NPM (if published)
```bash
npm install fashion-ai-agent
```

## Requirements

- Node.js 18+ (for Node.js usage)
- Modern browser with ES module support (for browser usage)
- API keys for chosen providers (Gemini, Claude, OpenAI, etc.)

## Dependencies

- `@anthropic-ai/sdk` - For Claude support
- `@google/generative-ai` - For Gemini support
- `openai` - For OpenAI support
- `@google-cloud/storage` - Optional, for GCS storage

## Browser Compatibility

Works in all modern browsers that support:
- ES Modules
- Fetch API
- FileReader API (for file uploads)

## Node.js Compatibility

- Node.js 18+ (native fetch support)
- Node.js 16-17 (requires `node-fetch` polyfill)

## Use Cases

1. **Fashion E-commerce**: Generate product images from descriptions
2. **Style Apps**: Analyze outfits and suggest variations
3. **Content Creation**: Create fashion content from reference images
4. **Social Media**: Generate fashion posts and content
5. **Design Tools**: Integrate AI fashion generation into design workflows

## API Providers Supported

### Extraction (Prompt Extraction)
- **Gemini 2.5 Flash Image** (Google)
- **Claude Sonnet 4** (Anthropic)
- **GPT-4 Vision** (OpenAI)

### Generation (Image Generation)
- **Gemini 2.5 Flash Image** (Google) - "Nano Banana"
- **Replicate** (FLUX, SDXL models)
- **FAL.ai** (FLUX Pro, SDXL Lightning)

## Next Steps

1. Read [QUICK_START.md](./QUICK_START.md) to get started
2. Check [USAGE_EXAMPLES.md](./USAGE_EXAMPLES.md) for code examples
3. See [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md) for framework-specific guides
4. Open `example.html` in a browser for a live demo

## Support

For issues or questions, refer to the documentation files or check the code comments.

## License

MIT

## Author

Big Mitch / Playbook MPR

---

Built with ❤️ using the Nano Banana Suite
