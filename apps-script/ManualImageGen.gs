/**
 * Manually trigger image generation for batch_2026-01-28_021012
 * Run this to send the prompts to Gemini for image generation
 */
function manuallyTriggerImageGeneration() {
  const batchId = 'batch_2026-01-28_021012';
  const batchFolderId = '1RqL3Yw-aPSLKBKhTxE0kVZ9zYCMTxUVm'; // Update this with your actual batch folder ID
  
  // The 2 successful prompts
  const prompts = [
    {
      promptFolderId: "1I3jL0m7NBOjh0SjzxkwewmldCzl-ja7Q",
      promptFolderName: "prompt_003",
      extractedPrompt: "Two young adult women, 20s-30s, one with a tan skin tone and curvy build on the left, and the other with a darker brown skin tone and slender build on the right. The woman on the left wears a deep burgundy full-length body-hugging evening gown with thin spaghetti straps, a deep V-neckline, and ruched detailing on the back, made of a smooth stretch-knit fabric, paired with large intricate gold-toned dangle earrings and a delicate silver bracelet. The woman on the right wears a plain black full-length form-fitting spaghetti strap evening gown made of a similar smooth stretch-knit fabric, complemented by multiple gold-toned rings on her right hand. Both feature full glam makeup with defined brows, winged eyeliner, and nude lips. The woman on the left's long dark brown hair with caramel highlights is styled in a half-up, half-down cascading wave with laid baby hairs, while the woman on the right has long, straight dark brown hair parted down the middle. They are captured leaning close to each other, heads tilted slightly back, with puckered lips in a playful, affectionate kissing gesture, exuding a confident and celebratory mood. The scene is an indoor party space with a prominent organic balloon arch in shades of red, burgundy, and black, adorned with red ribbons, a partially visible neon 'Birthday' sign, and a background detail of a red velvet-draped table with a white frosted cake. The image is captured with a raw iPhone aesthetic, high-resolution mobile photography, and warm, inviting artificial lighting, in a vertical composition.",
      success: true
    },
    {
      promptFolderId: "1wm-BE7qTni65GE2mgeJsBZ8NWp3WJeCw",
      promptFolderName: "prompt_002",
      extractedPrompt: "A confident, beautiful female in her late 20s with an olive skin tone and slender yet curvy physique, sitting comfortably. She wears a triangle bikini top with a distinct brown, beige, and black abstract wave-like pattern, paired with solid dark brown, tie-side Brazilian style bikini bottoms. Accessories include small stud earrings, subtle belly button piercing, dark oval sunglasses pushed up onto her head, and a light blue wristband on her left wrist. Her feet are bare with a classic French tip pedicure. Her long, dark brown hair with subtle lighter highlights is styled in loose, natural waves, cascading over her shoulders. Her makeup is natural and radiant, featuring defined brows, subtle eyeliner, and a light, glossy lip. She is posed relaxed on a white cushioned outdoor sofa with a beige throw pillow, her left arm resting on the cushion, right hand gently touching her wavy hair, with her legs crossed and slightly bent. Her gaze is soft and direct at the camera, conveying a confident and serene attitude. The setting is an outdoor luxury resort or hotel by a pool, with palm trees and modern architecture visible in the background, bathed in warm, golden hour sunlight creating soft shadows. The photography style is a high-resolution, candid \"raw iPhone aesthetic\" with natural lighting and a slightly warm color grade.",
      success: true
    }
  ];
  
  Logger.log(`Manually triggering image generation for ${prompts.length} prompts`);
  
  const payload = {
    batchId: batchId,
    batchFolderId: batchFolderId,
    prompts: prompts,
    callbackUrl: null
  };
  
  Logger.log('Sending payload to batch-coordinator...');
  Logger.log(JSON.stringify(payload, null, 2));
  
  const options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  
  try {
    const response = UrlFetchApp.fetch(CONFIG.GCP.BATCH_COORDINATOR_URL, options);
    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();
    
    Logger.log(`Response code: ${responseCode}`);
    Logger.log(`Response: ${responseText}`);
    
    if (responseCode === 200) {
      const result = JSON.parse(responseText);
      Logger.log('✅ Image generation started!');
      Logger.log(`Generated ${result.generatedCount || 0} images`);
      
      // Download images from GCS and save to Drive folders
      if (result.status === 'success' && result.results) {
        Logger.log('Downloading images to Drive folders...');
        try {
          handleBatchGenerationComplete({
            batchId: batchId,
            batchFolderId: batchFolderId,
            results: result.results
          });
          Logger.log('✅ Images downloaded to Drive!');
        } catch (e) {
          Logger.log(`⚠️  Error in handleBatchGenerationComplete: ${e}`);
          Logger.log('   Images may have been downloaded. Run completePipelineFromScratch() to continue.');
        }
      }
      
      return result;
    } else {
      Logger.log('❌ Error: ' + responseText);
      return { error: responseText };
    }
  } catch (error) {
    Logger.log('❌ Exception: ' + error.toString());
    return { error: error.toString() };
  }
}

