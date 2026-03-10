# Deployment Fixes Required

## 1. Fix Cloud Function Model Name

The cloud function is still using the old model name. You need to redeploy it:

```bash
cd cloud-functions/drip-ripper
npm install  # Make sure dependencies are up to date
gcloud functions deploy drip-ripper \
  --gen2 \
  --runtime nodejs20 \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point dripRipper \
  --timeout 300 \
  --memory 512MB \
  --region us-central1 \
  --set-env-vars AI_PROVIDER=gemini,GOOGLE_API_KEY=your-key-here
```

Or use the npm script:
```bash
cd cloud-functions/drip-ripper
npm run deploy
```

## 2. Merge Existing Split Batches

To merge your two existing batches into one:

1. Open Google Apps Script editor
2. Run this function in the console:

```javascript
mergeBatches([
  'batch_2026-02-03_014146',  // First batch (10 images)
  'batch_2026-02-03_013645'  // Second batch (5 images)
]);
```

Or if you have the folder IDs:

```javascript
mergeBatches([
  '1WLXUmMTsbqBeluV5xGZgGZaoj5e2hEZh',  // Batch folder ID 1
  '1qhf4AKWQ0i6vJzrzdXk3k4GGhljwvE_G'   // Batch folder ID 2
]);
```

This will:
- Create a new merged batch with all 15 images
- Renumber prompt folders sequentially (prompt_001 through prompt_015)
- Move old batches to Completed folder
- Automatically trigger processing on the merged batch

## 3. Clear Processed Files List (Optional)

If you want to reset the processed files tracking:

```javascript
PropertiesService.getScriptProperties().deleteProperty('PROCESSED_FILE_IDS');
```

This will allow the system to reprocess files if needed.

## What Was Fixed

1. **Batch Splitting Prevention**: 
   - Now tracks which files have been processed
   - Only processes files that haven't been processed yet
   - Waits 60 seconds after last file upload before processing
   - Prevents duplicate processing across multiple trigger runs

2. **Model Name Fix**:
   - Changed from `gemini-2.5-flash-preview-image` to `gemini-2.5-flash-image`
   - Fixed in both standalone agent and cloud function code
   - **Cloud function needs redeployment** to take effect

3. **Batch Merging Function**:
   - New `mergeBatches()` function to combine split batches
   - Automatically renumbers prompt folders
   - Triggers processing on merged batch
