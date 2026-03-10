# 🍌 Automated E-Book Pipeline

> **Transform fashion photos into stunning e-books automatically using AI vision, image generation, and the Gamma API.**

Built for Playbook MPR by Big Mitch | Leveraging the Nano Banana Suite

---

## 🎯 What This Does

This pipeline automates the entire e-book creation workflow:

1. **📸 Upload** - Drop fashion/outfit photos into a Google Drive folder
2. **🤖 Analyze** - AI vision extracts detailed prompts from each image
3. **🎨 Generate** - New images are created based on extracted prompts
4. **📝 Compile** - Images and prompts are assembled into a manuscript
5. **📚 Publish** - Gamma API transforms the manuscript into a professional e-book PDF
6. **💾 Deliver** - Finished e-book appears in your Google Drive

**Total time: Minutes, not hours.**

---

## 🏗️ Architecture

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Google    │───▶│     GCP     │───▶│   Banana    │───▶│   Google    │
│   Drive     │    │   Backend   │    │   Batch     │    │   Drive     │
│  (Upload)   │    │  (Vision)   │    │ (Generate)  │    │ (Process)   │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                                                                │
                         ┌──────────────────────────────────────┘
                         ▼
               ┌─────────────────┐    ┌─────────────┐
               │   Manuscript    │───▶│   Gamma     │───▶ 📕 E-Book PDF
               │   Compilation   │    │     API     │
               └─────────────────┘    └─────────────┘
```

---

## 📁 Project Structure

```
ebook-pipeline/
├── Code.gs                          # Main Google Apps Script
├── GammaAPI.gs                      # Gamma API integration module
├── cloud-functions/
│   ├── drip-ripper/                 # Vision AI prompt extraction
│   │   ├── index.js
│   │   └── package.json
│   └── batch-coordinator/           # Image generation orchestration
│       ├── index.js
│       └── package.json
├── DEPLOYMENT.md                    # Step-by-step deployment guide
└── README.md                        # This file
```

---

## ⚡ Quick Start

### Prerequisites

- Google Cloud Platform account with billing
- Google Workspace account (for Apps Script)
- Gamma Pro/Ultra subscription
- API keys for at least one AI provider:
  - 🌟 Google AI (Gemini) - *Recommended*
  - Anthropic (Claude)
  - OpenAI (GPT-4)

### 1. Clone & Configure

```bash
# Get the code
git clone https://github.com/sskmusic7/ebook-pipeline.git
cd ebook-pipeline
```

### 2. Deploy GCP Functions

```bash
# Deploy Drip Ripper
cd cloud-functions/drip-ripper
gcloud functions deploy drip-ripper \
  --gen2 --runtime=nodejs18 --region=us-central1 \
  --trigger-http --allow-unauthenticated \
  --set-env-vars="AI_PROVIDER=gemini,GOOGLE_API_KEY=YOUR_KEY"

# Deploy Batch Coordinator
cd ../batch-coordinator
gcloud functions deploy batch-coordinator \
  --gen2 --runtime=nodejs18 --region=us-central1 \
  --trigger-http --allow-unauthenticated \
  --set-env-vars="GENERATION_PROVIDER=gemini,GOOGLE_API_KEY=YOUR_KEY"