/**
 * Download already-generated images from GCS to Drive folders
 * Use this if images were generated but not downloaded
 */
function downloadGeneratedImagesToDrive() {
  const results = [
    {
      promptFolderId: "1I3jL0m7NBOjh0SjzxkwewmldCzl-ja7Q",
      promptFolderName: "prompt_003",
      generatedImageUrl: "https://storage.googleapis.com/eminent-century-464801-b0-ebook-pipeline/generated/batch_2026-01-28_021012/prompt_003/generated.jpg",
      success: true
    },
    {
      promptFolderId: "1wm-BE7qTni65GE2mgeJsBZ8NWp3WJeCw",
      promptFolderName: "prompt_002",
      generatedImageUrl: "https://storage.googleapis.com/eminent-century-464801-b0-ebook-pipeline/generated/batch_2026-01-28_021012/prompt_002/generated.jpg",
      success: true
    }
  ];
  
  Logger.log('Downloading ' + results.length + ' images to Drive...');
  
  results.forEach(result => {
    try {
      const promptFolder = DriveApp.getFolderById(result.promptFolderId);
      const imageBlob = UrlFetchApp.fetch(result.generatedImageUrl).getBlob();
      promptFolder.createFile(imageBlob).setName('generated.jpg');
      Logger.log('✅ Downloaded: ' + result.promptFolderName);
    } catch (error) {
      Logger.log('❌ Error downloading ' + result.promptFolderName + ': ' + error);
    }
  });
  
  Logger.log('✅ Done! Check your Drive folders now.');
}

/**
 * 🚀 CONTINUE PIPELINE - Complete the entire process from here!
 * 
 * This function:
 * 1. Downloads generated images to Drive (if needed)
 * 2. Compiles the manuscript
 * 3. Generates the e-book with Gamma
 * 
 * Run this to finish your prompt book!
 */
function continuePipeline() {
  // Load config first
  loadConfigFromProperties();
  
  const batchId = 'batch_2026-01-28_021012';
  
  // Try to find the batch folder dynamically
  let batchFolderId = '1RqL3Yw-aPSLKBKhTxE0kVZ9zYCMTxUVm';
  
  // Verify the folder exists, if not, try to find it
  try {
    const testFolder = DriveApp.getFolderById(batchFolderId);
    Logger.log('✅ Batch folder verified: ' + testFolder.getName());
  } catch (e) {
    Logger.log('⚠️ Batch folder ID invalid, searching for it...');
    // Try to find it in the Batches folder
    const batchesFolder = DriveApp.getFolderById(CONFIG.FOLDERS.BATCHES);
    const folders = batchesFolder.getFoldersByName(batchId);
    if (folders.hasNext()) {
      batchFolderId = folders.next().getId();
      Logger.log('✅ Found batch folder: ' + batchFolderId);
    } else {
      Logger.log('❌ Could not find batch folder!');
      throw new Error('Batch folder not found');
    }
  }
  
  Logger.log('🚀 Continuing pipeline for batch: ' + batchId);
  Logger.log('📁 Batch folder ID: ' + batchFolderId);
  Logger.log('');
  
  // Step 1: Download images if not already downloaded
  Logger.log('Step 1: Downloading images to Drive...');
  try {
    downloadGeneratedImagesToDrive();
    Logger.log('✅ Images downloaded');
  } catch (error) {
    Logger.log('⚠️ Image download error (may already exist): ' + error);
  }
  
  Logger.log('');
  
  // Step 2: Compile manuscript
  Logger.log('Step 2: Compiling manuscript...');
  try {
    compileManuscript(batchId, batchFolderId);
    Logger.log('✅ Manuscript compiled');
  } catch (error) {
    Logger.log('❌ Manuscript compilation error: ' + error);
    throw error;
  }
  
  Logger.log('');
  Logger.log('✅ Pipeline continuation complete!');
  Logger.log('📖 Check your Manuscripts folder for the manuscript');
  Logger.log('📚 E-book generation started - check E-Books folder when ready');
  Logger.log('⏱️ E-book generation takes a few minutes - check logs for progress');
}

