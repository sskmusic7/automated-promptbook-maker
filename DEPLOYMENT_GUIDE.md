# 🚀 Complete Deployment Guide - Automated E-Book Pipeline

## Overview

This guide will walk you through deploying the complete automated e-book pipeline from scratch. Follow each step carefully.

---

## Prerequisites

Before you begin, ensure you have:

- ✅ Google Cloud Platform account with billing enabled
- ✅ Google Workspace account (for Apps Script and Drive)
- ✅ Gamma Pro/Ultra subscription with API access
- ✅ At least one AI API key:
  - **Recommended**: Google AI Studio (Gemini) - Free tier available
  - Optional: Anthropic (Claude), OpenAI (GPT-4)
- ✅ `gcloud` CLI installed ([Install Guide](https://cloud.google.com/sdk/docs/install))
- ✅ Git installed (for cloning the repository)

---

## Phase 1: GCP Infrastructure Setup

### Step 1.1: Set Your GCP Project

```bash
# List your projects
gcloud projects list

# Set your project
gcloud config set project YOUR_PROJECT_ID
```

### Step 1.2: Run GCP Setup Script

```bash
cd deployment
chmod +x gcp-setup.sh
./gcp-setup.sh
```

This script will:
- Enable required GCP APIs
- Create Cloud Storage bucket with public access
- Configure CORS and lifecycle policies
- Create service account with proper IAM roles
- Generate service account key

**Important**: Save the output! You'll need:
- Bucket name
- Service account email
- Service account key file location

### Step 1.3: Secure Your Credentials

```bash
# Add service account key to .gitignore (already done)
# NEVER commit this file to version control
ls -la service-account-key.json
```

---

## Phase 2: Deploy Cloud Functions

### Step 2.1: Get Your API Keys

1. **Google AI (Gemini)** - Recommended for free tier:
   - Go to [https://ai.google.dev/](https://ai.google.dev/)
   - Click "Get API Key"
   - Create new API key

2. **Anthropic (Claude)** - Optional:
   - Go to [https://console.anthropic.com/](https://console.anthropic.com/)
   - Navigate to API Keys
   - Create new key

3. **OpenAI** - Optional:
   - Go to [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)
   - Create new secret key

### Step 2.2: Deploy Functions

```bash
cd deployment
chmod +x deploy-functions.sh
./deploy-functions.sh
```

The script will prompt you for:
- API keys (enter at least one)
- AI provider choice (gemini/claude/openai)
- Generation provider choice (gemini/replicate/fal)

**Save the output!** You'll need the function URLs:
- Drip Ripper URL
- Batch Coordinator URL

These are also saved to `function-urls.txt`

### Step 2.3: Test the Functions

```bash
chmod +x test-functions.sh
./test-functions.sh
```

Verify both functions return successful responses.

---

## Phase 3: Google Drive Setup

### Step 3.1: Create Folder Structure

In Google Drive, create this exact folder structure:

```
📁 E-Book Pipeline/
├── 📁 Uploads/
├── 📁 Processing/
│   ├── 📁 Batches/
│   └── 📁 Completed/
├── 📁 Manuscripts/
└── 📁 E-Books/
```

### Step 3.2: Get Folder IDs

For each folder:
1. Open the folder in Google Drive
2. Copy the ID from the URL: `https://drive.google.com/drive/folders/FOLDER_ID_HERE`
3. Record it in this format:

```
UPLOADS: [folder-id]
PROCESSING: [folder-id]
BATCHES: [folder-id]
COMPLETED: [folder-id]
MANUSCRIPTS: [folder-id]
EBOOKS: [folder-id]
```

### Step 3.3: Create Tracking Sheet (Optional)

1. Create new Google Sheet named "E-Book Pipeline Tracking"
2. Add headers in row 1:
   - Column A: Batch ID
   - Column B: Status
   - Column C: Timestamp
   - Column D: Details
3. Copy the Sheet ID from the URL

---

## Phase 4: Google Apps Script Deployment

### Step 4.1: Create Apps Script Project

1. Go to [script.google.com](https://script.google.com)
2. Click "+ New Project"
3. Name it "E-Book Pipeline"

### Step 4.2: Add Script Files

Create these files in the Apps Script editor:

1. **Code.gs**
   - Copy contents from `apps-script/Code.gs`
   - Paste into the editor

2. **Code-Part2.gs**
   - Click "+ " next to Files
   - Select "Script"
   - Name it "Code-Part2"
   - Copy contents from `apps-script/Code-Part2.gs`

3. **GammaAPI.gs**
   - Add another script file
   - Name it "GammaAPI"
   - Copy contents from `apps-script/GammaAPI.gs`

4. **appsscript.json**
   - Click the gear icon (Project Settings)
   - Check "Show 'appsscript.json' manifest file"
   - Replace contents with `apps-script/appsscript.json`

### Step 4.3: Configure the Script

In `Code.gs`, update the `CONFIG` object:

```javascript
const CONFIG = {
  FOLDERS: {
    UPLOADS: 'your-uploads-folder-id',
    PROCESSING: 'your-processing-folder-id',
    BATCHES: 'your-batches-folder-id',
    COMPLETED: 'your-completed-folder-id',
    MANUSCRIPTS: 'your-manuscripts-folder-id',
    EBOOKS: 'your-ebooks-folder-id'
  },
  
  GCP: {
    PROJECT_ID: 'your-gcp-project-id',
    REGION: 'us-central1',
    BUCKET_NAME: 'your-bucket-name',
    DRIP_RIPPER_URL: 'your-drip-ripper-url',
    BATCH_COORDINATOR_URL: 'your-batch-coordinator-url'
  },
  
  GAMMA: {
    API_KEY: 'sk-gamma-your-api-key',
    // ... rest of config
  },
  
  TRACKING_SHEET_ID: 'your-tracking-sheet-id',  // Optional
  
  SERVICE_ACCOUNT_EMAIL: 'your-service-account@your-project.iam.gserviceaccount.com',
  
  NOTIFICATION_EMAIL: 'your-email@example.com',  // Optional
  ENABLE_NOTIFICATIONS: false  // Set to true to enable
};
```

### Step 4.4: Link to GCP Project

1. Click the gear icon (Project Settings)
2. Scroll to "Google Cloud Platform (GCP) Project"
3. Click "Change project"
4. Enter your GCP project number (not ID)
   - Find it: `gcloud projects describe YOUR_PROJECT_ID --format="value(projectNumber)"`
5. Click "Set project"

### Step 4.5: Deploy as Web App

1. Click "Deploy" → "New deployment"
2. Click the gear icon → Select "Web app"
3. Fill in:
   - Description: "E-Book Pipeline v1.0"
   - Execute as: "Me"
   - Who has access: "Anyone" (needed for GCP callbacks)
4. Click "Deploy"
5. Authorize the app (review permissions carefully)
6. **Save the Web App URL!**

### Step 4.6: Initialize the Pipeline

1. In the Apps Script editor, select `initializePipeline` from the function dropdown
2. Click "Run"
3. Review logs (View → Logs)
4. Verify triggers were created (Triggers panel on left)

---

## Phase 5: Integration Testing

### Step 5.1: Prepare Test Images

1. Find 3-5 fashion/outfit photos
2. Ensure they're in JPEG, PNG, or WebP format
3. Keep file sizes reasonable (< 10MB each)

### Step 5.2: Run End-to-End Test

1. Upload test images to the `Uploads/` folder in Google Drive
2. Wait 5 minutes (or manually run `checkForNewUploads`)
3. Monitor progress:
   - Check Apps Script logs (View → Executions)
   - Check tracking sheet (if configured)
   - Watch for batch folder creation in `Processing/Batches/`

### Step 5.3: Verify Each Phase

**Phase 1: Upload Detection**
- ✅ Images moved to batch folder
- ✅ Prompt folders created (prompt_001, prompt_002, etc.)

**Phase 2: Vision AI Extraction**
- ✅ `prompt.txt` files created in each prompt folder
- ✅ Prompts contain detailed fashion descriptions

**Phase 3: Image Generation**
- ✅ `generated.jpg` files appear in prompt folders
- ✅ Generated images match the prompts

**Phase 4: Manuscript Compilation**
- ✅ Manuscript file created in `Manuscripts/` folder
- ✅ Contains all images and prompts

**Phase 5: Gamma E-Book**
- ✅ PDF appears in `E-Books/` folder
- ✅ PDF contains all generated images
- ✅ Layout is professional and polished

**Phase 6: Cleanup**
- ✅ Batch folder moved to `Completed/`

### Step 5.4: Troubleshooting

If something fails:

1. **Check Apps Script Logs**:
   - View → Executions
   - Look for error messages

2. **Check Cloud Function Logs**:
   ```bash
   gcloud functions logs read drip-ripper --limit 50
   gcloud functions logs read batch-coordinator --limit 50
   ```

3. **Check Tracking Sheet**:
   - Look for ERROR status
   - Review details column

4. **Common Issues**:
   - **"Permission denied"**: Check service account IAM roles
   - **"Gamma 403"**: Verify API key and subscription
   - **"Images not showing"**: Ensure GCS bucket is public
   - **"Timeout"**: Increase Cloud Function timeout

---

## Phase 6: Production Readiness

### Step 6.1: Enable Email Notifications

In `Code.gs`:
```javascript
NOTIFICATION_EMAIL: 'your-email@example.com',
ENABLE_NOTIFICATIONS: true
```

### Step 6.2: Set Up Monitoring

Create a Cloud Monitoring dashboard:
```bash
# View function metrics
gcloud functions describe drip-ripper --region=us-central1 --gen2
gcloud functions describe batch-coordinator --region=us-central1 --gen2
```

### Step 6.3: Configure Budget Alerts

1. Go to [GCP Billing](https://console.cloud.google.com/billing)
2. Select your billing account
3. Click "Budgets & alerts"
4. Create budget (e.g., $50/month)
5. Set alert thresholds (50%, 90%, 100%)

### Step 6.4: Document Your Configuration

Save all your configuration values:
- Folder IDs
- Function URLs
- API keys (securely!)
- Service account email
- GCP project details

---

## Success Criteria

Your deployment is successful when:

- ✅ You can upload images to `Uploads/` folder
- ✅ Images are automatically processed within 10 minutes
- ✅ Generated images appear in batch folders
- ✅ Professional PDF e-book is created
- ✅ No manual intervention required
- ✅ All phases complete without errors

---

## Next Steps

Now that core deployment is complete, you can:

1. **Add Custom Themes** - See `enhancements/ThemeManager.gs`
2. **Build Web Dashboard** - See `webapp/` directory
3. **Enable Advanced AI** - See `enhancements/AdvancedAI.gs`
4. **Add REST API** - See `enhancements/API.gs`
5. **Optimize Costs** - See `optimization/` directory

---

## Support

For issues:
- Check logs first (Apps Script + Cloud Functions)
- Review troubleshooting section
- Check tracking sheet for error details
- Consult API documentation:
  - [Gamma API Docs](https://developers.gamma.app)
  - [GCP Cloud Functions](https://cloud.google.com/functions/docs)
  - [Google Apps Script](https://developers.google.com/apps-script)

---

## Cost Monitoring

Expected costs for moderate use (10 e-books/month):
- Cloud Functions: ~$0.50/month (within free tier)
- Cloud Storage: ~$0.10/month
- Gemini API: Free tier sufficient
- Gamma API: Included with Pro subscription

**Total: ~$0.60/month + Gamma subscription**

---

*Deployment guide complete! Your automated e-book pipeline is ready to use.* 🎉
