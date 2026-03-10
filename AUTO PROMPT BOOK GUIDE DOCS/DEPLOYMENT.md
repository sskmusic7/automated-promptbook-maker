# 🍌 E-Book Pipeline - Deployment Guide

## Prerequisites

1. **Google Cloud Platform Account** with billing enabled
2. **Google Apps Script** (via Google Drive)
3. **Gamma Pro/Ultra Account** for API access
4. **API Keys** for AI providers (at least one):
   - Google AI Studio (Gemini) - recommended
   - Anthropic (Claude)
   - OpenAI (GPT-4)

---

## Step 1: GCP Project Setup

### 1.1 Create/Select Project
```bash
# Set your project
gcloud config set project YOUR_PROJECT_ID

# Enable required APIs
gcloud services enable \
  cloudfunctions.googleapis.com \
  storage.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com
```

### 1.2 Create Cloud Storage Bucket
```bash
# Create bucket (choose a unique name)
gsutil mb -l us-central1 gs://your-ebook-pipeline-bucket

# Set CORS for public access
cat > cors.json << EOF
[
  {
    "origin": ["*"],
    "method": ["GET", "HEAD"],
    "responseHeader": ["Content-Type"],
    "maxAgeSeconds": 3600
  }
]
EOF

gsutil cors set cors.json gs://your-ebook-pipeline-bucket

# Make bucket publicly readable (for Gamma API to access images)
gsutil iam ch allUsers:objectViewer gs://your-ebook-pipeline-bucket
```

### 1.3 Set Up Service Account
```bash
# Create service account
gcloud iam service-accounts create ebook-pipeline-sa \
  --display-name="E-Book Pipeline Service Account"

# Grant permissions
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:ebook-pipeline-sa@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/storage.admin"

# Create key for Apps Script
gcloud iam service-accounts keys create ~/service-account-key.json \
  --iam-account=ebook-pipeline-sa@YOUR_PROJECT_ID.iam.gserviceaccount.com
```

---

## Step 2: Deploy Cloud Functions

### 2.1 Deploy Drip Ripper
```bash
cd cloud-functions/drip-ripper

# Set environment variables
gcloud functions deploy drip-ripper \
  --gen2 \
  --runtime=nodejs18 \
  --region=us-central1 \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point=dripRipper \
  --timeout=300 \
  --memory=512MB \
  --set-env-vars="AI_PROVIDER=gemini,GOOGLE_API_KEY=YOUR_GOOGLE_API_KEY,BUCKET_NAME=your-ebook-pipeline-bucket"
```

### 2.2 Deploy Batch Coordinator
```bash
cd cloud-functions/batch-coordinator

gcloud functions deploy batch-coordinator \
  --gen2 \
  --runtime=nodejs18 \
  --region=us-central1 \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point=batchCoordinator \
  --timeout=540 \
  --memory=1GB \
  --set-env-vars="GENERATION_PROVIDER=gemini,GOOGLE_API_KEY=YOUR_GOOGLE_API_KEY,BUCKET_NAME=your-ebook-pipeline-bucket"
```