/**
 * Find folders by searching Drive directly (not relying on saved IDs)
 */
function findFoldersByName() {
  Logger.log('🔍 Searching Drive for pipeline folders...');
  
  // Find main E-Book Pipeline folder
  const mainFolders = DriveApp.getFoldersByName('E-Book Pipeline');
  if (!mainFolders.hasNext()) {
    Logger.log('❌ E-Book Pipeline folder not found!');
    return null;
  }
  
  const mainFolder = mainFolders.next();
  Logger.log('✅ Found E-Book Pipeline: ' + mainFolder.getId());
  
  // Find subfolders
  const result = {
    ROOT: mainFolder.getId(),
    UPLOADS: null,
    PROCESSING: null,
    MANUSCRIPTS: null,
    EBOOKS: null,
    BATCHES: null,
    COMPLETED: null
  };
  
  const subfolders = mainFolder.getFolders();
  while (subfolders.hasNext()) {
    const sf = subfolders.next();
    const name = sf.getName();
    Logger.log('  📁 ' + name + ': ' + sf.getId());
    
    if (name === 'Uploads') result.UPLOADS = sf.getId();
    if (name === 'Processing') result.PROCESSING = sf.getId();
    if (name === 'Manuscripts') result.MANUSCRIPTS = sf.getId();
    if (name === 'E-Books') result.EBOOKS = sf.getId();
    if (name === 'Batches') result.BATCHES = sf.getId();
    if (name === 'Completed') result.COMPLETED = sf.getId();
  }
  
  // If Batches or Completed not found in root, search inside Processing folder
  if (!result.BATCHES || !result.COMPLETED) {
    if (result.PROCESSING) {
      Logger.log('🔍 Searching inside Processing folder for Batches/Completed...');
      const processingFolder = DriveApp.getFolderById(result.PROCESSING);
      const processingSubfolders = processingFolder.getFolders();
      
      while (processingSubfolders.hasNext()) {
        const sf = processingSubfolders.next();
        const name = sf.getName();
        Logger.log('  📁 Processing/' + name + ': ' + sf.getId());
        
        if (name === 'Batches' && !result.BATCHES) {
          result.BATCHES = sf.getId();
          Logger.log('  ✅ Found Batches inside Processing folder');
        }
        if (name === 'Completed' && !result.COMPLETED) {
          result.COMPLETED = sf.getId();
          Logger.log('  ✅ Found Completed inside Processing folder');
        }
      }
    }
  }
  
  Logger.log('');
  Logger.log('Found folder IDs:');
  Logger.log(JSON.stringify(result, null, 2));
  
  return result;
}

/**
 * Re-save folder IDs to script properties
 */
function fixFolderConfig() {
  const folders = findFoldersByName();
  if (!folders) {
    Logger.log('❌ Could not find folders');
    return;
  }
  
  const props = PropertiesService.getScriptProperties();
  props.setProperty('FOLDER_UPLOADS', folders.UPLOADS);
  props.setProperty('FOLDER_PROCESSING', folders.PROCESSING);
  props.setProperty('FOLDER_MANUSCRIPTS', folders.MANUSCRIPTS);
  props.setProperty('FOLDER_EBOOKS', folders.EBOOKS);
  props.setProperty('FOLDER_BATCHES', folders.BATCHES);
  props.setProperty('FOLDER_COMPLETED', folders.COMPLETED);
  
  Logger.log('');
  Logger.log('✅ Folder IDs saved to script properties!');
  Logger.log('Now run continuePipeline() again');
}

/**
 * Find the batch folder directly
 */
