// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Lists available Gamma themes and logs them in a readable format
 * Run this function to see all available templates you can use
 * @returns {Array} Array of theme objects
 */
function listAndLogThemes() {
  try {
    const themes = listAvailableThemes();
    Logger.log(`\n🎨 Available Gamma Themes (${themes.length} total):\n`);
    
    themes.forEach((theme, index) => {
      Logger.log(`${index + 1}. ${theme.name || theme.id || 'Unnamed Theme'}`);
      Logger.log(`   ID: ${theme.id}`);
      if (theme.description) {
        Logger.log(`   Description: ${theme.description}`);
      }
      Logger.log('');
    });
    
    Logger.log(`\n💡 To use a theme, run: setDefaultTheme('theme-id-here')`);
    Logger.log(`   Or set CONFIG.GAMMA.THEME_ID in your configuration\n`);
    
    return themes;
  } catch (error) {
    Logger.log('❌ Error listing themes: ' + error);
    return [];
  }
}

/**
 * Sets a default theme for future e-book generations
 * @param {string} themeId - The theme ID from listAndLogThemes()
 */
function setDefaultTheme(themeId) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('GAMMA_THEME_ID', themeId);
  
  // Also update CONFIG if it exists
  if (typeof CONFIG !== 'undefined' && CONFIG.GAMMA) {
    CONFIG.GAMMA.THEME_ID = themeId;
  }
  
  Logger.log(`✅ Theme set to: ${themeId}`);
  Logger.log('This theme will be used for all future e-book generations.');
  
  // Try to get theme name for better logging
  try {
    const themeDetails = getThemeDetails(themeId);
    if (themeDetails && themeDetails.name) {
      Logger.log(`   Theme name: ${themeDetails.name}`);
    }
  } catch (e) {
    // Ignore if we can't get details
  }
}

/**
 * Gets the currently configured theme ID
 * @returns {string|null} The theme ID or null if not set
 */
function getCurrentTheme() {
  const props = PropertiesService.getScriptProperties();
  const themeId = props.getProperty('GAMMA_THEME_ID');
  
  if (typeof CONFIG !== 'undefined' && CONFIG.GAMMA && CONFIG.GAMMA.THEME_ID) {
    return CONFIG.GAMMA.THEME_ID;
  }
  
  return themeId;
}

/**
 * Gets a default theme automatically - tries to find "Chisel" first, otherwise uses first available theme
 * @returns {string|null} Theme ID or null if none available
 */
function getDefaultTheme() {
  try {
    const themes = listAvailableThemes();
    
    // Handle case where themes might be an object with a themes property
    let themesArray = themes;
    if (themes && !Array.isArray(themes)) {
      if (themes.themes && Array.isArray(themes.themes)) {
        themesArray = themes.themes;
      } else if (themes.data && Array.isArray(themes.data)) {
        themesArray = themes.data;
      } else {
        Logger.log('Found undefined themes');
        Logger.log('Error getting default theme: TypeError: themes.find is not a function');
        return null;
      }
    }
    
    if (!themesArray || !Array.isArray(themesArray) || themesArray.length === 0) {
      Logger.log('No themes available from Gamma API');
      return null;
    }
    
    // Try to find "Chisel" theme first (popular default)
    const chiselTheme = themesArray.find(theme => 
      theme && theme.name && theme.name.toLowerCase().includes('chisel')
    );
    
    if (chiselTheme && chiselTheme.id) {
      Logger.log(`Found Chisel theme: ${chiselTheme.id}`);
      return chiselTheme.id;
    }
    
    // Otherwise use the first available theme
    if (themesArray[0] && themesArray[0].id) {
      Logger.log(`Using first available theme: ${themesArray[0].name || themesArray[0].id} (${themesArray[0].id})`);
      return themesArray[0].id;
    }
    
    return null;
  } catch (error) {
    Logger.log('Error getting default theme: ' + error);
    return null;
  }
}

/**
 * Loads configuration from script properties
 */
function loadConfigFromProperties() {
  const props = PropertiesService.getScriptProperties();
  
  // Load folder IDs
  const foldersJson = props.getProperty('CONFIG_FOLDERS');
  if (foldersJson) {
    const folders = JSON.parse(foldersJson);
    Object.keys(folders).forEach(key => {
      CONFIG.FOLDERS[key] = folders[key];
    });
  }
  
  // Load tracking sheet ID
  const trackingSheetId = props.getProperty('CONFIG_TRACKING_SHEET_ID');
  if (trackingSheetId) {
    CONFIG.TRACKING_SHEET_ID = trackingSheetId;
  }
  
  Logger.log('Config loaded from properties');
}

