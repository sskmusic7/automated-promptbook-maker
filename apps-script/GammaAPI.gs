/**
 * =============================================================================
 * 🎨 GAMMA API INTEGRATION MODULE
 * =============================================================================
 * 
 * Standalone module for creating e-books via Gamma API
 * Can be used independently or as part of the larger pipeline
 * 
 * Features:
 * - Document/Presentation/Social post generation
 * - Custom image URLs support
 * - PDF/PPTX export
 * - Async polling for completion
 * - Error handling and retry logic
 * 
 * @author Big Mitch / Playbook MPR
 * @version 2.0.0
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

const GAMMA_CONFIG = {
  API_KEY: PropertiesService.getScriptProperties().getProperty('GAMMA_API_KEY') || CONFIG.GAMMA.API_KEY,
  BASE_URL: 'https://public-api.gamma.app/v1.0',
  POLL_INTERVAL_MS: 5000,
  MAX_POLL_ATTEMPTS: 120,
  DEFAULT_FORMAT: 'document',
  DEFAULT_DIMENSIONS: '16x9'
};

// =============================================================================
// MAIN FUNCTIONS
// =============================================================================

/**
 * Creates an e-book from a manuscript with images
 */
function createEbookWithGamma(options) {
  const {
    content,
    title = 'Untitled E-Book',
    format = GAMMA_CONFIG.DEFAULT_FORMAT,
    dimensions = GAMMA_CONFIG.DEFAULT_DIMENSIONS,
    themeId = null,
    exportAs = 'pdf',
    textOptions = {},
    additionalInstructions = ''
  } = options;
  
  if (!content || content.trim().length === 0) {
    throw new Error('Content is required');
  }
  
  const payload = {
    inputText: content,
    textMode: 'preserve',
    format: format,
    cardSplit: 'inputTextBreaks',
    exportAs: exportAs,
    textOptions: {
      amount: textOptions.amount || 'detailed',
      tone: textOptions.tone || 'professional',
      language: textOptions.language || 'en',
      ...textOptions
    },
    imageOptions: {
      source: 'noImages'  // Images provided via document content
    },
    cardOptions: {
      dimensions: dimensions
    }
  };
  
  if (themeId) {
    payload.themeId = themeId;
  }
  
  if (additionalInstructions) {
    payload.additionalInstructions = additionalInstructions;
  }
  
  const pageBreaks = (content.match(/\n---\n/g) || []).length;
  payload.numCards = Math.min(60, Math.max(1, pageBreaks + 1));
  
  Logger.log('Creating ' + format + ' with ' + payload.numCards + ' cards...');
  
  const generationId = startGammaGeneration(payload);
  const result = pollGammaCompletion(generationId);
  
  return result;
}

/**
 * Creates a simple lookbook e-book from images and prompts
 */
function createLookbookEbook(entries, options) {
  options = options || {};
  let manuscript = '# ' + (options.title || 'Fashion Lookbook') + '\n\n';
  manuscript += '*Created ' + new Date().toLocaleDateString() + '*\n\n';
  manuscript += '\n---\n\n';
  
  entries.forEach(function(entry, index) {
    manuscript += '## ' + (entry.title || 'Look ' + (index + 1)) + '\n\n';
    manuscript += '![' + (entry.title || 'Look ' + (index + 1)) + '](' + entry.imageUrl + ')\n\n';
    
    if (entry.prompt) {
      manuscript += '**Prompt:**\n' + entry.prompt + '\n\n';
    }
    
    if (index < entries.length - 1) {
      manuscript += '\n---\n\n';
    }
  });
  
  return createEbookWithGamma({
    content: manuscript,
    title: options.title || 'Fashion Lookbook',
    format: options.format,
    dimensions: options.dimensions,
    themeId: options.themeId,
    exportAs: options.exportAs,
    textOptions: options.textOptions,
    additionalInstructions: options.additionalInstructions
  });
}

// =============================================================================
// API FUNCTIONS
// =============================================================================

function startGammaGeneration(payload) {
  var options = {
    method: 'POST',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    headers: {
      'X-API-KEY': GAMMA_CONFIG.API_KEY
    },
    muteHttpExceptions: true
  };
  
  var response = UrlFetchApp.fetch(
    GAMMA_CONFIG.BASE_URL + '/generations',
    options
  );
  
  var statusCode = response.getResponseCode();
  var responseText = response.getContentText();
  
  if (statusCode !== 200 && statusCode !== 201) {
    var error = JSON.parse(responseText);
    throw new Error('Gamma API error (' + statusCode + '): ' + (error.message || responseText));
  }
  
  var result = JSON.parse(responseText);
  
  if (!result.generationId) {
    throw new Error('No generation ID returned from Gamma API');
  }
  
  Logger.log('Generation started: ' + result.generationId);
  return result.generationId;
}