function findBatchFolder() {
  const folders = findFoldersByName();
  if (!folders || !folders.BATCHES) {
    Logger.log('❌ Batches folder not found');
    return null;
  }
  
  const batchesFolder = DriveApp.getFolderById(folders.BATCHES);
  const batchName = 'batch_2026-01-28_021012';
  
  Logger.log('Looking for: ' + batchName);
  
  const allBatches = batchesFolder.getFolders();
  while (allBatches.hasNext()) {
    const b = allBatches.next();
    Logger.log('  Found batch: ' + b.getName() + ' (' + b.getId() + ')');
    if (b.getName() === batchName) {
      Logger.log('✅ Match!');
      return b.getId();
    }
  }
  
  Logger.log('❌ Batch not found');
  return null;
}

/**
 * Search entire Drive for the batch folder
 */
function findBatchAnywhere() {
  const batchName = 'batch_2026-01-28_021012';
  Logger.log('🔍 Searching entire Drive for: ' + batchName);
  
  const results = DriveApp.getFoldersByName(batchName);
  
  while (results.hasNext()) {
    const folder = results.next();
    Logger.log('✅ Found: ' + folder.getName());
    Logger.log('   ID: ' + folder.getId());
    Logger.log('   Parent: ' + folder.getParents().next().getName());
    
    // List contents
    const files = folder.getFiles();
    const subfolders = folder.getFolders();
    Logger.log('   Subfolders:');
    while (subfolders.hasNext()) {
      const sf = subfolders.next();
      Logger.log('     - ' + sf.getName());
    }
  }
}

/**
 * Complete pipeline - search for batch anywhere
 */
