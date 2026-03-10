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
 * @version 2.0.0
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

let CONFIG = {
  // Google Drive Folder IDs (will be auto-created if not set)
  FOLDERS: {
    UPLOADS: '',
    PROCESSING: '',
    BATCHES: '',
    COMPLETED: '',
    MANUSCRIPTS: '',
    EBOOKS: ''
  },
  
  // GCP Configuration
  GCP: {
    PROJECT_ID: 'eminent-century-464801-b0',
    REGION: 'us-central1',
    BUCKET_NAME: 'eminent-century-464801-b0-ebook-pipeline',
    DRIP_RIPPER_URL: 'https://us-central1-eminent-century-464801-b0.cloudfunctions.net/drip-ripper',
    BATCH_COORDINATOR_URL: 'https://us-central1-eminent-century-464801-b0.cloudfunctions.net/batch-coordinator'
  },
  
  // Gamma API Configuration
  GAMMA: {
    API_KEY: 'sk-gamma-LnJpKU0edQWaAiAtGA4OBhHplLAB4ikkSN20KenUUgU',
    BASE_URL: 'https://public-api.gamma.app/v1.0',
    THEME_ID: null,  // Optional: Set your preferred theme ID
    POLL_INTERVAL_MS: 5000,
    MAX_POLL_ATTEMPTS: 60
  },
  
  // Tracking Sheet (auto-created if not set)
  TRACKING_SHEET_ID: '',
  
  // Processing Settings
  BATCH_SIZE: 10,  // Max images per batch
  IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  
  // Upload Wait Settings (prevents batches from splitting)
  UPLOAD_WAIT_SECONDS: 60,  // Wait 60 seconds after last file upload before processing
  UPLOAD_CHECK_INTERVAL_SECONDS: 10,  // Check every 10 seconds if files are still being added
  MAX_UPLOAD_WAIT_SECONDS: 300,  // Maximum 5 minutes total wait time
  
  // Service Account Email (for signed URLs)
  SERVICE_ACCOUNT_EMAIL: 'ebook-pipeline-sa@eminent-century-464801-b0.iam.gserviceaccount.com',
  
  // Email Notifications
  NOTIFICATION_EMAIL: '',  // Set to enable email notifications
  ENABLE_NOTIFICATIONS: false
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
    
  // Time-based trigger to check batch completion every 5 minutes
  // Note: Valid values are 1, 5, 10, 15, or 30 minutes
  ScriptApp.newTrigger('checkBatchCompletion')
    .timeBased()
    .everyMinutes(5)
    .create();
    
  Logger.log('Triggers set up successfully');
}

// =============================================================================
// PHASE 1: UPLOAD DETECTION & SORTING
// =============================================================================

/**
 * Automatically detects and merges batches that were split from the same upload session
 * Batches created within 10 minutes of each other with no other batches in between are considered split
 */
function autoMergeSplitBatches() {
  try {
    loadConfigFromProperties();
    
    if (!CONFIG.FOLDERS.BATCHES) {
      return;
    }
    
    const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
    const allBatches = batchesFolder.getFolders();
    
    const batchList = [];
    while (allBatches.hasNext()) {
      const batch = allBatches.next();
      const name = batch.getName();
      if (name.startsWith('batch_') && !name.includes('_merged_')) {
        batchList.push({
          folder: batch,
          name: name,
          id: batch.getId(),
          dateCreated: batch.getDateCreated()
        });
      }
    }
    
    if (batchList.length < 2) {
      return; // Need at least 2 batches to merge
    }
    
    // Sort by creation date
    batchList.sort((a, b) => a.dateCreated - b.dateCreated);
    
    // Find batches created close together (within 10 minutes) that might be splits
    const batchesToMerge = [];
    let currentGroup = [batchList[0]];
    
    for (let i = 1; i < batchList.length; i++) {
      const timeDiff = batchList[i].dateCreated - batchList[i - 1].dateCreated;
      const minutesDiff = timeDiff / (1000 * 60);
      
      // If batches are within 10 minutes of each other, they might be from same upload
      if (minutesDiff < 10) {
        currentGroup.push(batchList[i]);
      } else {
        // Time gap is too large, start new group
        if (currentGroup.length > 1) {
          batchesToMerge.push(currentGroup);
        }
        currentGroup = [batchList[i]];
      }
    }
    
    // Don't forget the last group
    if (currentGroup.length > 1) {
      batchesToMerge.push(currentGroup);
    }
    
    // Merge each group of split batches
    batchesToMerge.forEach((group, groupIndex) => {
      Logger.log(`\n🔗 Found ${group.length} batches that appear to be split from same upload:`);
      group.forEach(b => Logger.log(`   - ${b.name} (created ${Utilities.formatDate(b.dateCreated, 'GMT', 'HH:mm:ss')})`));
      
      const batchIds = group.map(b => b.id);
      const result = mergeBatches(batchIds, `batch_auto_merged_${Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd_HHmmss')}`);
      
      if (result && result.success) {
        Logger.log(`✅ Auto-merged ${group.length} batches into ${result.mergedBatchName}`);
      }
    });
    
  } catch (error) {
    Logger.log('Error in autoMergeSplitBatches: ' + error);
  }
}

/**
 * Checks for new uploads and organizes them into batches
 * Waits for uploads to settle before processing to prevent batch splitting
 * Tracks processed files to prevent duplicate processing across trigger runs
 */
