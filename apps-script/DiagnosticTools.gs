/**
 * =============================================================================
 * 🔍 DIAGNOSTIC TOOLS
 * =============================================================================
 * 
 * Tools to diagnose and fix issues with the E-Book Pipeline
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

/**
 * Comprehensive folder structure diagnostic
 * Scans all batches and reports their status
 */
function diagnoseAllBatches() {
  Logger.log('🔍 DIAGNOSTIC: Scanning all batches...\n');
  
  // First, find the root E-Book Pipeline folder by searching
  Logger.log('🔍 Searching for E-Book Pipeline root folder...');
  const rootFolder = findEBookPipelineRoot();
  
  if (!rootFolder) {
    Logger.log('❌ Could not find E-Book Pipeline root folder!');
    Logger.log('   Make sure the folder exists in your Drive.');
    return;
  }
  
  Logger.log(`✅ Found root folder: ${rootFolder.getName()} (${rootFolder.getId()})\n`);
  
  // Find Batches and Completed folders dynamically
  const folders = findFoldersByName();
  
  if (!folders) {
    Logger.log('❌ Could not find folder structure!');
    return;
  }
  
  Logger.log('📁 Folder structure:');
  Logger.log(`   Root: ${folders.ROOT || 'NOT FOUND'}`);
  Logger.log(`   Batches: ${folders.BATCHES || 'NOT FOUND'}`);
  Logger.log(`   Completed: ${folders.COMPLETED || 'NOT FOUND'}`);
  Logger.log(`   Manuscripts: ${folders.MANUSCRIPTS || 'NOT FOUND'}\n`);
  
  const allBatches = [];
  
  // Scan Batches folder
  if (folders.BATCHES) {
    try {
      Logger.log(`📂 Scanning Batches folder (${folders.BATCHES})...`);
      const batchesFolder = DriveApp.getFolderById(folders.BATCHES);
      const batches = batchesFolder.getFolders();
      let batchCount = 0;
      while (batches.hasNext()) {
        const batch = batches.next();
        allBatches.push({
          name: batch.getName(),
          folderId: batch.getId(),
          location: 'Batches',
          dateCreated: batch.getDateCreated()
        });
        batchCount++;
      }
      Logger.log(`   ✅ Found ${batchCount} batch(es) in Batches folder`);
    } catch (e) {
      Logger.log(`   ⚠️  Error accessing Batches folder: ${e}`);
    }
  } else {
    Logger.log('   ⚠️  Batches folder not found in config');
  }
  
  // Scan Completed folder
  if (folders.COMPLETED) {
    try {
      Logger.log(`📂 Scanning Completed folder (${folders.COMPLETED})...`);
      const completedFolder = DriveApp.getFolderById(folders.COMPLETED);
      const batches = completedFolder.getFolders();
      let batchCount = 0;
      while (batches.hasNext()) {
        const batch = batches.next();
        allBatches.push({
          name: batch.getName(),
          folderId: batch.getId(),
          location: 'Completed',
          dateCreated: batch.getDateCreated()
        });
        batchCount++;
      }
      Logger.log(`   ✅ Found ${batchCount} batch(es) in Completed folder`);
    } catch (e) {
      Logger.log(`   ⚠️  Error accessing Completed folder: ${e}`);
    }
  } else {
    Logger.log('   ⚠️  Completed folder not found in config');
  }
  
  // Also search for batch folders directly in root if not found in expected locations
  if (allBatches.length === 0) {
    Logger.log('\n🔍 No batches found in expected locations. Searching root folder...');
    try {
      const root = DriveApp.getFolderById(folders.ROOT);
      const allFolders = root.getFolders();
      while (allFolders.hasNext()) {
        const folder = allFolders.next();
        const folderName = folder.getName();
        // Check if it looks like a batch folder
        if (folderName.startsWith('batch_')) {
          allBatches.push({
            name: folderName,
            folderId: folder.getId(),
            location: 'Root',
            dateCreated: folder.getDateCreated()
          });
        }
      }
      if (allBatches.length > 0) {
        Logger.log(`   ✅ Found ${allBatches.length} batch(es) in root folder`);
      }
    } catch (e) {
      Logger.log(`   ⚠️  Error searching root: ${e}`);
    }
  }
  
  Logger.log(`📦 Found ${allBatches.length} total batches\n`);
  
  // Analyze each batch
  allBatches.forEach((batch, index) => {
    Logger.log(`\n[${index + 1}/${allBatches.length}] ${batch.name} (${batch.location})`);
    Logger.log(`   Created: ${batch.dateCreated}`);
    
    try {
      const batchFolder = DriveApp.getFolderById(batch.folderId);
      const promptFolders = batchFolder.getFolders();
      
      let totalFolders = 0;
      let foldersWithReference = 0;
      let foldersWithPrompt = 0;
      let foldersWithImage = 0;
      let foldersWithError = 0;
      let foldersComplete = 0;
      
      const folderDetails = [];
      
      while (promptFolders.hasNext()) {
        const pf = promptFolders.next();
        totalFolders++;
        
        const files = pf.getFiles();
        const fileList = [];
        let hasReference = false;
        let hasPrompt = false;
        let hasImage = false;
        let hasError = false;
        
        while (files.hasNext()) {
          const file = files.next();
          const fileName = file.getName();
          fileList.push(fileName);
          
          if (fileName.startsWith('reference_') || fileName.match(/\.(png|jpg|jpeg)$/i)) {
            hasReference = true;
          }
          if (fileName === 'prompt.txt') {
            hasPrompt = true;
          }
          if (fileName === 'generated.jpg') {
            hasImage = true;
          }
          if (fileName === 'error.txt') {
            hasError = true;
          }
        }
        
        if (hasReference) foldersWithReference++;
        if (hasPrompt) foldersWithPrompt++;
        if (hasImage) foldersWithImage++;
        if (hasError) foldersWithError++;
        if (hasPrompt && hasImage) foldersComplete++;
        
        folderDetails.push({
          name: pf.getName(),
          files: fileList,
          hasReference,
          hasPrompt,
          hasImage,
          hasError,
          complete: hasPrompt && hasImage
        });
      }
      
      Logger.log(`   📁 Prompt folders: ${totalFolders}`);
      Logger.log(`   📸 With reference images: ${foldersWithReference}`);
      Logger.log(`   📝 With prompts: ${foldersWithPrompt}`);
      Logger.log(`   🖼️  With generated images: ${foldersWithImage}`);
      Logger.log(`   ❌ With errors: ${foldersWithError}`);
      Logger.log(`   ✅ Complete (prompt + image): ${foldersComplete}`);
      
      // Check manuscript status
      let manuscriptStatus = '❌ NOT FOUND';
      if (folders.MANUSCRIPTS) {
        try {
          const manuscriptsFolder = DriveApp.getFolderById(folders.MANUSCRIPTS);
          
          // Check for .md
          const mdFiles = manuscriptsFolder.getFilesByName(`manuscript_${batch.name}.md`);
          if (mdFiles.hasNext()) {
            manuscriptStatus = '✅ Markdown (.md)';
          }
          
          // Check for .pdf
          if (manuscriptStatus === '❌ NOT FOUND') {
            const pdfFiles = manuscriptsFolder.getFilesByName(`manuscript_${batch.name}.pdf`);
            if (pdfFiles.hasNext()) {
              manuscriptStatus = '✅ PDF (.pdf)';
            }
          }
          
          // Check for Google Doc
          if (manuscriptStatus === '❌ NOT FOUND') {
            const allFiles = manuscriptsFolder.getFiles();
            while (allFiles.hasNext()) {
              const file = allFiles.next();
              const fileName = file.getName();
              if (fileName === `manuscript_${batch.name}` || fileName.startsWith(`manuscript_${batch.name}`)) {
                if (file.getMimeType() === 'application/vnd.google-apps.document') {
                  manuscriptStatus = '✅ Google Doc';
                  break;
                }
              }
            }
          }
        } catch (e) {
          manuscriptStatus = `⚠️  Error checking: ${e}`;
        }
      }
      
      Logger.log(`   📄 Manuscript: ${manuscriptStatus}`);
      
      // Determine batch status
      let batchStatus = '';
      if (foldersComplete === totalFolders && totalFolders > 0) {
        if (manuscriptStatus.includes('✅')) {
          batchStatus = '✅ COMPLETE (ready for e-book)';
        } else {
          batchStatus = '⏳ READY (needs manuscript)';
        }
      } else if (foldersWithPrompt > 0 && foldersWithImage === 0) {
        batchStatus = '⏸️  WAITING (needs image generation)';
      } else if (foldersWithReference > 0 && foldersWithPrompt === 0) {
        batchStatus = '🔍 WAITING (needs prompt extraction)';
      } else if (foldersWithImage > 0 && foldersWithImage < totalFolders) {
        batchStatus = `⏳ INCOMPLETE (${foldersWithImage}/${totalFolders} images)`;
      } else {
        batchStatus = '❓ UNKNOWN STATUS';
      }
      
      Logger.log(`   📊 Status: ${batchStatus}`);
      
      // Show problematic folders
      const problematicFolders = folderDetails.filter(f => !f.complete && (f.hasPrompt || f.hasReference));
      if (problematicFolders.length > 0 && problematicFolders.length <= 5) {
        Logger.log(`   ⚠️  Problematic folders:`);
        problematicFolders.forEach(f => {
          Logger.log(`      - ${f.name}: ref=${f.hasReference}, prompt=${f.hasPrompt}, image=${f.hasImage}, error=${f.hasError}`);
          if (f.files.length > 0) {
            Logger.log(`        Files: ${f.files.join(', ')}`);
          }
        });
      }
      
    } catch (e) {
      Logger.log(`   ❌ Error analyzing batch: ${e}`);
    }
  });
  
  Logger.log('\n\n✅ Diagnostic complete!');
  Logger.log('💡 Run completePipelineFromScratch() to process all batches.');
}

