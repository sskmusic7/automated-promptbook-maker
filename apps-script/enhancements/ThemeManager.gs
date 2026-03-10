/**
 * =============================================================================
 * 🎨 THEME MANAGER MODULE
 * =============================================================================
 * 
 * Manages Gamma themes for e-book generation
 * Allows users to select and customize themes per batch
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

// =============================================================================
// THEME MANAGEMENT
// =============================================================================

/**
 * Lists all available Gamma themes
 */
function listAvailableThemes() {
  try {
    const options = {
      method: 'GET',
      headers: {
        'X-API-KEY': CONFIG.GAMMA.API_KEY
      },
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(
      `${CONFIG.GAMMA.BASE_URL}/themes`,
      options
    );
    
    if (response.getResponseCode() !== 200) {
      throw new Error('Failed to fetch themes: ' + response.getContentText());
    }
    
    const themes = JSON.parse(response.getContentText());
    Logger.log(`Found ${themes.length} themes`);
    
    return themes;
  } catch (error) {
    Logger.log('Error listing themes: ' + error);
    return [];
  }
}

/**
 * Gets theme details by ID
 */
function getThemeDetails(themeId) {
  try {
    const options = {
      method: 'GET',
      headers: {
        'X-API-KEY': CONFIG.GAMMA.API_KEY
      },
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(
      `${CONFIG.GAMMA.BASE_URL}/themes/${themeId}`,
      options
    );
    
    if (response.getResponseCode() !== 200) {
      throw new Error('Failed to fetch theme: ' + response.getContentText());
    }
    
    return JSON.parse(response.getContentText());
  } catch (error) {
    Logger.log('Error getting theme details: ' + error);
    return null;
  }
}

/**
 * Saves theme preference for user
 */
function saveThemePreference(themeName, themeId) {
  const userProperties = PropertiesService.getUserProperties();
  userProperties.setProperty('DEFAULT_THEME_ID', themeId);
  userProperties.setProperty('DEFAULT_THEME_NAME', themeName);
  Logger.log(`Saved theme preference: ${themeName} (${themeId})`);
}

/**
 * Gets user's default theme preference
 */
function getThemePreference() {
  const userProperties = PropertiesService.getUserProperties();
  const themeId = userProperties.getProperty('DEFAULT_THEME_ID');
  const themeName = userProperties.getProperty('DEFAULT_THEME_NAME');
  
  if (themeId) {
    return {
      id: themeId,
      name: themeName
    };
  }
  
  return null;
}

/**
 * Saves theme for specific batch
 */
function saveBatchTheme(batchId, themeId, themeName) {
  const scriptProperties = PropertiesService.getScriptProperties();
  scriptProperties.setProperty(`BATCH_THEME_${batchId}`, JSON.stringify({
    themeId: themeId,
    themeName: themeName,
    timestamp: new Date().toISOString()
  }));
}

/**
 * Gets theme for specific batch
 */
function getBatchTheme(batchId) {
  const scriptProperties = PropertiesService.getScriptProperties();
  const themeData = scriptProperties.getProperty(`BATCH_THEME_${batchId}`);
  
  if (themeData) {
    return JSON.parse(themeData);
  }
  
  // Fall back to user preference
  return getThemePreference();
}

// =============================================================================
// THEME SELECTION UI
// =============================================================================

/**
 * Creates a Google Sheet for theme selection
 */
function createThemeSelectionSheet() {
  const ss = SpreadsheetApp.create('E-Book Pipeline - Theme Selector');
  const sheet = ss.getActiveSheet();
  sheet.setName('Themes');
  
  // Set up headers
  sheet.getRange('A1:E1').setValues([[
    'Theme Name',
    'Theme ID',
    'Category',
    'Description',
    'Select'
  ]]);
  
  sheet.getRange('A1:E1').setFontWeight('bold');
  sheet.getRange('A1:E1').setBackground('#4285f4');
  sheet.getRange('A1:E1').setFontColor('#ffffff');
  
  // Fetch and populate themes
  const themes = listAvailableThemes();
  
  if (themes.length > 0) {
    const themeData = themes.map(theme => [
      theme.name || 'Untitled',
      theme.id,
      theme.category || 'General',
      theme.description || '',
      '' // Checkbox column
    ]);
    
    sheet.getRange(2, 1, themeData.length, 5).setValues(themeData);
    
    // Add data validation for Select column
    const selectRange = sheet.getRange(2, 5, themeData.length, 1);
    const rule = SpreadsheetApp.newDataValidation()
      .requireCheckbox()
      .build();
    selectRange.setDataValidation(rule);
  }
  
  // Auto-resize columns
  sheet.autoResizeColumns(1, 5);
  
  // Freeze header row
  sheet.setFrozenRows(1);
  
  Logger.log('Theme selection sheet created: ' + ss.getUrl());
  return ss.getUrl();
}

/**
 * Gets selected theme from sheet
 */
function getSelectedThemeFromSheet(sheetId) {
  try {
    const ss = SpreadsheetApp.openById(sheetId);
    const sheet = ss.getSheetByName('Themes');
    
    const data = sheet.getDataRange().getValues();
    
    // Skip header row
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const isSelected = row[4]; // Select column
      
      if (isSelected === true) {
        return {
          name: row[0],
          id: row[1],
          category: row[2],
          description: row[3]
        };
      }
    }
    
    return null;
  } catch (error) {
    Logger.log('Error reading theme selection: ' + error);
    return null;
  }
}

// =============================================================================
// THEME PREVIEW
// =============================================================================

/**
 * Generates a preview e-book with selected theme
 */
function previewTheme(themeId) {
  const previewContent = `
# Theme Preview

Welcome to this theme preview!

![Sample Image](https://via.placeholder.com/800x600/4285f4/ffffff?text=Sample+Image+1)

This is a sample paragraph to show how text looks in this theme. The quick brown fox jumps over the lazy dog.

\n---\n

## Second Page

![Another Image](https://via.placeholder.com/800x600/ea4335/ffffff?text=Sample+Image+2)

**Bold text** and *italic text* examples.

- Bullet point one
- Bullet point two
- Bullet point three

\n---\n

## Final Page

![Final Image](https://via.placeholder.com/800x600/34a853/ffffff?text=Sample+Image+3)

> This is a quote block to show formatting.

Thank you for previewing this theme!
  `;
  
  const result = createEbookWithGamma({
    content: previewContent,
    title: 'Theme Preview',
    themeId: themeId,
    additionalInstructions: 'Create a clean preview showcasing the theme'
  });
  
  if (result.success) {
    Logger.log('Theme preview generated: ' + result.gammaUrl);
    return result.gammaUrl;
  } else {
    Logger.log('Theme preview failed: ' + result.error);
    return null;
  }
}

// =============================================================================
// INTEGRATION WITH MAIN PIPELINE
// =============================================================================

/**
 * Modified generateEbook function that uses theme preferences
 */
function generateEbookWithTheme(batchId, manuscriptContent, manuscriptFileId) {
  Logger.log(`Generating e-book for batch: ${batchId}`);
  
  // Get theme for this batch
  const batchTheme = getBatchTheme(batchId);
  
  // Prepare Gamma API request
  const gammaPayload = {
    inputText: manuscriptContent,
    textMode: 'preserve',
    format: 'document',
    numCards: Math.min(60, Math.ceil(manuscriptContent.split('\n---\n').length)),
    cardSplit: 'inputTextBreaks',
    additionalInstructions: 'Create a visually stunning fashion lookbook e-book. Use the provided images prominently. Maintain elegant, minimal typography.',
    exportAs: 'pdf',
    textOptions: {
      amount: 'detailed',
      tone: 'professional, editorial',
      language: 'en'
    },
    imageOptions: {
      source: 'noImages'
    },
    cardOptions: {
      dimensions: '16x9'
    }
  };
  
  // Add theme if available
  if (batchTheme && batchTheme.themeId) {
    gammaPayload.themeId = batchTheme.themeId;
    Logger.log(`Using theme: ${batchTheme.themeName || batchTheme.themeId}`);
  } else if (CONFIG.GAMMA.THEME_ID) {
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
        theme: batchTheme ? batchTheme.themeName : 'default',
        timestamp: new Date()
      });
      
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

// =============================================================================
// MENU FUNCTIONS
// =============================================================================

/**
 * Creates custom menu for theme management
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('E-Book Pipeline')
    .addItem('List Available Themes', 'showThemesList')
    .addItem('Set Default Theme', 'setDefaultTheme')
    .addItem('Preview Theme', 'previewThemeDialog')
    .addItem('Create Theme Selector', 'createThemeSelectionSheet')
    .addToUi();
}

/**
 * Shows list of themes in a dialog
 */
function showThemesList() {
  const themes = listAvailableThemes();
  
  let html = '<h2>Available Themes</h2><ul>';
  themes.forEach(theme => {
    html += `<li><strong>${theme.name || 'Untitled'}</strong> (${theme.id})<br>`;
    html += `<em>${theme.description || 'No description'}</em></li>`;
  });
  html += '</ul>';
  
  const htmlOutput = HtmlService.createHtmlOutput(html)
    .setWidth(400)
    .setHeight(600);
  
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Available Themes');
}

/**
 * Dialog to set default theme
 */
function setDefaultTheme() {
  const ui = SpreadsheetApp.getUi();
  const result = ui.prompt(
    'Set Default Theme',
    'Enter theme ID:',
    ui.ButtonSet.OK_CANCEL
  );
  
  if (result.getSelectedButton() == ui.Button.OK) {
    const themeId = result.getResponseText();
    const themeDetails = getThemeDetails(themeId);
    
    if (themeDetails) {
      saveThemePreference(themeDetails.name, themeId);
      ui.alert('Theme saved!', `Default theme set to: ${themeDetails.name}`, ui.ButtonSet.OK);
    } else {
      ui.alert('Error', 'Invalid theme ID', ui.ButtonSet.OK);
    }
  }
}

/**
 * Dialog to preview theme
 */
function previewThemeDialog() {
  const ui = SpreadsheetApp.getUi();
  const result = ui.prompt(
    'Preview Theme',
    'Enter theme ID to preview:',
    ui.ButtonSet.OK_CANCEL
  );
  
  if (result.getSelectedButton() == ui.Button.OK) {
    const themeId = result.getResponseText();
    const previewUrl = previewTheme(themeId);
    
    if (previewUrl) {
      const htmlOutput = HtmlService.createHtmlOutput(
        `<p>Preview generated!</p><p><a href="${previewUrl}" target="_blank">View Preview</a></p>`
      ).setWidth(300).setHeight(100);
      
      ui.showModalDialog(htmlOutput, 'Theme Preview');
    } else {
      ui.alert('Error', 'Failed to generate preview', ui.ButtonSet.OK);
    }
  }
}