function checkForNewUploads() {
  try {
    // Load folder IDs from script properties
    loadConfigFromProperties();
    
    // If still not set, create folders
    if (!CONFIG.FOLDERS.UPLOADS) {
      Logger.log('Folder IDs not found, creating folder structure...');
      createFolderStructure();
      loadConfigFromProperties();
    }
    
    const uploadsFolder = DriveApp.getFolderById(CONFIG.FOLDERS.UPLOADS);
    
    // Get list of already processed file IDs
    const props = PropertiesService.getScriptProperties();
    const processedFilesJson = props.getProperty('PROCESSED_FILE_IDS') || '[]';
    const processedFileIds = JSON.parse(processedFilesJson);
    Logger.log(`Already processed ${processedFileIds.length} files`);
    
    // Get all files in upload folder
    const files = uploadsFolder.getFiles();
    const allImages = [];
    const unprocessedImages = [];
    
    while (files.hasNext()) {
      const file = files.next();
      const mimeType = file.getMimeType();
      
      if (CONFIG.IMAGE_TYPES.includes(mimeType)) {
        allImages.push(file);
        // Only include files that haven't been processed yet
        if (processedFileIds.indexOf(file.getId()) === -1) {
          unprocessedImages.push(file);
        }
      }
    }
    
    if (unprocessedImages.length === 0) {
      Logger.log('No new unprocessed images found');
      return;
    }
    
    Logger.log(`Found ${unprocessedImages.length} new unprocessed images (${allImages.length} total in folder)`);
    
    // Get most recent file upload time
    let mostRecentTime = null;
    unprocessedImages.forEach(file => {
      const lastModified = file.getLastUpdated();
      if (!mostRecentTime || lastModified > mostRecentTime) {
        mostRecentTime = lastModified;
      }
    });
    
    Logger.log(`Most recent new file uploaded: ${Utilities.formatDate(mostRecentTime, 'GMT', 'yyyy-MM-dd HH:mm:ss')}`);
    
    // Calculate time since last file was uploaded
    const timeSinceLastFile = new Date().getTime() - mostRecentTime.getTime();
    const timeSinceLastFileSeconds = Math.floor(timeSinceLastFile / 1000);
    
    // Wait if files were uploaded recently (within wait period)
    if (timeSinceLastFileSeconds < CONFIG.UPLOAD_WAIT_SECONDS) {
      const remainingWait = CONFIG.UPLOAD_WAIT_SECONDS - timeSinceLastFileSeconds;
      Logger.log(`⏸️  Files uploaded ${timeSinceLastFileSeconds}s ago. Waiting ${remainingWait}s more before processing to catch all uploads.`);
      Logger.log(`   Will process on next trigger run if no new files are added.`);
      return; // Wait for next trigger run
    }
    
    Logger.log(`✅ Enough time (${timeSinceLastFileSeconds}s) has passed since last upload. Processing ${unprocessedImages.length} images.`);
    
    // Create batch folder with timestamp
    const timestamp = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd_HHmmss');
    const batchName = `batch_${timestamp}`;
    const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
    const batchFolder = batchesFolder.createFolder(batchName);
    
    // Track file IDs that will be processed
    const processedInThisBatch = [];
    
    // Process images in batches
    const batches = chunkArray(unprocessedImages, CONFIG.BATCH_SIZE);
    
    batches.forEach((batch, batchIndex) => {
      batch.forEach((file, fileIndex) => {
        // Create prompt folder
        const promptIndex = (batchIndex * CONFIG.BATCH_SIZE) + fileIndex + 1;
        const promptFolderName = `prompt_${String(promptIndex).padStart(3, '0')}`;
        const promptFolder = batchFolder.createFolder(promptFolderName);
        
        // Move file to prompt folder as reference image
        const movedFile = file.moveTo(promptFolder);
        movedFile.setName(`reference_${fileIndex + 1}${getFileExtension(file.getName())}`);
        
        // Track this file as processed
        processedInThisBatch.push(file.getId());
      });
    });
    
    // Update processed files list
    const updatedProcessedIds = processedFileIds.concat(processedInThisBatch);
    props.setProperty('PROCESSED_FILE_IDS', JSON.stringify(updatedProcessedIds));
    Logger.log(`✅ Marked ${processedInThisBatch.length} files as processed`);
    
    // Log to tracking sheet
    logToTrackingSheet({
      batchId: batchName,
      status: 'SORTING_COMPLETE',
      imageCount: unprocessedImages.length,
      timestamp: new Date()
    });
    
    // Send notification
    if (CONFIG.ENABLE_NOTIFICATIONS) {
      sendNotification('Batch Processing Started', `Batch ${batchName} created with ${unprocessedImages.length} images`);
    }
    
    // Trigger backend processing
    triggerBackendProcessing(batchFolder.getId(), batchName);
    
  } catch (error) {
    Logger.log('Error in checkForNewUploads: ' + error);
    logToTrackingSheet({
      batchId: 'ERROR',
      status: 'ERROR',
      error: error.toString(),
      timestamp: new Date()
    });
  }
}


/**
 * Merges multiple batches into a single batch for processing
 * Useful when batches were split accidentally
 * @param {Array<string>} batchIds - Array of batch folder IDs or batch names to merge
 * @param {string} targetBatchName - Optional: Name for merged batch (default: auto-generated)
 */