### 2.3 Note Your Function URLs
After deployment, note the URLs (they'll look like):
- `https://us-central1-YOUR_PROJECT.cloudfunctions.net/drip-ripper`
- `https://us-central1-YOUR_PROJECT.cloudfunctions.net/batch-coordinator`

---

## Step 3: Google Drive Setup

### 3.1 Create Folder Structure
In Google Drive, create:
```
📁 E-Book Pipeline/
├── 📁 Uploads/          # Where you upload raw images
├── 📁 Processing/
│   ├── 📁 Batches/      # Active batches
│   └── 📁 Completed/    # Finished batches
├── 📁 Manuscripts/      # Compiled manuscripts
└── 📁 E-Books/          # Final PDFs
```

### 3.2 Get Folder IDs
1. Open each folder in Google Drive
2. Copy the ID from the URL: `https://drive.google.com/drive/folders/FOLDER_ID_HERE`

---

## Step 4: Google Apps Script Setup

### 4.1 Create New Apps Script Project
1. Go to [script.google.com](https://script.google.com)
2. Click "New Project"
3. Name it "E-Book Pipeline"

### 4.2 Add the Code
1. Replace `Code.gs` content with the provided `Code.gs`
2. Update `CONFIG` section with:
   - Your folder IDs
   - GCP project details
   - Cloud Function URLs
   - Gamma API key

### 4.3 Link to GCP Project
1. Click ⚙️ Settings
2. Enable "Show 'appsscript.json' manifest file"
3. In `appsscript.json`, add:
```json
{
  "timeZone": "America/New_York",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/cloud-platform"
  ]
}
```

### 4.4 Deploy as Web App
1. Click "Deploy" → "New deployment"
2. Type: "Web app"
3. Execute as: "Me"
4. Who has access: "Anyone" (for GCP callbacks)
5. Click "Deploy"
6. Note the Web App URL

### 4.5 Set Up Triggers
1. Run `initializePipeline()` function once
2. Or manually create triggers:
   - `checkForNewUploads` - every 5 minutes
   - `checkBatchCompletion` - every 2 minutes

---

## Step 5: Gamma API Setup

### 5.1 Get API Key
1. Go to [gamma.app](https://gamma.app)
2. Navigate to Settings → API
3. Create new API key
4. Copy key (format: `sk-gamma-xxxxxxxx`)

### 5.2 Test API Access
```bash
curl -X POST https://public-api.gamma.app/v1.0/generations \
  -H "Content-Type: application/json" \
  -H "X-API-KEY: sk-gamma-your-api-key" \
  -d '{
    "inputText": "Test e-book content",
    "format": "document",
    "exportAs": "pdf"
  }'
```

---

## Step 6: Optional - Create Tracking Sheet

### 6.1 Create Google Sheet
1. Create new Google Sheet named "E-Book Pipeline Tracking"
2. Add headers: `Batch ID | Status | Timestamp | Details`
3. Copy the Sheet ID from URL

### 6.2 Update Config
Add the Sheet ID to `CONFIG.TRACKING_SHEET_ID` in Apps Script

---

## Step 7: Testing

### 7.1 End-to-End Test
1. Upload 3-5 images to `Uploads/` folder
2. Wait for processing (check logs in Apps Script)
3. Monitor `Processing/Batches/` for new batch folder
4. Check tracking sheet for status updates
5. Find completed e-book in `E-Books/` folder

### 7.2 Test Individual Components

**Test Drip Ripper:**
```bash
curl -X POST https://us-central1-YOUR_PROJECT.cloudfunctions.net/drip-ripper \
  -H "Content-Type: application/json" \
  -d '{
    "batchId": "test_batch",
    "images": [{
      "promptFolderId": "test",
      "promptFolderName": "prompt_001",
      "references": [{
        "fileName": "test.jpg",
        "gcsUrl": "https://storage.googleapis.com/your-bucket/test.jpg"
      }]
    }]
  }'
```

**Test Gamma Generation (from Apps Script):**
Run `testGammaGeneration()` function

---

## Troubleshooting

### Common Issues

**1. "Permission denied" errors**
- Ensure service account has `Storage Admin` role
- Check Apps Script OAuth scopes include `cloud-platform`

**2. Gamma API 403 Forbidden**
- Check API key is correct
- Verify Pro/Ultra subscription is active
- Enable auto-recharge for credits

**3. Cloud Function timeout**
- Increase timeout in deployment command
- For large batches, implement chunking

**4. Images not appearing in Gamma**
- Ensure GCS bucket is publicly readable
- Verify image URLs are accessible (test in browser)

### Logs

**Apps Script Logs:**
- View → Logs (Ctrl+Enter)
- Or Executions panel

**Cloud Function Logs:**
```bash
gcloud functions logs read drip-ripper --limit 50
gcloud functions logs read batch-coordinator --limit 50
```

---

## Cost Estimation

### GCP Costs (approximate)
- **Cloud Functions**: ~$0.40 per million invocations
- **Cloud Storage**: ~$0.026/GB/month
- **Egress**: ~$0.12/GB (for image downloads)

### Gamma API Costs
- Included with Pro/Ultra subscription
- ~150 credits per generation

### AI API Costs (per image analyzed)
- **Gemini**: Free tier available, then ~$0.0005/image
- **Claude**: ~$0.003/image (Sonnet)
- **OpenAI**: ~$0.005/image (GPT-4o)

---

## Scaling Considerations

For high-volume processing:

1. **Use Cloud Run instead of Cloud Functions** for longer timeouts
2. **Implement queue-based processing** with Cloud Tasks
3. **Use Firestore** for state management instead of Google Sheets
4. **Set up monitoring** with Cloud Monitoring alerts
5. **Implement retry logic** for transient failures

---

## Security Best Practices

1. **Never commit API keys** - use environment variables
2. **Use IAM conditions** to restrict service account access
3. **Enable VPC connector** for private networking
4. **Implement rate limiting** on web endpoints
5. **Regular key rotation** for all API keys

---

## Support

For issues specific to:
- **Gamma API**: community.gamma.app
- **GCP**: cloud.google.com/support
- **Apps Script**: developers.google.com/apps-script/support

For this implementation:
- Open an issue in the GitHub repository
- Or contact Playbook MPR
