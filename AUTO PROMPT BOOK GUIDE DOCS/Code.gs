/**
 * =============================================================================
 * 🍌 AUTOMATED E-BOOK PIPELINE - Main Google Apps Script
 * =============================================================================
 * 
 * This script orchestrates the entire e-book creation pipeline:
 * 1. Monitors uploads to Google Drive
 * 2. Sorts images into batch folders
 * 3. Triggers GCP backend processing
 * 4. Compiles manuscripts from generated content
 * 5. Creates e-books via Gamma API
 * 6. Manages the complete workflow
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

const CONFIG = {
  // Google Drive Folder IDs (replace with your actual folder IDs)
  FOLDERS: {
    UPLOADS: 'YOUR_UPLOADS_FOLDER_ID',
    PROCESSING: 'YOUR_PROCESSING_FOLDER_ID',
    BATCHES: 'YOUR_BATCHES_FOLDER_ID',
    COMPLETED: 'YOUR_COMPLETED_FOLDER_ID',
    MANUSCRIPTS: 'YOUR_MANUSCRIPTS_FOLDER_ID',
    EBOOKS: 'YOUR_EBOOKS_FOLDER_ID'
  },
  
  // GCP Configuration
  GCP: {
    PROJECT_ID: 'your-gcp-project-id',
    REGION: 'us-central1',
    BUCKET_NAME: 'your-ebook-pipeline-bucket',
    DRIP_RIPPER_URL: 'https://us-central1-YOUR_PROJECT.cloudfunctions.net/drip-ripper',
    BATCH_COORDINATOR_URL: 'https://us-central1-YOUR_PROJECT.cloudfunctions.net/batch-coordinator'
  },
  
  // Gamma API Configuration
  GAMMA: {
    API_KEY: 'sk-gamma-YOUR_API_KEY_HERE',
    BASE_URL: 'https://public-api.gamma.app/v1.0',
    THEME_ID: null,  // Optional: Set your preferred theme ID
    POLL_INTERVAL_MS: 5000,
    MAX_POLL_ATTEMPTS: 60
  },
  
  // Tracking Sheet (optional - for monitoring)
  TRACKING_SHEET_ID: 'YOUR_TRACKING_SHEET_ID',
  
  // Processing Settings
  BATCH_SIZE: 10,  // Max images per batch
  IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  
  // Service Account Email (for signed URLs)
  SERVICE_ACCOUNT_EMAIL: 'your-service-account@your-project.iam.gserviceaccount.com'
};

// =============================================================================
// TRIGGER SETUP
// =============================================================================

/**
 * Sets up all required triggers for the pipeline
 * Run this once manually to initialize
 */
function setupTriggers() {
  // Remove existing triggers
  ScriptApp.getProjectTriggers().forEach(trigger => {
    ScriptApp.deleteTrigger(trigger);
  });
  
  // Time-based trigger to check for new uploads every 5 minutes
  ScriptApp.newTrigger('checkForNewUploads')
    .timeBased()
    .everyMinutes(5)
    .create();
    
  // Time-based trigger to check batch completion every 2 minutes
  ScriptApp.newTrigger('checkBatchCompletion')
    .timeBased()
    .everyMinutes(2)
    .create();
    
  Logger.log('Triggers set up successfully');
}

// =============================================================================
// PHASE 1: UPLOAD DETECTION & SORTING
// =============================================================================

/**
 * Checks for new uploads and organizes them into batches
 */