function completePipelineFromScratch() {
  // First, auto-merge any split batches
  try {
    autoMergeSplitBatches();
  } catch (e) {
    Logger.log('Error in auto-merge: ' + e);
  }
  Logger.log('🚀 Running complete pipeline...');
  
  // Step 1: Find all folders
  const folders = findFoldersByName();
  if (!folders) {
    Logger.log('❌ Cannot find pipeline folders');
    return;
  }
  
  // Save to config
  CONFIG.FOLDERS = folders;
  
  // Save to properties for future use
  const props = PropertiesService.getScriptProperties();
  props.setProperty('FOLDER_UPLOADS', folders.UPLOADS || '');
  props.setProperty('FOLDER_PROCESSING', folders.PROCESSING || '');
  props.setProperty('FOLDER_MANUSCRIPTS', folders.MANUSCRIPTS || '');
  props.setProperty('FOLDER_EBOOKS', folders.EBOOKS || '');
  props.setProperty('FOLDER_BATCHES', folders.BATCHES || '');
  props.setProperty('FOLDER_COMPLETED', folders.COMPLETED || '');
  Logger.log('✅ Folder config saved');
  
  // Step 2: Find ALL batches in BOTH Batches folder AND Completed subfolder
  // Process ALL batches regardless of location - they might have been moved or split
  Logger.log('🔍 Searching for batches ready for processing...');
  Logger.log('   📁 Searching in: Batches folder');
  if (folders.COMPLETED) {
    Logger.log('   📁 Searching in: Completed subfolder');
  }
  
  // Collect batches from BOTH locations
  const allBatchFolders = [];
  
  // Search in Batches folder (primary location)
  if (folders.BATCHES) {
    try {
      const batchesFolder = DriveApp.getFolderById(folders.BATCHES);
      const batches = batchesFolder.getFolders();
      let batchesCount = 0;
      while (batches.hasNext()) {
        const batch = batches.next();
        allBatchFolders.push({
          folder: batch,
          name: batch.getName(),
          folderId: batch.getId(),
          dateCreated: batch.getDateCreated(),
          location: 'Batches'
        });
        batchesCount++;
      }
      if (batchesCount > 0) {
        Logger.log(`   ✅ Found ${batchesCount} batch(es) in Batches folder`);
      }
    } catch (e) {
      Logger.log(`   ⚠️ Error accessing Batches folder: ${e}`);
    }
  } else {
    Logger.log('   ⚠️ Batches folder not found in config');
  }
  
  // ALSO search in Completed subfolder (batches might have been moved there or split)
  if (folders.COMPLETED) {
    try {
      const completedFolder = DriveApp.getFolderById(folders.COMPLETED);
      const completedBatches = completedFolder.getFolders();
      let completedCount = 0;
      while (completedBatches.hasNext()) {
        const batch = completedBatches.next();
        allBatchFolders.push({
          folder: batch,
          name: batch.getName(),
          folderId: batch.getId(),
          dateCreated: batch.getDateCreated(),
          location: 'Completed'
        });
        completedCount++;
      }
      if (completedCount > 0) {
        Logger.log(`   ✅ Found ${completedCount} batch(es) in Completed subfolder`);
      }
    } catch (e) {
      Logger.log(`   ⚠️ Error accessing Completed folder: ${e}`);
    }
  } else {
    Logger.log('   ⚠️ Completed folder not found in config');
  }
  
  if (allBatchFolders.length === 0) {
    Logger.log('❌ No batches found in either location!');
    Logger.log('   Check that batches exist in either Batches folder or Completed subfolder');
    return;
  }
  
  Logger.log(`\n📦 Total batches found: ${allBatchFolders.length} (across all locations)\n`);
  
  // Sort by date created (newest first) - process newest batches first
  allBatchFolders.sort((a, b) => b.dateCreated - a.dateCreated);
  
  const readyBatches = [];
  const incompleteBatches = [];
  const failedBatches = [];
  const waitingBatches = []; // Batches with prompts but no images yet - need to trigger generation
  
  Logger.log(`📦 Checking ${allBatchFolders.length} total batches for readiness...\n`);
  
  for (const batchInfo of allBatchFolders) {
    const batchFolder = batchInfo.folder;
    const batchName = batchInfo.name;
    const batchFolderId = batchInfo.folderId;
    const location = batchInfo.location;
    
    Logger.log(`🔍 Checking batch: ${batchName} (from ${location} folder)`);
    
    // Count total prompt folders and generated images
    const promptFolders = batchFolder.getFolders();
    let totalPromptFolders = 0;
    let generatedImageCount = 0;
    let promptCount = 0;
    let errorCount = 0;
    const promptStatuses = [];
    
    while (promptFolders.hasNext()) {
      const promptFolder = promptFolders.next();
      totalPromptFolders++;
      
      const files = promptFolder.getFiles();
      let hasPrompt = false;
      let hasGeneratedImage = false;
      let hasError = false;
      
      while (files.hasNext()) {
        const file = files.next();
        const fileName = file.getName();
        
        if (fileName === 'prompt.txt') {
          hasPrompt = true;
          promptCount++;
        } else if (fileName === 'generated.jpg') {
          hasGeneratedImage = true;
          generatedImageCount++;
        } else if (fileName === 'error.txt') {
          hasError = true;
          errorCount++;
        }
      }
      
      promptStatuses.push({
        folderName: promptFolder.getName(),
        hasPrompt: hasPrompt,
        hasGeneratedImage: hasGeneratedImage,
        hasError: hasError
      });
    }
    
    // Check if manuscript already exists (check for .md, .pdf, or Google Doc)
    let manuscriptExists = false;
    if (folders.MANUSCRIPTS) {
      try {
        const manuscriptsFolder = DriveApp.getFolderById(folders.MANUSCRIPTS);
        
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
        
        // Check for Google Doc (search by name pattern)
        if (!manuscriptExists) {
          const allFiles = manuscriptsFolder.getFiles();
          while (allFiles.hasNext()) {
            const file = allFiles.next();
            const fileName = file.getName();
            // Google Docs might have the exact name or might be in a different format
            if (fileName === `manuscript_${batchName}` || fileName.startsWith(`manuscript_${batchName}`)) {
              // Check if it's a Google Doc
              if (file.getMimeType() === 'application/vnd.google-apps.document') {
                manuscriptExists = true;
                break;
              }
            }
          }
        }
      } catch (e) {
        Logger.log(`⚠️  Error checking for manuscript: ${e}`);
        // Continue processing if check fails
      }
    }
    
    if (manuscriptExists) {
      Logger.log(`⏭️  Skipping ${batchName}: Manuscript already exists`);
      continue;
    }
    
    // Check if ALL prompts have generated images (batch is 100% complete)
    const allImagesReady = totalPromptFolders > 0 && generatedImageCount === totalPromptFolders;
    
    if (allImagesReady) {
      // Batch is 100% ready!
      readyBatches.push({
        name: batchName,
        folderId: batchFolderId,
        imageCount: generatedImageCount,
        totalCount: totalPromptFolders
      });
      Logger.log(`✅ READY: ${batchName} (${generatedImageCount}/${totalPromptFolders} images complete)`);
    } else if (generatedImageCount > 0) {
      // Batch has some images but not all - incomplete
      incompleteBatches.push({
        name: batchName,
        folderId: batchFolderId,
        imageCount: generatedImageCount,
        totalCount: totalPromptFolders,
        promptCount: promptCount,
        errorCount: errorCount,
        statuses: promptStatuses
      });
      Logger.log(`⏳ INCOMPLETE: ${batchName} (${generatedImageCount}/${totalPromptFolders} images, ${errorCount} errors)`);
    } else if (errorCount > 0 && promptCount > 0) {
      // Batch has prompts but failed generations - needs retry
      failedBatches.push({
        name: batchName,
        folderId: batchFolderId,
        promptCount: promptCount,
        errorCount: errorCount,
        statuses: promptStatuses
      });
      Logger.log(`❌ FAILED: ${batchName} (${errorCount} errors, ${promptCount} prompts)`);
    } else if (promptCount > 0 && generatedImageCount === 0) {
      // Batch has prompts but no images yet - needs initial image generation
      waitingBatches.push({
        name: batchName,
        folderId: batchFolderId,
        promptCount: promptCount,
        statuses: promptStatuses
      });
      Logger.log(`⏸️  WAITING: ${batchName} (no images yet, ${promptCount} prompts extracted - will trigger generation)`);
    } else if (totalPromptFolders > 0 && promptCount === 0) {
      // Batch has reference images in prompt folders but no prompts extracted yet
      // Check if there are any reference images (PNG, JPG, etc.)
      let hasReferenceImages = false;
      const promptFoldersCheck = batchFolder.getFolders();
      while (promptFoldersCheck.hasNext()) {
        const pf = promptFoldersCheck.next();
        const files = pf.getFiles();
        while (files.hasNext()) {
          const file = files.next();
          const fileName = file.getName().toLowerCase();
          if (fileName.includes('reference') || fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
            hasReferenceImages = true;
            break;
          }
        }
        if (hasReferenceImages) break;
      }
      
      if (hasReferenceImages) {
        waitingBatches.push({
          name: batchName,
          folderId: batchFolderId,
          promptCount: 0,
          statuses: promptStatuses,
          needsPromptExtraction: true
        });
        Logger.log(`🔍 WAITING: ${batchName} (has ${totalPromptFolders} reference image folders, no prompts extracted yet - will trigger prompt extraction)`);
      } else {
        Logger.log(`⏸️  WAITING: ${batchName} (no prompts extracted yet, no reference images found)`);
      }
    } else {
      Logger.log(`⏸️  WAITING: ${batchName} (no prompts extracted yet)`);
    }
  }
  
  Logger.log(`\n📊 Summary:`);
  Logger.log(`   ✅ Ready: ${readyBatches.length}`);
  Logger.log(`   ⏳ Incomplete: ${incompleteBatches.length}`);
  Logger.log(`   ❌ Failed: ${failedBatches.length}`);
  Logger.log(`   ⏸️  Waiting (need generation): ${waitingBatches.length}`);
  
  // Step 3: Process ready batches first (100% complete)
  if (readyBatches.length > 0) {
    Logger.log(`\n📦 Processing ${readyBatches.length} READY batch(es) (100% complete)...\n`);
    
    readyBatches.forEach((batch, index) => {
      Logger.log(`\n[${index + 1}/${readyBatches.length}] Processing batch: ${batch.name}`);
      Logger.log('📝 Compiling manuscript...');
      
      try {
        compileManuscript(batch.name, batch.folderId);
        Logger.log(`✅ Batch ${batch.name} completed!`);
      } catch (e) {
        Logger.log(`❌ Error processing batch ${batch.name}: ${e}`);
      }
    });
    
    Logger.log(`\n✅ Processed ${readyBatches.length} ready batch(es)!`);
  }
  
  // Step 4: Process waiting batches
  if (waitingBatches.length > 0) {
    const batchesNeedingPrompts = waitingBatches.filter(b => b.needsPromptExtraction);
    const batchesNeedingImages = waitingBatches.filter(b => !b.needsPromptExtraction);
    
    // First, trigger prompt extraction for batches that need it
    if (batchesNeedingPrompts.length > 0) {
      Logger.log(`\n🔍 Triggering prompt extraction for ${batchesNeedingPrompts.length} batch(es)...\n`);
      
      batchesNeedingPrompts.forEach((batch, index) => {
        Logger.log(`\n[${index + 1}/${batchesNeedingPrompts.length}] Triggering prompt extraction for batch: ${batch.name}`);
        
        try {
          // Trigger Drip Ripper to extract prompts from reference images
          triggerBackendProcessing(batch.folderId, batch.name);
          Logger.log(`✅ Prompt extraction triggered for ${batch.name}`);
        } catch (e) {
          Logger.log(`❌ Error triggering prompt extraction for batch ${batch.name}: ${e}`);
        }
      });
    }
    
    // Then, trigger image generation for batches that have prompts but no images
    if (batchesNeedingImages.length > 0) {
      Logger.log(`\n🚀 Triggering image generation for ${batchesNeedingImages.length} waiting batch(es)...\n`);
      
      batchesNeedingImages.forEach((batch, index) => {
        Logger.log(`\n[${index + 1}/${batchesNeedingImages.length}] Triggering generation for batch: ${batch.name}`);
        
        try {
          // Trigger initial image generation for all prompts
          triggerImageGenerationForBatch(batch.name, batch.folderId, batch.statuses);
        } catch (e) {
          Logger.log(`❌ Error triggering generation for batch ${batch.name}: ${e}`);
        }
      });
    }
  }
  
  // Step 5: Retry failed batches (has prompts but failed generations)
  if (failedBatches.length > 0) {
    Logger.log(`\n🔄 Retrying ${failedBatches.length} failed batch(es)...\n`);
    
    failedBatches.forEach((batch, index) => {
      Logger.log(`\n[${index + 1}/${failedBatches.length}] Retrying batch: ${batch.name}`);
      
      try {
        // Re-trigger image generation for prompts that failed
        retryFailedImageGeneration(batch.name, batch.folderId, batch.statuses);
      } catch (e) {
        Logger.log(`❌ Error retrying batch ${batch.name}: ${e}`);
      }
    });
  }
  
  // Step 6: Check incomplete batches - generate missing images
  if (incompleteBatches.length > 0) {
    Logger.log(`\n⏳ ${incompleteBatches.length} incomplete batch(es) - generating missing images...\n`);
    
    incompleteBatches.forEach((batch, index) => {
      Logger.log(`\n[${index + 1}/${incompleteBatches.length}] Processing batch: ${batch.name} (${batch.imageCount}/${batch.totalCount} complete)`);
      
      // Find prompts that have prompts but no images
      const needsGeneration = batch.statuses.filter(s => s.hasPrompt && !s.hasGeneratedImage && !s.hasError);
      
      if (needsGeneration.length > 0) {
        Logger.log(`   🔄 Found ${needsGeneration.length} prompt(s) that need image generation`);
        try {
          // Get the actual prompts from the batch folder
          const batchFolder = DriveApp.getFolderById(batch.folderId);
          const promptsToGenerate = [];
          
          needsGeneration.forEach(status => {
            try {
              // Find the prompt folder by name
              const promptFolders = batchFolder.getFolders();
              while (promptFolders.hasNext()) {
                const pf = promptFolders.next();
                if (pf.getName() === status.folderName) {
                  const files = pf.getFiles();
                  while (files.hasNext()) {
                    const file = files.next();
                    if (file.getName() === 'prompt.txt') {
                      const promptText = file.getBlob().getDataAsString();
                      promptsToGenerate.push({
                        promptFolderId: pf.getId(),
                        promptFolderName: pf.getName(),
                        extractedPrompt: promptText,
                        success: true
                      });
                      break;
                    }
                  }
                  break;
                }
              }
            } catch (e) {
              Logger.log(`   ⚠️  Error reading prompt for ${status.folderName}: ${e}`);
            }
          });
          
          if (promptsToGenerate.length > 0) {
            Logger.log(`   🚀 Triggering generation for ${promptsToGenerate.length} prompt(s)...`);
            triggerBatchGeneration(batch.name, batch.folderId, promptsToGenerate);
          }
        } catch (e) {
          Logger.log(`   ❌ Error generating images: ${e}`);
        }
      } else {
        Logger.log(`   ⏸️  Waiting for remaining ${batch.totalCount - batch.imageCount} images...`);
      }
    });
  }
  
  if (readyBatches.length === 0 && failedBatches.length === 0 && incompleteBatches.length === 0 && waitingBatches.length === 0) {
    Logger.log('\nℹ️  No batches need processing at this time.');
  }
}