function pollGammaCompletion(generationId) {
  var attempts = 0;
  
  while (attempts < GAMMA_CONFIG.MAX_POLL_ATTEMPTS) {
    Utilities.sleep(GAMMA_CONFIG.POLL_INTERVAL_MS);
    attempts++;
    
    var options = {
      method: 'GET',
      headers: {
        'X-API-KEY': GAMMA_CONFIG.API_KEY
      },
      muteHttpExceptions: true
    };
    
    var response = UrlFetchApp.fetch(
      GAMMA_CONFIG.BASE_URL + '/generations/' + generationId,
      options
    );
    
    var statusCode = response.getResponseCode();
    
    if (statusCode !== 200) {
      Logger.log('Poll error (attempt ' + attempts + '): ' + statusCode);
      continue;
    }
    
    var result = JSON.parse(response.getContentText());
    
    Logger.log('Status: ' + result.status + ' (attempt ' + attempts + ')');
    
    if (result.status === 'completed') {
      return {
        success: true,
        generationId: generationId,
        gammaUrl: result.gammaUrl,
        exportUrl: result.exportUrl || null,
        credits: result.credits
      };
    }
    
    if (result.status === 'failed') {
      return {
        success: false,
        generationId: generationId,
        error: result.error || 'Generation failed'
      };
    }
  }
  
  return {
    success: false,
    generationId: generationId,
    error: 'Generation timeout'
  };
}

function listGammaThemes() {
  var options = {
    method: 'GET',
    headers: {
      'X-API-KEY': GAMMA_CONFIG.API_KEY
    },
    muteHttpExceptions: true
  };
  
  var response = UrlFetchApp.fetch(
    GAMMA_CONFIG.BASE_URL + '/themes',
    options
  );
  
  if (response.getResponseCode() !== 200) {
    throw new Error('Failed to list themes: ' + response.getContentText());
  }
  
  return JSON.parse(response.getContentText());
}

function listGammaFolders() {
  var options = {
    method: 'GET',
    headers: {
      'X-API-KEY': GAMMA_CONFIG.API_KEY
    },
    muteHttpExceptions: true
  };
  
  var response = UrlFetchApp.fetch(
    GAMMA_CONFIG.BASE_URL + '/folders',
    options
  );
  
  if (response.getResponseCode() !== 200) {
    throw new Error('Failed to list folders: ' + response.getContentText());
  }
  
  return JSON.parse(response.getContentText());
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function formatPagesForGamma(pages) {
  return pages.join('\n\n---\n\n');
}

function createGammaImage(url, alt) {
  alt = alt || 'Image';
  return '![' + alt + '](' + url + ')';
}

function downloadGammaPdf(exportUrl, filename, folderId) {
  if (!exportUrl) {
    throw new Error('No export URL provided');
  }
  
  var response = UrlFetchApp.fetch(exportUrl);
  var blob = response.getBlob().setName(filename);
  
  var folder = DriveApp.getFolderById(folderId);
  return folder.createFile(blob);
}

// =============================================================================
// TEST FUNCTIONS
// =============================================================================

function testSimpleEbook() {
  var content = '# My Test E-Book\n\n';
  content += 'Welcome to this test e-book created with Gamma API!\n\n';
  content += '\n---\n\n';
  content += '## Chapter 1: Introduction\n\n';
  content += 'This is the first chapter of our test e-book.\n\n';
  content += '\n---\n\n';
  content += '## Chapter 2: Images\n\n';
  content += 'You can include images using markdown syntax:\n\n';
  content += '![Sample Image](https://via.placeholder.com/800x600)\n\n';
  content += '\n---\n\n';
  content += '## Conclusion\n\n';
  content += 'That is all for this test!';
  
  var result = createEbookWithGamma({
    content: content,
    title: 'Test E-Book',
    additionalInstructions: 'Create a clean, modern design'
  });
  
  Logger.log('Result: ' + JSON.stringify(result, null, 2));
  return result;
}

function testLookbook() {
  var entries = [
    {
      title: 'Summer Vibes',
      imageUrl: 'https://via.placeholder.com/800x1000',
      prompt: 'A casual summer outfit with light fabrics and vibrant colors'
    },
    {
      title: 'Street Style',
      imageUrl: 'https://via.placeholder.com/800x1000',
      prompt: 'Urban street fashion with contemporary edge'
    },
    {
      title: 'Evening Elegance',
      imageUrl: 'https://via.placeholder.com/800x1000',
      prompt: 'Sophisticated evening wear for special occasions'
    }
  ];
  
  var result = createLookbookEbook(entries, {
    title: 'Spring/Summer 2026 Collection',
    additionalInstructions: 'Create an elegant, editorial-style lookbook'
  });
  
  Logger.log('Result: ' + JSON.stringify(result, null, 2));
  return result;
}

function testListThemes() {
  var themes = listGammaThemes();
  Logger.log('Available themes: ' + JSON.stringify(themes, null, 2));
  return themes;
}

function testListFolders() {
  var folders = listGammaFolders();
  Logger.log('Available folders: ' + JSON.stringify(folders, null, 2));
  return folders;
}