function checkForNewUploads() {
  const uploadsFolder = DriveApp.getFolderById(CONFIG.FOLDERS.UPLOADS);
  const files = uploadsFolder.getFiles();
  
  const newImages = [];
  
  while (files.hasNext()) {
    const file = files.next();
    const mimeType = file.getMimeType();
    
    if (CONFIG.IMAGE_TYPES.includes(mimeType)) {
      newImages.push(file);
    }
  }
  
  if (newImages.length === 0) {
    Logger.log('No new images found');
    return;
  }
  
  Logger.log(`Found ${newImages.length} new images`);
  
  // Create batch folder with timestamp
  const timestamp = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd_HHmmss');
  const batchName = `batch_${timestamp}`;
  const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
  const batchFolder = batchesFolder.createFolder(batchName);
  
  // Process images in batches
  const batches = chunkArray(newImages, CONFIG.BATCH_SIZE);
  
  batches.forEach((batch, batchIndex) => {
    batch.forEach((file, fileIndex) => {
      // Create prompt folder
      const promptIndex = (batchIndex * CONFIG.BATCH_SIZE) + fileIndex + 1;
      const promptFolderName = `prompt_${String(promptIndex).padStart(3, '0')}`;
      const promptFolder = batchFolder.createFolder(promptFolderName);
      
      // Move file to prompt folder as reference image
      const movedFile = file.moveTo(promptFolder);
      movedFile.setName(`reference_${fileIndex + 1}${getFileExtension(file.getName())}`);
    });
  });
  
  // Log to tracking sheet
  logToTrackingSheet({
    batchId: batchName,
    status: 'SORTING_COMPLETE',
    imageCount: newImages.length,
    timestamp: new Date()
  });
  
  // Trigger backend processing
  triggerBackendProcessing(batchFolder.getId(), batchName);
}

/**
 * Triggers the GCP backend processing
 */
function triggerBackendProcessing(batchFolderId, batchName) {
  const batchFolder = DriveApp.getFolderById(batchFolderId);
  const promptFolders = batchFolder.getFolders();
  
  const imageData = [];
  
  while (promptFolders.hasNext()) {
    const promptFolder = promptFolders.next();
    const files = promptFolder.getFiles();
    
    const references = [];
    while (files.hasNext()) {
      const file = files.next();
      if (file.getName().startsWith('reference_')) {
        // Upload to GCP Storage and get URL
        const gcsUrl = uploadToGCS(file, batchName, promptFolder.getName());
        references.push({
          fileName: file.getName(),
          driveId: file.getId(),
          gcsUrl: gcsUrl
        });
      }
    }
    
    imageData.push({
      promptFolderId: promptFolder.getId(),
      promptFolderName: promptFolder.getName(),
      references: references
    });
  }
  
  // Call Drip Ripper Cloud Function
  const payload = {
    batchId: batchName,
    batchFolderId: batchFolderId,
    images: imageData,
    callbackUrl: ScriptApp.getService().getUrl() + '?action=dripRipperComplete'
  };
  
  const options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    headers: {
      'Authorization': 'Bearer ' + ScriptApp.getOAuthToken()
    },
    muteHttpExceptions: true
  };
  
  try {
    const response = UrlFetchApp.fetch(CONFIG.GCP.DRIP_RIPPER_URL, options);
    Logger.log('Drip Ripper triggered: ' + response.getContentText());
    
    logToTrackingSheet({
      batchId: batchName,
      status: 'PROCESSING_STARTED',
      timestamp: new Date()
    });
  } catch (error) {
    Logger.log('Error triggering Drip Ripper: ' + error);
    logToTrackingSheet({
      batchId: batchName,
      status: 'ERROR',
      error: error.toString(),
      timestamp: new Date()
    });
  }
}

/**
 * Uploads a file to Google Cloud Storage
 */
function uploadToGCS(file, batchName, promptFolderName) {
  const bucket = CONFIG.GCP.BUCKET_NAME;
  const objectName = `${batchName}/${promptFolderName}/${file.getName()}`;
  
  const bytes = file.getBlob().getBytes();
  const boundary = 'multipartformboundary' + Utilities.getUuid();
  
  const url = `https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=multipart&name=${encodeURIComponent(objectName)}`;
  
  const metadata = {
    name: objectName,
    contentType: file.getMimeType()
  };
  
  // Build multipart request
  let requestBody = Utilities.newBlob(
    '--' + boundary + '\r\n' +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) + '\r\n' +
    '--' + boundary + '\r\n' +
    'Content-Type: ' + file.getMimeType() + '\r\n\r\n'
  ).getBytes();
  
  requestBody = requestBody.concat(bytes);
  requestBody = requestBody.concat(Utilities.newBlob('\r\n--' + boundary + '--').getBytes());
  
  const options = {
    method: 'POST',
    contentType: 'multipart/related; boundary=' + boundary,
    payload: requestBody,
    headers: {
      'Authorization': 'Bearer ' + ScriptApp.getOAuthToken()
    },
    muteHttpExceptions: true
  };
  
  const response = UrlFetchApp.fetch(url, options);
  const result = JSON.parse(response.getContentText());
  
  // Return the public URL (assuming bucket is configured for public access or using signed URLs)
  return `https://storage.googleapis.com/${bucket}/${objectName}`;
}