/**
 * Triggers image generation for a waiting batch (simpler version for checkBatchCompletion)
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
      if (file.getName() === 'prompt.txt') {
        hasPrompt = true;
        promptText = file.getBlob().getDataAsString();
      } else if (file.getName() === 'generated.jpg') {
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
  
  Logger.log(`   🚀 Triggering generation for ${promptsToGenerate.length} prompt(s)...`);
  
  // Trigger batch generation for these prompts
  triggerBatchGeneration(batchName, batchFolderId, promptsToGenerate);
}

/**
 * Triggers image generation for a batch that has prompts but no images yet
 */
function triggerImageGenerationForBatch(batchName, batchFolderId, promptStatuses) {
  Logger.log(`🚀 Triggering image generation for batch: ${batchName}`);
  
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
  
  // Find all prompts that need image generation (have prompt.txt but no generated.jpg)
  promptStatuses.forEach(status => {
    if (status.hasPrompt && !status.hasGeneratedImage) {
      // Find the prompt folder
      const promptFolders = batchFolder.getFolders();
      while (promptFolders.hasNext()) {
        const pf = promptFolders.next();
        if (pf.getName() === status.folderName) {
          // Read the prompt
          const files = pf.getFiles();
          while (files.hasNext()) {
            const file = files.next();
            if (file.getName() === 'prompt.txt') {
              const promptText = file.getBlob().getDataAsString();
              promptsToGenerate.push({
                promptFolderId: pf.getId(),
                promptFolderName: status.folderName,
                extractedPrompt: promptText,
                success: true
              });
              break;
            }
          }
          break;
        }
      }
    }
  });
  
  if (promptsToGenerate.length === 0) {
    Logger.log(`   ℹ️  No prompts found for generation in ${batchName}`);
    return;
  }
  
  Logger.log(`   🚀 Triggering generation for ${promptsToGenerate.length} prompt(s)...`);
  
  // Trigger batch generation for these prompts
  triggerBatchGeneration(batchName, batchFolderId, promptsToGenerate);
}