/**
 * Fix missing manuscripts for batches that are ready
 */
function fixMissingManuscripts() {
  Logger.log('🔧 FIXING: Missing manuscripts for ready batches...\n');
  
  // Find folders by searching Drive directly
  const folders = findFoldersByName();
  
  if (!folders) {
    Logger.log('❌ Could not find E-Book Pipeline folder structure!');
    return;
  }
  
  const allBatches = [];
  
  // Collect all batches from Batches folder
  if (folders.BATCHES) {
    try {
      const batchesFolder = DriveApp.getFolderById(folders.BATCHES);
      const batches = batchesFolder.getFolders();
      while (batches.hasNext()) {
        const batch = batches.next();
        allBatches.push({
          name: batch.getName(),
          folderId: batch.getId(),
          location: 'Batches'
        });
      }
    } catch (e) {
      Logger.log(`⚠️  Error accessing Batches folder: ${e}`);
    }
  }
  
  // Collect all batches from Completed folder
  if (folders.COMPLETED) {
    try {
      const completedFolder = DriveApp.getFolderById(folders.COMPLETED);
      const batches = completedFolder.getFolders();
      while (batches.hasNext()) {
        const batch = batches.next();
        allBatches.push({
          name: batch.getName(),
          folderId: batch.getId(),
          location: 'Completed'
        });
      }
    } catch (e) {
      Logger.log(`⚠️  Error accessing Completed folder: ${e}`);
    }
  }
  
  // Also search root folder if no batches found
  if (allBatches.length === 0 && folders.ROOT) {
    try {
      const rootFolder = DriveApp.getFolderById(folders.ROOT);
      const allFolders = rootFolder.getFolders();
      while (allFolders.hasNext()) {
        const folder = allFolders.next();
        const folderName = folder.getName();
        if (folderName.startsWith('batch_')) {
          allBatches.push({
            name: folderName,
            folderId: folder.getId(),
            location: 'Root'
          });
        }
      }
    } catch (e) {
      Logger.log(`⚠️  Error searching root: ${e}`);
    }
  }
  
  let fixedCount = 0;
  
  allBatches.forEach((batch, index) => {
    Logger.log(`\n[${index + 1}/${allBatches.length}] Checking ${batch.name}...`);
    
    // Check if manuscript exists
    let manuscriptExists = false;
    if (folders.MANUSCRIPTS) {
      try {
        const manuscriptsFolder = DriveApp.getFolderById(folders.MANUSCRIPTS);
        
        const mdFiles = manuscriptsFolder.getFilesByName(`manuscript_${batch.name}.md`);
        if (mdFiles.hasNext()) manuscriptExists = true;
        
        if (!manuscriptExists) {
          const pdfFiles = manuscriptsFolder.getFilesByName(`manuscript_${batch.name}.pdf`);
          if (pdfFiles.hasNext()) manuscriptExists = true;
        }
        
        if (!manuscriptExists) {
          const allFiles = manuscriptsFolder.getFiles();
          while (allFiles.hasNext()) {
            const file = allFiles.next();
            const fileName = file.getName();
            if (fileName === `manuscript_${batch.name}` || fileName.startsWith(`manuscript_${batch.name}`)) {
              if (file.getMimeType() === 'application/vnd.google-apps.document') {
                manuscriptExists = true;
                break;
              }
            }
          }
        }
      } catch (e) {
        Logger.log(`   ⚠️  Error checking manuscript: ${e}`);
      }
    }
    
    if (manuscriptExists) {
      Logger.log(`   ✅ Manuscript already exists`);
      return;
    }
    
    // Check if batch is ready (all prompts have images)
    try {
      const batchFolder = DriveApp.getFolderById(batch.folderId);
      const promptFolders = batchFolder.getFolders();
      
      let totalFolders = 0;
      let completeFolders = 0;
      
      while (promptFolders.hasNext()) {
        const pf = promptFolders.next();
        totalFolders++;
        
        const files = pf.getFiles();
        let hasPrompt = false;
        let hasImage = false;
        
        while (files.hasNext()) {
          const file = files.next();
          if (file.getName() === 'prompt.txt') hasPrompt = true;
          if (file.getName() === 'generated.jpg') hasImage = true;
        }
        
        if (hasPrompt && hasImage) completeFolders++;
      }
      
      if (completeFolders === totalFolders && totalFolders > 0) {
        Logger.log(`   ✅ Batch is ready (${completeFolders}/${totalFolders} complete) - compiling manuscript...`);
        try {
          compileManuscript(batch.name, batch.folderId);
          fixedCount++;
          Logger.log(`   ✅ Manuscript compiled!`);
        } catch (e) {
          Logger.log(`   ❌ Error compiling manuscript: ${e}`);
        }
      } else {
        Logger.log(`   ⏳ Batch not ready (${completeFolders}/${totalFolders} complete)`);
      }
    } catch (e) {
      Logger.log(`   ❌ Error checking batch: ${e}`);
    }
  });
  
  Logger.log(`\n\n✅ Fixed ${fixedCount} missing manuscript(s)!`);
}