// =============================================================================
// PHASE 2 & 3: BACKEND PROCESSING (Handled by GCP Cloud Functions)
// =============================================================================

/**
 * Web app entry point for callbacks from GCP
 */
function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  
  switch (data.action) {
    case 'dripRipperComplete':
      handleDripRipperComplete(data);
      break;
    case 'batchGenerationComplete':
      handleBatchGenerationComplete(data);
      break;
    default:
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        message: 'Unknown action'
      })).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput(JSON.stringify({
    status: 'success'
  })).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const action = e.parameter.action;
  
  if (action === 'status') {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'running',
      version: '1.0.0'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput('E-Book Pipeline Service Running');
}

/**
 * Handles completion of Drip Ripper processing
 */
function handleDripRipperComplete(data) {
  const { batchId, prompts, batchFolderId } = data;
  
  Logger.log(`Drip Ripper complete for batch: ${batchId}`);
  
  // Save prompts to Drive
  const batchFolder = DriveApp.getFolderById(batchFolderId);
  
  prompts.forEach(prompt => {
    const promptFolder = DriveApp.getFolderById(prompt.promptFolderId);
    
    // Create prompt.txt file
    promptFolder.createFile('prompt.txt', prompt.extractedPrompt);
  });
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'PROMPTS_EXTRACTED',
    promptCount: prompts.length,
    timestamp: new Date()
  });
  
  // Trigger batch generation
  triggerBatchGeneration(batchId, batchFolderId, prompts);
}

/**
 * Triggers the Banana Batch Generator
 */
function triggerBatchGeneration(batchId, batchFolderId, prompts) {
  const payload = {
    batchId: batchId,
    batchFolderId: batchFolderId,
    prompts: prompts,
    callbackUrl: ScriptApp.getService().getUrl() + '?action=batchGenerationComplete'
  };
  
  const options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    headers: {
      'Authorization': 'Bearer ' + ScriptApp.getOAuthToken()
    },
    muteHttpExceptions: true
  };
  
  try {
    const response = UrlFetchApp.fetch(CONFIG.GCP.BATCH_COORDINATOR_URL, options);
    Logger.log('Batch Generator triggered: ' + response.getContentText());
    
    logToTrackingSheet({
      batchId: batchId,
      status: 'GENERATION_STARTED',
      timestamp: new Date()
    });
  } catch (error) {
    Logger.log('Error triggering Batch Generator: ' + error);
  }
}

/**
 * Handles completion of batch generation
 */
function handleBatchGenerationComplete(data) {
  const { batchId, batchFolderId, results } = data;
  
  Logger.log(`Batch generation complete for: ${batchId}`);
  
  // Save generated images to Drive
  results.forEach(result => {
    if (result.success && result.generatedImageUrl) {
      const promptFolder = DriveApp.getFolderById(result.promptFolderId);
      
      // Download and save generated image
      const imageBlob = UrlFetchApp.fetch(result.generatedImageUrl).getBlob();
      promptFolder.createFile(imageBlob).setName('generated.jpg');
    }
  });
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'GENERATION_COMPLETE',
    successCount: results.filter(r => r.success).length,
    timestamp: new Date()
  });
  
  // Compile manuscript
  compileManuscript(batchId, batchFolderId);
}

// =============================================================================
// PHASE 4: MANUSCRIPT COMPILATION
// =============================================================================