```

### 3. Set Up Google Apps Script

1. Go to [script.google.com](https://script.google.com)
2. Create new project
3. Copy `Code.gs` and `GammaAPI.gs` contents
4. Update configuration with your IDs and keys
5. Deploy as web app
6. Run `initializePipeline()`

### 4. Create Google Drive Folders

```
📁 E-Book Pipeline/
├── 📁 Uploads/
├── 📁 Processing/
│   ├── 📁 Batches/
│   └── 📁 Completed/
├── 📁 Manuscripts/
└── 📁 E-Books/
```

### 5. Test!

Upload 3-5 images to the `Uploads/` folder and watch the magic happen.

---

## 🔧 Configuration Reference

### Google Apps Script Config

```javascript
const CONFIG = {
  FOLDERS: {
    UPLOADS: 'your-uploads-folder-id',
    BATCHES: 'your-batches-folder-id',
    // ... other folder IDs
  },
  GCP: {
    DRIP_RIPPER_URL: 'https://your-function-url/drip-ripper',
    BATCH_COORDINATOR_URL: 'https://your-function-url/batch-coordinator',
    BUCKET_NAME: 'your-gcs-bucket'
  },
  GAMMA: {
    API_KEY: 'sk-gamma-xxxxxxxx'
  }
};
```

### Gamma API Settings

| Setting | Value | Description |
|---------|-------|-------------|
| `format` | `document` | E-book format (vs presentation/social) |
| `dimensions` | `16x9` | Landscape orientation |
| `textMode` | `preserve` | Keep content exactly as provided |
| `exportAs` | `pdf` | Output format |
| `imageOptions.source` | `noImages` | Use our custom images only |

---

## 🔌 Integration with Banana Suite

This pipeline builds on the [Banana Builder](https://github.com/sskmusic7/banana-builder) tools:

- **Drip Extractor** methodology → GCP Drip Ripper function
- **Batch Generator** workflow → GCP Batch Coordinator function
- **Reference image + prompt** pattern → Lookbook compilation

The GCP functions replicate the browser-based tools as serverless backend services.

---

## 📊 Monitoring

### Apps Script Logs
- View → Logs in Script Editor
- Executions panel for run history

### Cloud Function Logs
```bash
gcloud functions logs read drip-ripper --limit 50
gcloud functions logs read batch-coordinator --limit 50
```

### Tracking Sheet (Optional)
Create a Google Sheet with columns:
- Batch ID | Status | Timestamp | Details

---

## 💰 Cost Breakdown

| Service | Cost | Notes |
|---------|------|-------|
| Cloud Functions | ~$0.40/M invocations | Free tier: 2M/month |
| Cloud Storage | ~$0.026/GB/month | First 5GB free |
| Gemini API | Free tier available | Then ~$0.0005/image |
| Gamma API | Included with Pro | ~150 credits/generation |

**Estimated cost per e-book: $0.05 - $0.50** (depending on image count)

---

## 🛡️ Security Notes

- **Never commit API keys** - Use environment variables
- **Service accounts** - Use least-privilege IAM roles
- **Public URLs** - Images need public access for Gamma API
- **Rate limiting** - Built-in delays prevent API throttling

---

## 🚀 Advanced Usage

### Custom Themes

1. Create a theme in Gamma web app
2. Get theme ID via `listGammaThemes()` function
3. Pass `themeId` in options

### Alternative AI Providers

Change `AI_PROVIDER` env var:
- `gemini` (default) - Google's Gemini
- `claude` - Anthropic's Claude
- `openai` - OpenAI's GPT-4

### Alternative Image Generators

Change `GENERATION_PROVIDER` env var:
- `gemini` (default) - Gemini 2.0 Flash
- `replicate` - FLUX, SDXL via Replicate
- `fal` - FAL.ai models

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Permission denied" | Check service account roles |
| Gamma 403 error | Verify API key and subscription |
| Images not showing | Ensure GCS bucket is public |
| Timeout errors | Increase function timeout |
| Missing files | Check folder IDs in config |

---

## 📚 Resources

- [Gamma API Documentation](https://developers.gamma.app)
- [Google Cloud Functions](https://cloud.google.com/functions/docs)
- [Google Apps Script](https://developers.google.com/apps-script)
- [Banana Builder Suite](https://github.com/sskmusic7/banana-builder)

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Open Pull Request

---

## 📄 License

MIT License - See LICENSE file

---

## 👤 Author

**Big Mitch** - [@sskmusic7](https://github.com/sskmusic7)

- SSK Music
- Playbook MPR
- Rrova (CTO)

---

## 🙏 Acknowledgments

- Gamma.app team for the amazing API
- Google Cloud for serverless infrastructure
- The AI/ML community for vision and generation models

---

*"Creative solutions; because most problems can't be solved inside the box"* - Playbook MPR