/**
 * Retries image generation for failed prompts in a batch
 */
function retryFailedImageGeneration(batchName, batchFolderId, promptStatuses) {
  Logger.log(`🔄 Retrying image generation for batch: ${batchName}`);
  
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
  const promptsToRetry = [];
  
  // Find prompts that need retry (have prompt.txt but no generated.jpg and no error.txt)
  promptStatuses.forEach(status => {
    if (status.hasPrompt && !status.hasGeneratedImage && !status.hasError) {
      // Find the prompt folder
      const promptFolders = batchFolder.getFolders();
      while (promptFolders.hasNext()) {
        const pf = promptFolders.next();
        if (pf.getName() === status.folderName) {
          // Read the prompt
          const files = pf.getFiles();
          while (files.hasNext()) {
            const file = files.next();
            if (file.getName() === 'prompt.txt') {
              const promptText = file.getBlob().getDataAsString();
              promptsToRetry.push({
                promptFolderId: pf.getId(),
                promptFolderName: status.folderName,
                extractedPrompt: promptText,
                success: true
              });
              break;
            }
          }
          break;
        }
      }
    }
  });
  
  if (promptsToRetry.length === 0) {
    Logger.log(`   ℹ️  No prompts need retry for ${batchName}`);
    return;
  }
  
  Logger.log(`   🔄 Retrying ${promptsToRetry.length} prompt(s)...`);
  
  // Trigger batch generation for these prompts
  triggerBatchGeneration(batchName, batchFolderId, promptsToRetry);
}