/**
 * Compiles all successful generations into a manuscript
 */
function compileManuscript(batchId, batchFolderId) {
  const batchFolder = DriveApp.getFolderById(batchFolderId);
  const promptFolders = batchFolder.getFolders();
  
  let manuscriptContent = `# ${batchId} - Generated E-Book\n\n`;
  manuscriptContent += `*Created on ${Utilities.formatDate(new Date(), 'GMT', 'MMMM dd, yyyy')}*\n\n`;
  manuscriptContent += `---\n\n`;
  
  const entries = [];
  
  while (promptFolders.hasNext()) {
    const promptFolder = promptFolders.next();
    const files = promptFolder.getFiles();
    
    let promptText = '';
    let generatedImageId = null;
    
    while (files.hasNext()) {
      const file = files.next();
      
      if (file.getName() === 'prompt.txt') {
        promptText = file.getBlob().getDataAsString();
      } else if (file.getName() === 'generated.jpg') {
        generatedImageId = file.getId();
      }
    }
    
    if (promptText && generatedImageId) {
      entries.push({
        folderName: promptFolder.getName(),
        prompt: promptText,
        imageId: generatedImageId
      });
    }
  }
  
  // Sort by folder name
  entries.sort((a, b) => a.folderName.localeCompare(b.folderName));
  
  // Build manuscript content with Gamma-compatible markdown
  entries.forEach((entry, index) => {
    // Get public URL for image (needed for Gamma API)
    const imageUrl = getPublicImageUrl(entry.imageId);
    
    manuscriptContent += `## Look ${index + 1}\n\n`;
    manuscriptContent += `![Look ${index + 1}](${imageUrl})\n\n`;
    manuscriptContent += `**Prompt:**\n${entry.prompt}\n\n`;
    manuscriptContent += `\\n---\\n\n`;  // Page break for Gamma
  });
  
  // Remove last page break
  manuscriptContent = manuscriptContent.slice(0, -10);
  
  // Save manuscript to Drive
  const manuscriptsFolder = DriveApp.getFolderById(CONFIG.FOLDERS.MANUSCRIPTS);
  const manuscriptFile = manuscriptsFolder.createFile(
    `manuscript_${batchId}.md`,
    manuscriptContent,
    'text/markdown'
  );
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'MANUSCRIPT_COMPILED',
    entryCount: entries.length,
    manuscriptId: manuscriptFile.getId(),
    timestamp: new Date()
  });
  
  // Generate e-book via Gamma
  generateEbook(batchId, manuscriptContent, manuscriptFile.getId());
}

/**
 * Gets a public URL for a Drive file (for Gamma API)
 */
function getPublicImageUrl(fileId) {
  const file = DriveApp.getFileById(fileId);
  
  // Make file publicly accessible
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  // Return direct download URL
  return `https://drive.google.com/uc?export=view&id=${fileId}`;
}

// =============================================================================
// PHASE 5: GAMMA E-BOOK GENERATION
// =============================================================================

/**
 * Generates an e-book using the Gamma API
 */