function mergeBatches(batchIds, targetBatchName = null) {
  try {
    loadConfigFromProperties();
    
    if (!batchIds || batchIds.length < 2) {
      Logger.log('❌ Need at least 2 batches to merge');
      return;
    }
    
    const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
    const batchFolders = [];
    
    // Find all batch folders
    for (let i = 0; i < batchIds.length; i++) {
      const batchId = batchIds[i];
      let batchFolder;
      
      // Try as folder ID first
      try {
        batchFolder = DriveApp.getFolderById(batchId);
        if (batchFolder.getParents().hasNext()) {
          const parent = batchFolder.getParents().next();
          if (parent.getId() === CONFIG.FOLDERS.BATCHES) {
            batchFolders.push(batchFolder);
            Logger.log(`✅ Found batch folder: ${batchFolder.getName()} (ID: ${batchId})`);
            continue;
          }
        }
      } catch (e) {
        // Not a folder ID, try as name
      }
      
      // Try as batch name
      const folders = batchesFolder.getFoldersByName(batchId);
      if (folders.hasNext()) {
        batchFolder = folders.next();
        batchFolders.push(batchFolder);
        Logger.log(`✅ Found batch folder: ${batchFolder.getName()}`);
      } else {
        Logger.log(`❌ Could not find batch: ${batchId}`);
        return;
      }
    }
    
    if (batchFolders.length < 2) {
      Logger.log('❌ Could not find enough batches to merge');
      return;
    }
    
    // Create merged batch folder
    if (!targetBatchName) {
      const timestamp = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd_HHmmss');
      targetBatchName = `batch_merged_${timestamp}`;
    }
    
    const mergedBatchFolder = batchesFolder.createFolder(targetBatchName);
    Logger.log(`📦 Creating merged batch: ${targetBatchName}`);
    
    // Collect all prompt folders from all batches
    let promptIndex = 1;
    const allPromptFolders = [];
    
    batchFolders.forEach((batchFolder, batchIndex) => {
      Logger.log(`📁 Processing batch ${batchIndex + 1}/${batchFolders.length}: ${batchFolder.getName()}`);
      const promptFolders = batchFolder.getFolders();
      
      while (promptFolders.hasNext()) {
        const promptFolder = promptFolders.next();
        allPromptFolders.push({
          sourceFolder: promptFolder,
          newName: `prompt_${String(promptIndex).padStart(3, '0')}`
        });
        promptIndex++;
      }
    });
    
    Logger.log(`📋 Found ${allPromptFolders.length} total prompt folders to merge`);
    
    // Move all prompt folders to merged batch
    allPromptFolders.forEach((item, index) => {
      const sourceFolder = item.sourceFolder;
      const newPromptFolder = mergedBatchFolder.createFolder(item.newName);
      
      // Move all files from source to new folder
      const files = sourceFolder.getFiles();
      while (files.hasNext()) {
        const file = files.next();
        file.moveTo(newPromptFolder);
      }
      
      // Move subfolders if any
      const subfolders = sourceFolder.getFolders();
      while (subfolders.hasNext()) {
        const subfolder = subfolders.next();
        subfolder.moveTo(newPromptFolder);
      }
      
      Logger.log(`✅ Moved ${item.sourceFolder.getName()} → ${item.newName} (${index + 1}/${allPromptFolders.length})`);
    });
    
    // Move old batch folders to completed or delete them
    batchFolders.forEach(batchFolder => {
      try {
        // Move to completed folder if it exists
        if (CONFIG.FOLDERS.COMPLETED) {
          const completedFolder = DriveApp.getFolderById(CONFIG.FOLDERS.COMPLETED);
          batchFolder.moveTo(completedFolder);
          Logger.log(`📦 Moved old batch ${batchFolder.getName()} to Completed folder`);
        } else {
          // Just rename to indicate it's been merged
          batchFolder.setName(`${batchFolder.getName()}_merged_into_${targetBatchName}`);
          Logger.log(`📝 Renamed old batch ${batchFolder.getName()}`);
        }
      } catch (e) {
        Logger.log(`⚠️  Could not move old batch ${batchFolder.getName()}: ${e}`);
      }
    });
    
    Logger.log(`\n✅ Successfully merged ${batchFolders.length} batches into ${targetBatchName}`);
    Logger.log(`   Total prompt folders: ${allPromptFolders.length}`);
    Logger.log(`   Merged batch folder ID: ${mergedBatchFolder.getId()}`);
    
    // Trigger processing on merged batch
    Logger.log(`\n🚀 Triggering processing on merged batch...`);
    triggerBackendProcessing(mergedBatchFolder.getId(), targetBatchName);
    
    return {
      success: true,
      mergedBatchName: targetBatchName,
      mergedBatchId: mergedBatchFolder.getId(),
      promptCount: allPromptFolders.length,
      sourceBatches: batchFolders.map(f => f.getName())
    };
    
  } catch (error) {
    Logger.log('❌ Error merging batches: ' + error);
    Logger.log('Error details: ' + error.toString());
    return {
      success: false,
      error: error.toString()
    };
  }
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
    
    // Get all files first (convert iterator to array)
    const allFiles = [];
    const filesIterator = promptFolder.getFiles();
    while (filesIterator.hasNext()) {
      allFiles.push(filesIterator.next());
    }
    
    const references = [];
    allFiles.forEach(file => {
      if (file.getName().startsWith('reference_')) {
        // Make file publicly accessible for Cloud Function to download
        try {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (e) {
          Logger.log(`Warning: Could not set sharing for ${file.getName()}: ${e}`);
        }
        
        // Use drive:// format directly - Cloud Function can download from Drive
        // GCS uploads are failing due to permissions, so skip them entirely
        references.push({
          fileName: file.getName(),
          driveId: file.getId(),
          gcsUrl: `drive://${file.getId()}`  // Use drive:// format for Cloud Function
        });
      }
    });
    
    imageData.push({
      promptFolderId: promptFolder.getId(),
      promptFolderName: promptFolder.getName(),
      references: references
    });
  }
  
  // Call Drip Ripper Cloud Function
  // Note: We'll poll for results instead of using callbacks since web app URL is unreliable
  const payload = {
    batchId: batchName,
    batchFolderId: batchFolderId,
    images: imageData,
    callbackUrl: null  // Skip callback, we'll poll instead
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
    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();
    
    Logger.log(`Drip Ripper response code: ${responseCode}`);
    
    if (responseCode !== 200) {
      Logger.log(`❌ Drip Ripper returned error code ${responseCode}: ${responseText.substring(0, 200)}`);
      logToTrackingSheet({
        batchId: batchName,
        status: 'ERROR',
        error: `Drip Ripper HTTP ${responseCode}: ${responseText.substring(0, 100)}`,
        timestamp: new Date()
      });
      return;
    }
    
    let result;
    try {
      result = JSON.parse(responseText);
    } catch (parseError) {
      Logger.log(`❌ Drip Ripper returned invalid JSON: ${responseText.substring(0, 200)}`);
      Logger.log(`   This usually means the Cloud Function returned an HTML error page.`);
      logToTrackingSheet({
        batchId: batchName,
        status: 'ERROR',
        error: `Invalid JSON response: ${responseText.substring(0, 100)}`,
        timestamp: new Date()
      });
      return;
    }
    
    Logger.log('Drip Ripper response: ' + JSON.stringify(result));
    
    logToTrackingSheet({
      batchId: batchName,
      status: 'PROCESSING_STARTED',
      timestamp: new Date()
    });
    
    // Process results immediately (no callback needed)
    if (result.status === 'success' && result.prompts) {
      handleDripRipperComplete({
        batchId: batchName,
        batchFolderId: batchFolderId,
        prompts: result.prompts
      });
    } else {
      Logger.log(`⚠️  Drip Ripper did not return success: ${JSON.stringify(result)}`);
    }
  } catch (error) {
    Logger.log('Error triggering Drip Ripper: ' + error);
    Logger.log('Error details: ' + error.toString());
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
  try {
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
    const responseText = response.getContentText();
    
    // Check for errors
    if (response.getResponseCode() !== 200) {
      Logger.log(`GCS upload error (${response.getResponseCode()}): ${responseText}`);
      throw new Error(`GCS upload failed: ${responseText}`);
    }
    
    const result = JSON.parse(responseText);
    Logger.log(`Uploaded to GCS: ${objectName}`);
    
    // Return the public URL
    return `https://storage.googleapis.com/${bucket}/${objectName}`;
  } catch (error) {
    Logger.log(`Error in uploadToGCS for ${file.getName()}: ${error}`);
    
    // FALLBACK: Return Drive file as base64 data URL
    // This allows Cloud Function to download directly from Drive
    return `drive://${file.getId()}`;
  }
}

// =============================================================================
// PHASE 2 & 3: BACKEND PROCESSING (Handled by GCP Cloud Functions)
// =============================================================================

/**
 * Web app entry point - serves batch uploader HTML
 */
function doGet(e) {
  const action = e.parameter.action;
  
  // Status endpoint
  if (action === 'status') {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'running',
      version: '2.1.0'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  // Serve batch uploader page (default)
  try {
    const htmlTemplate = HtmlService.createTemplateFromFile('BatchUploader');
    const htmlOutput = htmlTemplate.evaluate()
      .setTitle('E-Book Pipeline - Batch Uploader')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
    return htmlOutput;
  } catch (error) {
    // Fallback if template not found
    return HtmlService.createHtmlOutput(`
      <h1>E-Book Pipeline - Batch Uploader</h1>
      <p>Error loading uploader. Please check the Apps Script editor.</p>
      <p>Error: ${error.toString()}</p>
    `).setTitle('E-Book Pipeline - Error');
  }
}

/**
 * Web app entry point for file uploads and callbacks from GCP
 */
function doPost(e) {
  // Always try to parse as JSON first (for file uploads and callbacks)
  try {
    const data = JSON.parse(e.postData.contents);
    
    // Handle file upload from batch uploader
    if (data.action === 'uploadFile') {
      return handleFileUploadFromJSON(data);
    }
    
    // Handle callbacks from GCP
    switch (data.action) {
      case 'dripRipperComplete':
        handleDripRipperComplete(data);
        break;
      case 'batchGenerationComplete':
        handleBatchGenerationComplete(data);
        break;
      default:
        return ContentService.createTextOutput(JSON.stringify({
          success: false,
          error: 'Unknown action'
        })).setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    // If not JSON, try multipart (for backwards compatibility)
    if (e.postData && e.postData.type && e.postData.type.indexOf('multipart') !== -1) {
      return handleFileUpload(e);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Server-side function called directly from HTML via google.script.run
 * This is the SIMPLEST way - no POST, no auth issues, just works!
 */
function uploadFileToUploadsFolder(fileName, base64Data, mimeType) {
  try {
    // Get the uploads folder ID
    let uploadsFolderId = CONFIG.FOLDERS.UPLOADS;
    
    // If not set, try to find or create it
    if (!uploadsFolderId) {
      const rootFolder = DriveApp.getRootFolder();
      const pipelineFolders = rootFolder.getFoldersByName('E-Book Pipeline');
      
      if (pipelineFolders.hasNext()) {
        const pipelineFolder = pipelineFolders.next();
        const uploadsFolders = pipelineFolder.getFoldersByName('Uploads');
        
        if (uploadsFolders.hasNext()) {
          uploadsFolderId = uploadsFolders.next().getId();
        } else {
          const uploadsFolder = pipelineFolder.createFolder('Uploads');
          uploadsFolderId = uploadsFolder.getId();
        }
      } else {
        // Create everything if it doesn't exist
        const folders = createFolderStructure();
        uploadsFolderId = folders.UPLOADS;
      }
    }
    
    const uploadsFolder = DriveApp.getFolderById(uploadsFolderId);
    
    // Decode base64 file data
    const fileBlob = Utilities.newBlob(
      Utilities.base64Decode(base64Data),
      mimeType,
      fileName
    );
    
    // Check if it's an image
    if (!mimeType || !mimeType.startsWith('image/')) {
      return {
        success: false,
        error: 'File must be an image (JPEG, PNG, or WebP)'
      };
    }
    
    // Upload to Drive
    const driveFile = uploadsFolder.createFile(fileBlob);
    
    Logger.log(`File uploaded: ${fileName} (${driveFile.getId()})`);
    
    return {
      success: true,
      fileId: driveFile.getId(),
      fileName: fileName,
      message: 'File uploaded successfully'
    };
    
  } catch (error) {
    Logger.log('File upload error: ' + error);
    Logger.log('Error stack: ' + (error.stack || 'No stack trace'));
    
    return {
      success: false,
      error: error.toString()
    };
  }
}

/**
 * Handles file upload from batch uploader (JSON/base64 format)
 */
function handleFileUploadFromJSON(data) {
  try {
    // Get the uploads folder ID
    let uploadsFolderId = CONFIG.FOLDERS.UPLOADS;
    
    // If not set, try to find or create it
    if (!uploadsFolderId) {
      const rootFolder = DriveApp.getRootFolder();
      const pipelineFolders = rootFolder.getFoldersByName('E-Book Pipeline');
      
      if (pipelineFolders.hasNext()) {
        const pipelineFolder = pipelineFolders.next();
        const uploadsFolders = pipelineFolder.getFoldersByName('Uploads');
        
        if (uploadsFolders.hasNext()) {
          uploadsFolderId = uploadsFolders.next().getId();
        } else {
          const uploadsFolder = pipelineFolder.createFolder('Uploads');
          uploadsFolderId = uploadsFolder.getId();
        }
      } else {
        // Create everything if it doesn't exist
        const folders = createFolderStructure();
        uploadsFolderId = folders.UPLOADS;
      }
    }
    
    const uploadsFolder = DriveApp.getFolderById(uploadsFolderId);
    
    // Decode base64 file data
    const fileBlob = Utilities.newBlob(
      Utilities.base64Decode(data.fileData),
      data.mimeType,
      data.fileName
    );
    
    // Check if it's an image
    if (!data.mimeType || !data.mimeType.startsWith('image/')) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'File must be an image (JPEG, PNG, or WebP)'
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Upload to Drive
    const driveFile = uploadsFolder.createFile(fileBlob);
    
    Logger.log(`File uploaded: ${data.fileName} (${driveFile.getId()})`);
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      fileId: driveFile.getId(),
      fileName: data.fileName,
      message: 'File uploaded successfully'
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    Logger.log('File upload error: ' + error);
    Logger.log('Error stack: ' + (error.stack || 'No stack trace'));
    
    // Check if it's an authorization error
    const errorStr = error.toString();
    if (errorStr.indexOf('Authorization') !== -1 || 
        errorStr.indexOf('permission') !== -1 ||
        errorStr.indexOf('access') !== -1) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'Authorization required. Please run requestAuthorization() in Apps Script first.',
        needsAuth: true
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: errorStr
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Handles file upload from batch uploader (multipart format - legacy)
 * This function requires Drive permissions - will prompt for auth on first use
 */
function handleFileUpload(e) {
  try {
    // This will trigger authorization if not already granted
    // The user will see an authorization prompt on first upload
    
    // Get the uploads folder ID
    let uploadsFolderId = CONFIG.FOLDERS.UPLOADS;
    
    // If not set, try to find or create it
    if (!uploadsFolderId) {
      const rootFolder = DriveApp.getRootFolder();
      const pipelineFolders = rootFolder.getFoldersByName('E-Book Pipeline');
      
      if (pipelineFolders.hasNext()) {
        const pipelineFolder = pipelineFolders.next();
        const uploadsFolders = pipelineFolder.getFoldersByName('Uploads');
        
        if (uploadsFolders.hasNext()) {
          uploadsFolderId = uploadsFolders.next().getId();
        } else {
          const uploadsFolder = pipelineFolder.createFolder('Uploads');
          uploadsFolderId = uploadsFolder.getId();
        }
      } else {
        // Create everything if it doesn't exist
        const folders = createFolderStructure();
        uploadsFolderId = folders.UPLOADS;
      }
    }
    
    const uploadsFolder = DriveApp.getFolderById(uploadsFolderId);
    
    // Handle file upload - check multipart form data first
    let fileBlob;
    let fileName;
    
    if (e.postData && e.postData.type && e.postData.type.indexOf('multipart') !== -1) {
      // From multipart form data (most common)
      const parts = e.postData.getParts();
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].name === 'file') {
          fileBlob = parts[i].blob;
          fileName = parts[i].filename || 'uploaded-image.jpg';
          break;
        }
      }
    } else if (e.parameter && e.parameter.file) {
      // From form parameter (fallback)
      fileBlob = e.parameter.file;
      fileName = fileBlob.getName() || 'uploaded-image.jpg';
    }
    
    if (!fileBlob) {
      Logger.log('No file blob found. PostData type: ' + (e.postData ? e.postData.type : 'none'));
      Logger.log('Parameters: ' + JSON.stringify(Object.keys(e.parameter || {})));
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'No file received. Please try again.'
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Check if it's an image
    const mimeType = fileBlob.getContentType();
    if (!mimeType || !mimeType.startsWith('image/')) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'File must be an image (JPEG, PNG, or WebP)'
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Upload to Drive - this will trigger auth if needed
    const driveFile = uploadsFolder.createFile(fileBlob);
    
    Logger.log(`File uploaded: ${fileName} (${driveFile.getId()})`);
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      fileId: driveFile.getId(),
      fileName: fileName,
      message: 'File uploaded successfully'
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    Logger.log('File upload error: ' + error);
    Logger.log('Error stack: ' + (error.stack || 'No stack trace'));
    
    // Check if it's an authorization error
    const errorStr = error.toString();
    if (errorStr.indexOf('Authorization') !== -1 || 
        errorStr.indexOf('permission') !== -1 ||
        errorStr.indexOf('access') !== -1) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'Authorization required. Please run requestAuthorization() in Apps Script first.',
        needsAuth: true
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: errorStr
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Handles completion of Drip Ripper processing
 */
function handleDripRipperComplete(data) {
  const { batchId, prompts, batchFolderId } = data;
  
  Logger.log(`Drip Ripper complete for batch: ${batchId}`);
  
  // Save prompts to Drive
  const batchFolder = DriveApp.getFolderById(batchFolderId);
  
  let successCount = 0;
  prompts.forEach(prompt => {
    const promptFolder = DriveApp.getFolderById(prompt.promptFolderId);
    
    // Only create prompt.txt if extraction was successful
    if (prompt.success && prompt.extractedPrompt) {
      promptFolder.createFile('prompt.txt', prompt.extractedPrompt);
      successCount++;
    } else {
      // Log the error
      Logger.log(`Failed to extract prompt for ${prompt.promptFolderName}: ${prompt.error}`);
      // Create error file
      promptFolder.createFile('error.txt', `Extraction failed: ${prompt.error}`);
    }
  });
  
  Logger.log(`Successfully extracted ${successCount} of ${prompts.length} prompts`);
  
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
  // Filter to only successful prompts
  const successfulPrompts = prompts.filter(p => p.success && p.extractedPrompt);
  
  Logger.log(`Triggering batch generation for ${successfulPrompts.length} successful prompts`);
  
  const payload = {
    batchId: batchId,
    batchFolderId: batchFolderId,
    prompts: successfulPrompts,
    callbackUrl: null  // Skip callback for now
  };
  
  Logger.log(`Payload: ${JSON.stringify(payload)}`);
  
  const options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  
  try {
    const response = UrlFetchApp.fetch(CONFIG.GCP.BATCH_COORDINATOR_URL, options);
    const result = JSON.parse(response.getContentText());
    
    Logger.log('Batch Generator response: ' + JSON.stringify(result));
    
    logToTrackingSheet({
      batchId: batchId,
      status: 'GENERATION_STARTED',
      timestamp: new Date()
    });
    
    // Process results immediately
    if (result.status === 'success') {
      Logger.log(`Image generation complete! Generated ${result.generatedCount} images`);
      // Download images to Drive first, then compile manuscript
      handleBatchGenerationComplete({
        batchId: batchId,
        batchFolderId: batchFolderId,
        results: result.results || []
      });
    }
  } catch (error) {
    Logger.log('Error triggering Batch Generator: ' + error);
    Logger.log('Error details: ' + error.toString());
  }
}

/**
 * Handles completion of batch generation
 */
function handleBatchGenerationComplete(data) {
  const { batchId, batchFolderId, results } = data;
  
  Logger.log(`Batch generation complete for: ${batchId}`);
  
  // Save generated images to Drive
  let successCount = 0;
  let failureCount = 0;
  
  results.forEach(result => {
    if (result.success && result.generatedImageUrl) {
      try {
        const promptFolder = DriveApp.getFolderById(result.promptFolderId);
        
        // Check if generated.jpg already exists and delete it
        const existingFiles = promptFolder.getFilesByName('generated.jpg');
        while (existingFiles.hasNext()) {
          const existingFile = existingFiles.next();
          existingFile.setTrashed(true);
          Logger.log(`Deleted existing generated.jpg in ${result.promptFolderName}`);
        }
        
        // Download and save generated image
        const imageBlob = UrlFetchApp.fetch(result.generatedImageUrl).getBlob();
        const newFile = promptFolder.createFile(imageBlob);
        newFile.setName('generated.jpg');
        Logger.log(`✅ Saved generated.jpg to ${result.promptFolderName} (${imageBlob.getBytes().length} bytes)`);
        successCount++;
      } catch (e) {
        Logger.log(`Error saving image for ${result.promptFolderName}: ${e}`);
        failureCount++;
      }
    } else {
      failureCount++;
      Logger.log(`Failed to generate image for ${result.promptFolderName}: ${result.error || 'Unknown error'}`);
      
      // Save error to error.txt for retry logic
      try {
        const promptFolder = DriveApp.getFolderById(result.promptFolderId);
        const errorText = result.error || 'Image generation failed';
        promptFolder.createFile('error.txt', errorText, 'text/plain');
      } catch (e) {
        Logger.log(`Error saving error file: ${e}`);
      }
    }
  });
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'GENERATION_COMPLETE',
    successCount: successCount,
    failureCount: failureCount,
    timestamp: new Date()
  });
  
  // Check if ALL images are ready before compiling manuscript
  if (!batchFolderId) {
    Logger.log(`⚠️  Cannot check batch completion: batchFolderId is undefined for ${batchId}`);
    Logger.log(`   Images were saved successfully. Run completePipelineFromScratch() to continue.`);
    return;
  }
  
  let batchFolder;
  try {
    batchFolder = DriveApp.getFolderById(batchFolderId);
  } catch (e) {
    Logger.log(`⚠️  Error accessing batch folder ${batchFolderId}: ${e}`);
    Logger.log(`   Images were saved successfully. Run completePipelineFromScratch() to continue.`);
    return;
  }
  
  const promptFolders = batchFolder.getFolders();
  let totalPrompts = 0;
  let totalGenerated = 0;
  
  while (promptFolders.hasNext()) {
    const pf = promptFolders.next();
    totalPrompts++;
    
    const files = pf.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (file.getName() === 'generated.jpg') {
        totalGenerated++;
        break;
      }
    }
  }
  
  if (totalGenerated === totalPrompts && totalPrompts > 0) {
    // ALL images ready - compile manuscript
    Logger.log(`✅ All ${totalGenerated}/${totalPrompts} images ready - compiling manuscript`);
    try {
      compileManuscript(batchId, batchFolderId);
    } catch (e) {
      Logger.log(`❌ Error compiling manuscript: ${e}`);
      Logger.log(`   Run completePipelineFromScratch() to retry.`);
    }
  } else {
    Logger.log(`⏳ Batch ${batchId}: ${totalGenerated}/${totalPrompts} images ready - waiting for remaining images before compiling manuscript`);
    Logger.log(`   Will retry automatically on next check`);
  }
}

// =============================================================================
// PHASE 4: MANUSCRIPT COMPILATION
// =============================================================================

/**
 * Compiles all successful generations into a manuscript
 */
function compileManuscript(batchId, batchFolderId) {
  // Load config from properties (required for folder IDs)
  loadConfigFromProperties();
  
  Logger.log('Compiling manuscript for batch: ' + batchId);
  Logger.log('Batch folder ID: ' + batchFolderId);
  Logger.log('Manuscripts folder ID: ' + CONFIG.FOLDERS.MANUSCRIPTS);
  
  // Verify folders
  let batchFolder;
  try {
    batchFolder = DriveApp.getFolderById(batchFolderId);
    Logger.log('✅ Batch folder found: ' + batchFolder.getName());
  } catch (e) {
    Logger.log('❌ Batch folder not found: ' + e);
    throw new Error('Batch folder not found: ' + batchFolderId);
  }
  
  const promptFolders = batchFolder.getFolders();
  
  // Simple title - let Gamma create the fancy cover
  let manuscriptContent = `# AI Fashion Prompt Book\n\n`;
  manuscriptContent += `*${Utilities.formatDate(new Date(), 'GMT', 'MMMM dd, yyyy')}*\n\n`;
  
  const entries = [];
  let totalFolders = 0;
  let foldersWithPrompt = 0;
  let foldersWithImage = 0;
  let foldersWithBoth = 0;
  
  while (promptFolders.hasNext()) {
    const promptFolder = promptFolders.next();
    totalFolders++;
    const files = promptFolder.getFiles();
    
    let promptText = '';
    let generatedImageId = null;
    const fileNames = [];
    
    while (files.hasNext()) {
      const file = files.next();
      const fileName = file.getName();
      fileNames.push(fileName);
      
      if (fileName === 'prompt.txt') {
        promptText = file.getBlob().getDataAsString();
        foldersWithPrompt++;
      } else if (fileName === 'generated.jpg') {
        generatedImageId = file.getId();
        foldersWithImage++;
      }
    }
    
    if (promptText && generatedImageId) {
      foldersWithBoth++;
      entries.push({
        folderName: promptFolder.getName(),
        prompt: promptText,
        imageId: generatedImageId
      });
      Logger.log(`✅ Found entry: ${promptFolder.getName()} (has prompt + image)`);
    } else {
      Logger.log(`⚠️  ${promptFolder.getName()}: prompt=${!!promptText}, image=${!!generatedImageId}, files=[${fileNames.join(', ')}]`);
    }
  }
  
  Logger.log(`📊 Folder scan results: ${totalFolders} total, ${foldersWithPrompt} with prompts, ${foldersWithImage} with images, ${foldersWithBoth} with both`);
  
  // Sort by folder name
  entries.sort((a, b) => a.folderName.localeCompare(b.folderName));
  
  // Create Google Doc with embedded images
  const manuscriptsFolder = DriveApp.getFolderById(CONFIG.FOLDERS.MANUSCRIPTS);
  const docName = `manuscript_${batchId}`;
  
  // Create new Google Doc
  const doc = DocumentApp.create(docName);
  const docId = doc.getId();
  const docFile = DriveApp.getFileById(docId);
  
  // Move to manuscripts folder
  docFile.moveTo(manuscriptsFolder);
  
  // Get the document body
  const body = doc.getBody();
  
  // Clear default content
  body.clear();
  
  // Add title
  const title = body.appendParagraph('AI Fashion Prompt Book');
  title.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  title.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  
  // Add date
  const date = body.appendParagraph(Utilities.formatDate(new Date(), 'GMT', 'MMMM dd, yyyy'));
  date.setItalic(true);
  date.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendParagraph(''); // Spacing
  
  // Add each entry with embedded image
  entries.forEach((entry, index) => {
    // Add page break (except for first entry)
    if (index > 0) {
      body.appendPageBreak();
    }
    
    // Add heading
    const heading = body.appendParagraph(`Generated Look ${index + 1}`);
    heading.setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendParagraph(''); // Spacing
    
    // Insert image
    try {
      const imageFile = DriveApp.getFileById(entry.imageId);
      const imageBlob = imageFile.getBlob();
      const image = body.appendImage(imageBlob);
      
      // Set image size (width 500px, maintain aspect ratio)
      const width = image.getWidth();
      const height = image.getHeight();
      const aspectRatio = height / width;
      image.setWidth(500);
      image.setHeight(500 * aspectRatio);
      
      // Center the image
      const imageParagraph = image.getParent();
      imageParagraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      
      body.appendParagraph(''); // Spacing
    } catch (e) {
      Logger.log('Error inserting image: ' + e);
      body.appendParagraph('[Image could not be loaded]');
    }
    
    // Add prompt text (verbatim)
    const promptPara = body.appendParagraph(entry.prompt);
    promptPara.setSpacingAfter(12);
  });
  
  // Save the document
  doc.saveAndClose();
  
  Logger.log('✅ Google Doc created: ' + docFile.getUrl());
  
  // Create Markdown version for Gamma API
  // Use public URLs to stay under Gamma's 400K character limit
  // The PDF with embedded images will be the primary source for Gamma
  let markdownContent = `# AI Fashion Prompt Book\n\n`;
  markdownContent += `*${Utilities.formatDate(new Date(), 'GMT', 'MMMM dd, yyyy')}*\n\n`;
  
  entries.forEach((entry, index) => {
    // Use public URL (not base64) to keep content size manageable
    // Gamma will extract images from the PDF we provide
    const imageUrl = getPublicImageUrl(entry.imageId);
    Logger.log(`📸 Image ${index + 1} URL: ${imageUrl}`);
    
    markdownContent += `---\n\n`;  // Page break
    markdownContent += `![Generated Look ${index + 1}](${imageUrl})\n\n`;  // Public URL reference
    markdownContent += `${entry.prompt}\n\n`;  // Prompt verbatim
  });
  
  Logger.log(`✅ Markdown content includes ${entries.length} images (${markdownContent.length} chars)`);
  
  // Check size limit
  if (markdownContent.length > 350000) {
    Logger.log(`⚠️ WARNING: Markdown content is large (${markdownContent.length} chars). Gamma limit is 400K.`);
  }
  
  const markdownFile = manuscriptsFolder.createFile(
    `manuscript_${batchId}.md`,
    markdownContent,
    'text/markdown'
  );
  
  logToTrackingSheet({
    batchId: batchId,
    status: 'MANUSCRIPT_COMPILED',
    entryCount: entries.length,
    manuscriptId: docId,
    manuscriptUrl: docFile.getUrl(),
    timestamp: new Date()
  });
  
  // Export Google Doc to PDF
  const pdfBlob = docFile.getAs('application/pdf');
  pdfBlob.setName(`${docName}.pdf`);
  const pdfFile = manuscriptsFolder.createFile(pdfBlob);
  
  // Make PDF publicly accessible
  pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  // Get direct PDF export URL from Google Doc (this is what Gamma can access)
  const docExportUrl = `https://docs.google.com/document/d/${docId}/export?format=pdf`;
  
  Logger.log('✅ PDF created: ' + pdfFile.getUrl());
  Logger.log('✅ Google Doc PDF export URL: ' + docExportUrl);
  
  // Generate e-book via Gamma - pass both the markdown content and the PDF URL
  generateEbook(batchId, markdownContent, docId, pdfFile.getId(), docExportUrl);
}

/**
 * Gets a public URL for a Drive file (for Gamma API)
 */
function getPublicImageUrl(fileId) {
  const file = DriveApp.getFileById(fileId);
  
  // Make file publicly accessible
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  // Return direct view URL - Gamma can extract images from this format
  // This URL format works for image extraction by APIs
  return `https://drive.google.com/uc?export=view&id=${fileId}`;
}

/**
 * Converts a Drive image to base64 data URI for embedding in markdown
 * This is the most reliable way to ensure Gamma can render images
 */
function getImageAsDataUri(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    
    // Get image data as base64
    const base64Data = Utilities.base64Encode(blob.getBytes());
    
    // Determine MIME type
    const mimeType = blob.getContentType() || 'image/jpeg';
    
    // Return data URI format: data:image/jpeg;base64,<data>
    return `data:${mimeType};base64,${base64Data}`;
  } catch (e) {
    Logger.log('Error converting image to data URI: ' + e);
    // Fallback to URL
    return getPublicImageUrl(fileId);
  }
}

// Continue in next file due to size...