// =============================================================================
// PHASE 5: GAMMA E-BOOK GENERATION (Continuation of Code.gs)
// =============================================================================

/**
 * Generates an e-book using the Gamma API
 */
function generateEbook(batchId, manuscriptContent, manuscriptFileId, pdfFileId, docExportUrl) {
  Logger.log(`Generating e-book for batch: ${batchId}`);
  
  // Make PDF publicly accessible if provided
  let pdfUrl = null;
  if (pdfFileId) {
    try {
      const pdfFile = DriveApp.getFileById(pdfFileId);
      pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      pdfUrl = pdfFile.getUrl();
      Logger.log('✅ PDF shared publicly: ' + pdfUrl);
    } catch (e) {
      Logger.log('⚠️ Could not share PDF: ' + e);
    }
  }
  
  // Also make Google Doc public if provided
  let docUrl = null;
  if (manuscriptFileId) {
    try {
      const docFile = DriveApp.getFileById(manuscriptFileId);
      docFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      docUrl = docFile.getUrl();
      Logger.log('✅ Google Doc shared publicly: ' + docUrl);
    } catch (e) {
      Logger.log('⚠️ Could not share Google Doc: ' + e);
    }
  }
  
  // Build additional instructions - CRITICAL: PDF is the primary image source
  let additionalInstructions = 'Create a visually stunning fashion prompt book e-book. Display each prompt text EXACTLY as written - do not rewrite, summarize, or change the prompts. Use the provided images prominently. Maintain elegant, minimal typography. This is a PROMPT BOOK, not a narrative - keep prompts verbatim.';
  
  additionalInstructions += '\n\n🚨 CRITICAL PAGE FORMAT REQUIREMENTS - LANDSCAPE ORIENTATION:';
  additionalInstructions += '\n- EVERY SINGLE PAGE MUST be in LANDSCAPE orientation (width MUST be greater than height)';
  additionalInstructions += '\n- Pages must be WIDER than they are TALL - this is non-negotiable';
  additionalInstructions += '\n- Use landscape aspect ratio (16:9 or similar) - pages should be wider than they are tall';
  additionalInstructions += '\n- ABSOLUTELY NO portrait pages allowed - ALL pages must be landscape orientation';
  additionalInstructions += '\n- The page width dimension MUST exceed the page height dimension on every page';
  additionalInstructions += '\n- Maintain consistent landscape layout throughout the entire e-book';
  additionalInstructions += '\n- If you create any portrait-oriented pages, the output is incorrect';
  
  additionalInstructions += '\n\nLayout requirements:';
  additionalInstructions += '\n- Images should be large and prominent, taking up significant page space';
  additionalInstructions += '\n- Prompts should be displayed verbatim below or beside images';
  additionalInstructions += '\n- Use clean, modern design with plenty of white space';
  additionalInstructions += '\n- Ensure images and text are clearly readable';
  
  // CRITICAL: Tell Gamma to extract images from PDF, not from markdown URLs
  if (docExportUrl) {
    additionalInstructions += `\n\n🚨🚨🚨 CRITICAL IMAGE SOURCE INSTRUCTION 🚨🚨🚨`;
    additionalInstructions += `\n\nYou MUST extract ALL images from this PDF document: ${docExportUrl}`;
    additionalInstructions += `\n\nThe PDF contains ALL the images embedded. DO NOT use the image URLs in the markdown text below.`;
    additionalInstructions += `\n\nIGNORE all markdown image syntax like ![alt](url) - those URLs are just placeholders.`;
    additionalInstructions += `\n\nEXTRACT images directly from the PDF URL above. The PDF has the actual high-quality images.`;
    additionalInstructions += `\n\nEach image in the PDF corresponds to the prompt text in the markdown. Match them in order.`;
    additionalInstructions += `\n\nThe PDF is the ONLY source for images. Extract them from the PDF, not from markdown URLs.`;
  } else if (pdfUrl) {
    additionalInstructions += `\n\n🚨🚨🚨 CRITICAL IMAGE SOURCE INSTRUCTION 🚨🚨🚨`;
    additionalInstructions += `\n\nYou MUST extract ALL images from this PDF: ${pdfUrl}`;
    additionalInstructions += `\n\nDO NOT use image URLs from markdown. Extract images from the PDF only.`;
  } else if (docUrl) {
    additionalInstructions += `\n\n🚨🚨🚨 CRITICAL IMAGE SOURCE INSTRUCTION 🚨🚨🚨`;
    additionalInstructions += `\n\nYou MUST extract ALL images from this Google Doc: ${docUrl}`;
    additionalInstructions += `\n\nDO NOT use image URLs from markdown. Extract images from the document only.`;
  }
  
  Logger.log('📄 PDF Export URL for Gamma: ' + (docExportUrl || pdfUrl || 'Not available'));
  
  // Log image URLs in markdown for debugging
  const imageUrlMatches = manuscriptContent.match(/!\[.*?\]\((https?:\/\/[^\)]+)\)/g);
  if (imageUrlMatches) {
    Logger.log(`🖼️ Found ${imageUrlMatches.length} image URLs in markdown:`);
    imageUrlMatches.forEach((match, i) => {
      Logger.log(`   ${i + 1}. ${match}`);
    });
  } else {
    Logger.log('⚠️ No image URLs found in markdown content!');
  }
  
  // Prepare Gamma API request
  const gammaPayload = {
    inputText: manuscriptContent,
    textMode: 'preserve',
    format: 'document',
    numCards: Math.min(60, Math.ceil(manuscriptContent.split('\n---\n').length)),
    cardSplit: 'inputTextBreaks',
    additionalInstructions: additionalInstructions,
    exportAs: 'pdf',
    textOptions: {
      amount: 'detailed',
      tone: 'professional, editorial',
      language: 'en'
    },
    imageOptions: {
      // CRITICAL: Set to 'noImages' so Gamma doesn't try to fetch from markdown URLs
      // Instead, Gamma will extract images from the PDF URL provided in additionalInstructions
      source: 'noImages'
    },
    cardOptions: {
      dimensions: '16x9'  // Landscape aspect ratio - width greater than height
    }
  };
  
  // Include PDF URL at the top of inputText so Gamma sees it first
  // This ensures Gamma knows to extract images from the PDF
  if (docExportUrl) {
    gammaPayload.inputText = `📄 SOURCE PDF FOR IMAGES: ${docExportUrl}\n\n${manuscriptContent}`;
    Logger.log('📎 Added PDF export URL to inputText for image extraction: ' + docExportUrl);
  } else if (pdfUrl) {
    gammaPayload.inputText = `📄 SOURCE PDF FOR IMAGES: ${pdfUrl}\n\n${manuscriptContent}`;
    Logger.log('📎 Added PDF URL to inputText: ' + pdfUrl);
  }
  
  // Add theme if configured - themes provide professional templates
  // Check both CONFIG and script properties
  let themeId = CONFIG.GAMMA.THEME_ID;
  if (!themeId) {
    const props = PropertiesService.getScriptProperties();
    themeId = props.getProperty('GAMMA_THEME_ID');
  }
  
  // If no theme is set, try to get a default theme automatically
  if (!themeId) {
    themeId = getDefaultTheme();
    if (themeId) {
      Logger.log(`🎨 Auto-selected default theme: ${themeId}`);
      // Save it for future use
      const props = PropertiesService.getScriptProperties();
      props.setProperty('GAMMA_THEME_ID', themeId);
    }
  }
  
  if (themeId) {
    gammaPayload.themeId = themeId;
    Logger.log(`🎨 Using Gamma theme: ${themeId}`);
  } else {
    Logger.log('⚠️ No theme configured and could not auto-select. Run listAndLogThemes() to see available templates, then setDefaultTheme("theme-id") to use one.');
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
    
    // Send completion notification
    if (CONFIG.ENABLE_NOTIFICATIONS) {
      sendNotification(
        'E-Book Complete!',
        `Batch ${batchId} has been completed.\n\nView e-book: ${savedFile.getUrl()}\nGamma URL: ${gammaUrl}`
      );
    }
    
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
  
  if (CONFIG.ENABLE_NOTIFICATIONS) {
    sendNotification(
      'E-Book Complete!',
      `Batch ${batchId} has been completed.\n\nGamma URL: ${gammaUrl}`
    );
  }
  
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
  // First, auto-merge any split batches before checking completion
  try {
    autoMergeSplitBatches();
  } catch (e) {
    Logger.log('Error in auto-merge: ' + e);
  }
  // This runs periodically to handle any stalled batches and auto-compile manuscripts
  Logger.log('Checking batch completion status...');
  
  try {
    // Load config from properties
    loadConfigFromProperties();
    
    // Collect batches from BOTH Batches folder AND Completed subfolder
    // Process ALL batches regardless of location - they might have been moved or split
    const allBatches = [];
    
    // Search in Batches folder (primary location)
    if (CONFIG.FOLDERS.BATCHES) {
      try {
        const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
        const batches = batchesFolder.getFolders();
        while (batches.hasNext()) {
          const batch = batches.next();
          allBatches.push({
            folder: batch,
            name: batch.getName(),
            folderId: batch.getId(),
            dateCreated: batch.getDateCreated(),
            location: 'Batches'
          });
        }
      } catch (e) {
        Logger.log('⚠️ Error accessing Batches folder: ' + e);
      }
    }
    
    // ALSO search in Completed subfolder (batches might have been moved there)
    if (CONFIG.FOLDERS.COMPLETED) {
      try {
        const completedFolder = DriveApp.getFolderById(CONFIG.FOLDERS.COMPLETED);
        const completedBatches = completedFolder.getFolders();
        while (completedBatches.hasNext()) {
          const batch = completedBatches.next();
          allBatches.push({
            folder: batch,
            name: batch.getName(),
            folderId: batch.getId(),
            dateCreated: batch.getDateCreated(),
            location: 'Completed'
          });
        }
      } catch (e) {
        Logger.log('⚠️ Error accessing Completed folder: ' + e);
      }
    }
    
    if (allBatches.length === 0) {
      Logger.log('⚠️ No batches found in either location');
      return;
    }
    
    Logger.log(`Found ${allBatches.length} batches across all locations`);
    
    let processedCount = 0;
    let stalledCount = 0;
    
    // Process all batches from both locations
    for (const batchInfo of allBatches) {
      const batch = batchInfo.folder;
      const batchName = batchInfo.name;
      const batchFolderId = batchInfo.folderId;
      const location = batchInfo.location;
      const created = batchInfo.dateCreated;
      const now = new Date();
      const hoursSinceCreation = (now - created) / (1000 * 60 * 60);
      
      // Check if batch has generated images and count total prompts
      let hasGeneratedImages = false;
      let generatedImageCount = 0;
      let totalPromptFolders = 0;
      let promptCount = 0;
      const promptFolders = batch.getFolders();
      
      while (promptFolders.hasNext()) {
        const promptFolder = promptFolders.next();
        totalPromptFolders++;
        
        const files = promptFolder.getFiles();
        let hasPrompt = false;
        
        while (files.hasNext()) {
          const file = files.next();
          const fileName = file.getName();
          
          if (fileName === 'prompt.txt') {
            hasPrompt = true;
            promptCount++;
          } else if (fileName === 'generated.jpg') {
            hasGeneratedImages = true;
            generatedImageCount++;
            break;
          }
        }
      }
      
      // Check if manuscript already exists (check for .md, .pdf, or Google Doc)
      let manuscriptExists = false;
      if (CONFIG.FOLDERS.MANUSCRIPTS) {
        try {
          const manuscriptsFolder = DriveApp.getFolderById(CONFIG.FOLDERS.MANUSCRIPTS);
          
          // Check for markdown file
          const mdFiles = manuscriptsFolder.getFilesByName(`manuscript_${batchName}.md`);
          if (mdFiles.hasNext()) {
            manuscriptExists = true;
          }
          
          // Check for PDF file
          if (!manuscriptExists) {
            const pdfFiles = manuscriptsFolder.getFilesByName(`manuscript_${batchName}.pdf`);
            if (pdfFiles.hasNext()) {
              manuscriptExists = true;
            }
          }
          
          // Check for Google Doc
          if (!manuscriptExists) {
            const allFiles = manuscriptsFolder.getFiles();
            while (allFiles.hasNext()) {
              const file = allFiles.next();
              const fileName = file.getName();
              if (fileName === `manuscript_${batchName}` || fileName.startsWith(`manuscript_${batchName}`)) {
                if (file.getMimeType() === 'application/vnd.google-apps.document') {
                  manuscriptExists = true;
                  break;
                }
              }
            }
          }
        } catch (e) {
          // Folder might not exist, that's okay
        }
      }
      
      // Auto-compile manuscript if batch is ready (ONLY if ALL images are ready)
      const allImagesReady = totalPromptFolders > 0 && generatedImageCount === totalPromptFolders;
      
      if (allImagesReady && !manuscriptExists) {
        Logger.log(`✅ Auto-compiling manuscript for batch: ${batchName} (from ${location}, ${generatedImageCount}/${totalPromptFolders} images - 100% complete)`);
        try {
          compileManuscript(batchName, batchFolderId);
          processedCount++;
          Logger.log(`✅ Successfully compiled manuscript for ${batchName}`);
        } catch (e) {
          Logger.log(`❌ Error compiling manuscript for ${batchName}: ${e}`);
        }
      } else if (hasGeneratedImages && !manuscriptExists) {
        Logger.log(`⏳ Batch ${batchName} (from ${location}): ${generatedImageCount}/${totalPromptFolders} images ready - waiting for all images before compiling`);
      }
      
      // Also check if batch has prompts but no images - trigger generation automatically
      if (promptCount > 0 && generatedImageCount === 0 && !manuscriptExists) {
        Logger.log(`🚀 Batch ${batchName} (from ${location}) has ${promptCount} prompts but no images - triggering generation`);
        try {
          // Trigger image generation for this batch
          triggerImageGenerationForWaitingBatch(batchName, batchFolderId);
        } catch (e) {
          Logger.log(`❌ Error triggering generation for ${batchName}: ${e}`);
        }
      }
      
      // Check for stalled batches (older than 2 hours without completion)
      if (hoursSinceCreation > 2 && !manuscriptExists) {
        Logger.log(`⚠️ Warning: Batch ${batchName} (from ${location}) has been processing for ${hoursSinceCreation.toFixed(1)} hours`);
        logToTrackingSheet({
          batchId: batchName,
          status: 'STALLED',
          hoursSinceCreation: hoursSinceCreation,
          timestamp: new Date()
        });
        stalledCount++;
      }
    }
    
    if (processedCount > 0) {
      Logger.log(`✅ Auto-processed ${processedCount} batch(es)`);
    }
    if (stalledCount > 0) {
      Logger.log(`⚠️ Found ${stalledCount} stalled batch(es)`);
    }
  } catch (error) {
    Logger.log('Error in checkBatchCompletion: ' + error);
  }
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
 * Sends email notification
 */
function sendNotification(subject, body) {
  if (!CONFIG.NOTIFICATION_EMAIL) return;
  
  try {
    MailApp.sendEmail({
      to: CONFIG.NOTIFICATION_EMAIL,
      subject: `[E-Book Pipeline] ${subject}`,
      body: body
    });
  } catch (error) {
    Logger.log('Error sending notification: ' + error);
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

\n---\n

## Page 2

![Test Image 2](https://via.placeholder.com/800x600)

**Prompt:** A serene forest landscape.
  `;
  
  generateEbook('test_batch', testManuscript, 'test');
}

/**
 * Creates the required folder structure in Google Drive
 */
function createFolderStructure() {
  try {
    const rootFolder = DriveApp.getRootFolder();
    
    // Create main pipeline folder
    let pipelineFolder;
    const existingFolders = rootFolder.getFoldersByName('E-Book Pipeline');
    if (existingFolders.hasNext()) {
      pipelineFolder = existingFolders.next();
      Logger.log('E-Book Pipeline folder already exists');
    } else {
      pipelineFolder = rootFolder.createFolder('E-Book Pipeline');
      Logger.log('Created E-Book Pipeline folder');
    }
    
    // Create subfolders
    const folderNames = {
      'Uploads': 'UPLOADS',
      'Processing': 'PROCESSING',
      'Manuscripts': 'MANUSCRIPTS',
      'E-Books': 'EBOOKS'
    };
    
    const createdFolders = {};
    
    Object.keys(folderNames).forEach(folderName => {
      const existing = pipelineFolder.getFoldersByName(folderName);
      if (existing.hasNext()) {
        createdFolders[folderNames[folderName]] = existing.next().getId();
        Logger.log(`${folderName} folder already exists: ${createdFolders[folderNames[folderName]]}`);
      } else {
        const folder = pipelineFolder.createFolder(folderName);
        createdFolders[folderNames[folderName]] = folder.getId();
        Logger.log(`Created ${folderName} folder: ${folder.getId()}`);
      }
    });
    
    // Create Processing subfolders
    const processingFolder = DriveApp.getFolderById(createdFolders.PROCESSING);
    
    // Batches folder
    const batchesExisting = processingFolder.getFoldersByName('Batches');
    if (batchesExisting.hasNext()) {
      createdFolders.BATCHES = batchesExisting.next().getId();
      Logger.log('Batches folder already exists');
    } else {
      const batchesFolder = processingFolder.createFolder('Batches');
      createdFolders.BATCHES = batchesFolder.getId();
      Logger.log(`Created Batches folder: ${batchesFolder.getId()}`);
    }
    
    // Completed folder
    const completedExisting = processingFolder.getFoldersByName('Completed');
    if (completedExisting.hasNext()) {
      createdFolders.COMPLETED = completedExisting.next().getId();
      Logger.log('Completed folder already exists');
    } else {
      const completedFolder = processingFolder.createFolder('Completed');
      createdFolders.COMPLETED = completedFolder.getId();
      Logger.log(`Created Completed folder: ${completedFolder.getId()}`);
    }
    
    // Update CONFIG
    CONFIG.FOLDERS.UPLOADS = createdFolders.UPLOADS;
    CONFIG.FOLDERS.PROCESSING = createdFolders.PROCESSING;
    CONFIG.FOLDERS.BATCHES = createdFolders.BATCHES;
    CONFIG.FOLDERS.COMPLETED = createdFolders.COMPLETED;
    CONFIG.FOLDERS.MANUSCRIPTS = createdFolders.MANUSCRIPTS;
    CONFIG.FOLDERS.EBOOKS = createdFolders.EBOOKS;
    
    Logger.log('');
    Logger.log('=== Folder Structure Created ===');
    Logger.log('Folder IDs saved to CONFIG.FOLDERS');
    Logger.log('');
    Logger.log('Folder IDs:');
    Object.keys(createdFolders).forEach(key => {
      Logger.log(`  ${key}: ${createdFolders[key]}`);
    });
    
    return createdFolders;
  } catch (error) {
    Logger.log('Error creating folder structure: ' + error);
    throw error;
  }
}

/**
 * Creates a tracking spreadsheet for monitoring
 */
function createTrackingSheet() {
  try {
    // Check if tracking sheet already exists
    if (CONFIG.TRACKING_SHEET_ID) {
      try {
        const existingSheet = SpreadsheetApp.openById(CONFIG.TRACKING_SHEET_ID);
        Logger.log('Tracking sheet already exists: ' + existingSheet.getUrl());
        return CONFIG.TRACKING_SHEET_ID;
      } catch (error) {
        Logger.log('Invalid tracking sheet ID, creating new one...');
      }
    }
    
    // Create new spreadsheet
    const ss = SpreadsheetApp.create('E-Book Pipeline - Tracking');
    const sheet = ss.getActiveSheet();
    
    // Set up headers
    sheet.getRange('A1:E1').setValues([[
      'Batch ID',
      'Status',
      'Timestamp',
      'Details',
      'Actions'
    ]]);
    
    // Format headers
    const headerRange = sheet.getRange('A1:E1');
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#4285f4');
    headerRange.setFontColor('#ffffff');
    headerRange.setHorizontalAlignment('center');
    
    // Set column widths
    sheet.setColumnWidth(1, 200); // Batch ID
    sheet.setColumnWidth(2, 150); // Status
    sheet.setColumnWidth(3, 180); // Timestamp
    sheet.setColumnWidth(4, 400); // Details
    sheet.setColumnWidth(5, 100); // Actions
    
    // Freeze header row
    sheet.setFrozenRows(1);
    
    // Add some formatting
    sheet.getRange('A2:E1000').setVerticalAlignment('top');
    sheet.getRange('A2:A1000').setFontFamily('Courier New');
    
    // Update CONFIG
    CONFIG.TRACKING_SHEET_ID = ss.getId();
    
    Logger.log('✅ Tracking sheet created: ' + ss.getUrl());
    Logger.log('Sheet ID: ' + ss.getId());
    
    return ss.getId();
  } catch (error) {
    Logger.log('❌ Error creating tracking sheet: ' + error);
    throw error;
  }
}

/**
 * Initialize the pipeline (run once)
 */
function initializePipeline() {
  Logger.log('Initializing E-Book Pipeline...');
  Logger.log('');
  
  // Create folder structure
  try {
    const folders = createFolderStructure();
    Logger.log('✅ Folder structure created successfully');
  } catch (error) {
    Logger.log('❌ Error creating folders: ' + error);
    Logger.log('Please create folders manually and update CONFIG.FOLDERS');
  }
  
  Logger.log('');
  
  // Create tracking sheet
  try {
    const sheetId = createTrackingSheet();
    Logger.log('✅ Tracking sheet created successfully');
    Logger.log('Tracking Sheet URL: https://docs.google.com/spreadsheets/d/' + sheetId);
  } catch (error) {
    Logger.log('❌ Error creating tracking sheet: ' + error);
    Logger.log('You can create one manually and set CONFIG.TRACKING_SHEET_ID');
  }
  
  Logger.log('');
  
  // Set up triggers
  try {
    setupTriggers();
    Logger.log('✅ Triggers set up successfully');
  } catch (error) {
    Logger.log('❌ Error setting up triggers: ' + error);
  }
  
  Logger.log('');
  Logger.log('=== Pipeline Initialization Complete ===');
  Logger.log('');
  Logger.log('✅ All systems ready!');
  Logger.log('');
  Logger.log('Next steps:');
  Logger.log('1. Upload images to the Uploads folder');
  Logger.log('2. Wait 5 minutes (or run checkForNewUploads() manually)');
  Logger.log('3. Check the E-Books folder for your PDF!');
  Logger.log('');
  Logger.log('Monitor progress in the tracking sheet.');
}

/**
 * Get folder IDs helper
 */
function getFolderIds() {
  Logger.log('Current folder IDs in CONFIG:');
  Object.keys(CONFIG.FOLDERS).forEach(key => {
    Logger.log(`  ${key}: ${CONFIG.FOLDERS[key]}`);
  });
}

/**
 * Request authorization - run this to authorize Drive access
 * This will prompt for permissions needed by the uploader
 */
function requestAuthorization() {
  try {
    // Try to access Drive - this will trigger authorization
    const rootFolder = DriveApp.getRootFolder();
    const folders = rootFolder.getFolders();
    
    Logger.log('✅ Authorization successful!');
    Logger.log('You can now use the batch uploader.');
    Logger.log('');
    Logger.log('The uploader is ready at your deployment URL.');
    
    return 'Authorization granted! Batch uploader is ready to use.';
  } catch (error) {
    Logger.log('❌ Authorization error: ' + error);
    throw error;
  }
}

/**
 * Triggers image generation for a waiting batch (simpler version for checkBatchCompletion)
 * This function is called automatically when batches have prompts but no images
 */
function triggerImageGenerationForWaitingBatch(batchName, batchFolderId) {
  if (!batchFolderId) {
    Logger.log(`   ❌ Error: batchFolderId is undefined for ${batchName}`);
    return;
  }
  
  let batchFolder;
  try {
    batchFolder = DriveApp.getFolderById(batchFolderId);
  } catch (e) {
    Logger.log(`   ❌ Error accessing batch folder: ${e}`);
    return;
  }
  
  const promptsToGenerate = [];
  const promptFolders = batchFolder.getFolders();
  
  // Find all prompts that need image generation (have prompt.txt but no generated.jpg)
  while (promptFolders.hasNext()) {
    const pf = promptFolders.next();
    const files = pf.getFiles();
    let hasPrompt = false;
    let hasGeneratedImage = false;
    let promptText = '';
    
    while (files.hasNext()) {
      const file = files.next();
      const fileName = file.getName();
      
      if (fileName === 'prompt.txt') {
        hasPrompt = true;
        promptText = file.getBlob().getDataAsString();
      } else if (fileName === 'generated.jpg') {
        hasGeneratedImage = true;
        break;
      }
    }
    
    if (hasPrompt && !hasGeneratedImage && promptText) {
      promptsToGenerate.push({
        promptFolderId: pf.getId(),
        promptFolderName: pf.getName(),
        extractedPrompt: promptText,
        success: true
      });
    }
  }
  
  if (promptsToGenerate.length === 0) {
    Logger.log(`   ℹ️  No prompts found for generation in ${batchName}`);
    return;
  }
  
  Logger.log(`   🚀 Triggering generation for ${promptsToGenerate.length} prompt(s) in ${batchName}...`);
  
  // Trigger batch generation for these prompts
  triggerBatchGeneration(batchName, batchFolderId, promptsToGenerate);
}