function generateEbook(batchId, manuscriptContent, manuscriptFileId) {
  Logger.log(`Generating e-book for batch: ${batchId}`);
  
  // Prepare Gamma API request
  const gammaPayload = {
    inputText: manuscriptContent,
    textMode: 'preserve',
    format: 'document',
    numCards: Math.min(60, Math.ceil(manuscriptContent.split('\\n---\\n').length)),
    cardSplit: 'inputTextBreaks',
    additionalInstructions: 'Create a visually stunning fashion lookbook e-book. Use the provided images prominently. Maintain elegant, minimal typography.',
    exportAs: 'pdf',
    textOptions: {
      amount: 'detailed',
      tone: 'professional, editorial',
      language: 'en'
    },
    imageOptions: {
      source: 'noImages'  // We're providing our own images
    },
    cardOptions: {
      dimensions: '16x9'  // Landscape format
    }
  };
  
  // Add theme if configured
  if (CONFIG.GAMMA.THEME_ID) {
    gammaPayload.themeId = CONFIG.GAMMA.THEME_ID;
  }
  
  const options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(gammaPayload),
    headers: {
      'X-API-KEY': CONFIG.GAMMA.API_KEY
    },
    muteHttpExceptions: true
  };
  
  try {
    // Start generation
    const response = UrlFetchApp.fetch(
      `${CONFIG.GAMMA.BASE_URL}/generations`,
      options
    );
    
    const result = JSON.parse(response.getContentText());
    
    if (result.generationId) {
      Logger.log(`Gamma generation started: ${result.generationId}`);
      
      logToTrackingSheet({
        batchId: batchId,
        status: 'GAMMA_GENERATION_STARTED',
        gammaGenerationId: result.generationId,
        timestamp: new Date()
      });
      
      // Poll for completion
      pollGammaGeneration(batchId, result.generationId);
    } else {
      Logger.log('Gamma API error: ' + JSON.stringify(result));
      logToTrackingSheet({
        batchId: batchId,
        status: 'GAMMA_ERROR',
        error: JSON.stringify(result),
        timestamp: new Date()
      });
    }
  } catch (error) {
    Logger.log('Error calling Gamma API: ' + error);
    logToTrackingSheet({
      batchId: batchId,
      status: 'GAMMA_ERROR',
      error: error.toString(),
      timestamp: new Date()
    });
  }
}

/**
 * Polls Gamma API for generation completion
 */
function pollGammaGeneration(batchId, generationId) {
  let attempts = 0;
  
  while (attempts < CONFIG.GAMMA.MAX_POLL_ATTEMPTS) {
    Utilities.sleep(CONFIG.GAMMA.POLL_INTERVAL_MS);
    
    const options = {
      method: 'GET',
      headers: {
        'X-API-KEY': CONFIG.GAMMA.API_KEY
      },
      muteHttpExceptions: true
    };
    
    try {
      const response = UrlFetchApp.fetch(
        `${CONFIG.GAMMA.BASE_URL}/generations/${generationId}`,
        options
      );
      
      const result = JSON.parse(response.getContentText());
      
      if (result.status === 'completed') {
        Logger.log(`Gamma generation completed: ${result.gammaUrl}`);
        
        // Download PDF if exportUrl is available
        if (result.exportUrl) {
          downloadAndSaveEbook(batchId, result.exportUrl, result.gammaUrl);
        } else {
          // Fallback: save just the Gamma URL
          saveGammaUrl(batchId, result.gammaUrl);
        }
        
        return;
      } else if (result.status === 'failed') {
        Logger.log('Gamma generation failed: ' + JSON.stringify(result));
        logToTrackingSheet({
          batchId: batchId,
          status: 'GAMMA_FAILED',
          error: JSON.stringify(result),
          timestamp: new Date()
        });
        return;
      }
      
      Logger.log(`Gamma status: ${result.status} (attempt ${attempts + 1})`);
      
    } catch (error) {
      Logger.log('Error polling Gamma: ' + error);
    }
    
    attempts++;
  }
  
  Logger.log('Gamma polling timeout');
  logToTrackingSheet({
    batchId: batchId,
    status: 'GAMMA_TIMEOUT',
    timestamp: new Date()
  });
}

/**
 * Downloads the e-book PDF and saves to Drive
 */
function downloadAndSaveEbook(batchId, exportUrl, gammaUrl) {
  try {
    const response = UrlFetchApp.fetch(exportUrl);
    const pdfBlob = response.getBlob().setName(`ebook_${batchId}.pdf`);
    
    const ebooksFolder = DriveApp.getFolderById(CONFIG.FOLDERS.EBOOKS);
    const savedFile = ebooksFolder.createFile(pdfBlob);
    
    Logger.log(`E-book saved: ${savedFile.getUrl()}`);
    
    logToTrackingSheet({
      batchId: batchId,
      status: 'COMPLETE',
      ebookId: savedFile.getId(),
      ebookUrl: savedFile.getUrl(),
      gammaUrl: gammaUrl,
      timestamp: new Date()
    });
    
    // Move batch folder to completed
    moveBatchToCompleted(batchId);
    
  } catch (error) {
    Logger.log('Error downloading e-book: ' + error);
    // Fallback: save Gamma URL
    saveGammaUrl(batchId, gammaUrl);
  }
}

/**
 * Saves the Gamma URL when PDF download fails
 */
function saveGammaUrl(batchId, gammaUrl) {
  const ebooksFolder = DriveApp.getFolderById(CONFIG.FOLDERS.EBOOKS);
  ebooksFolder.createFile(
    `ebook_${batchId}_link.txt`,
    `E-Book URL: ${gammaUrl}\n\nGenerated on: ${new Date().toISOString()}`
  );
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'COMPLETE_URL_ONLY',
    gammaUrl: gammaUrl,
    timestamp: new Date()
  });
  
  moveBatchToCompleted(batchId);
}

// =============================================================================
// PHASE 6: COMPLETION & CLEANUP
// =============================================================================

/**
 * Moves completed batch to the Completed folder
 */
function moveBatchToCompleted(batchId) {
  try {
    const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
    const completedFolder = DriveApp.getFolderById(CONFIG.FOLDERS.COMPLETED);
    
    const folders = batchesFolder.getFoldersByName(batchId);
    if (folders.hasNext()) {
      const batchFolder = folders.next();
      batchFolder.moveTo(completedFolder);
      Logger.log(`Batch moved to completed: ${batchId}`);
    }
  } catch (error) {
    Logger.log('Error moving batch to completed: ' + error);
  }
}

/**
 * Checks for batches that need completion follow-up
 */
function checkBatchCompletion() {
  // This runs periodically to handle any stalled batches
  // Implementation depends on your specific needs
  Logger.log('Checking batch completion status...');
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Logs data to the tracking spreadsheet
 */
function logToTrackingSheet(data) {
  if (!CONFIG.TRACKING_SHEET_ID) return;
  
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.TRACKING_SHEET_ID).getActiveSheet();
    
    sheet.appendRow([
      data.batchId,
      data.status,
      data.timestamp,
      JSON.stringify(data)
    ]);
  } catch (error) {
    Logger.log('Error logging to tracking sheet: ' + error);
  }
}

/**
 * Splits an array into chunks
 */
function chunkArray(array, chunkSize) {
  const chunks = [];
  for (let i = 0; i < array.length; i += chunkSize) {
    chunks.push(array.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Gets file extension from filename
 */
function getFileExtension(filename) {
  const parts = filename.split('.');
  if (parts.length > 1) {
    return '.' + parts.pop().toLowerCase();
  }
  return '';
}

// =============================================================================
// MANUAL TESTING FUNCTIONS
// =============================================================================

/**
 * Manual test: Process a single batch
 */
function testProcessBatch() {
  // For testing, manually trigger processing
  checkForNewUploads();
}

/**
 * Manual test: Generate e-book from existing manuscript
 */
function testGammaGeneration() {
  const testManuscript = `
# Test E-Book

This is a test manuscript for the Gamma API integration.

![Test Image](https://via.placeholder.com/800x600)

**Prompt:** A beautiful sunset over the ocean.

\\n---\\n

## Page 2

![Test Image 2](https://via.placeholder.com/800x600)

**Prompt:** A serene forest landscape.
  `;
  
  generateEbook('test_batch', testManuscript, 'test');
}

/**
 * Initialize the pipeline (run once)
 */
function initializePipeline() {
  // Create required folders if they don't exist
  const rootFolder = DriveApp.getRootFolder();
  
  const folderNames = ['Uploads', 'Processing/Batches', 'Processing/Completed', 'Manuscripts', 'E-Books'];
  
  Logger.log('Please create the following folder structure in Google Drive and update CONFIG.FOLDERS:');
  folderNames.forEach(name => {
    Logger.log(`  - ${name}`);
  });
  
  // Set up triggers
  setupTriggers();
  
  Logger.log('Pipeline initialization complete!');
}
