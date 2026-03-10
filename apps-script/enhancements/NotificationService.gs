/**
 * =============================================================================
 * 📧 NOTIFICATION SERVICE MODULE
 * =============================================================================
 * 
 * Comprehensive notification system for the e-book pipeline
 * Supports email, webhooks, and Slack/Discord integrations
 * 
 * @author Big Mitch / Playbook MPR
 * @version 1.0.0
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

const NOTIFICATION_CONFIG = {
  // Email settings
  EMAIL: {
    ENABLED: CONFIG.ENABLE_NOTIFICATIONS || false,
    TO: CONFIG.NOTIFICATION_EMAIL || '',
    CC: '',
    BCC: '',
    FROM_NAME: 'E-Book Pipeline'
  },
  
  // Webhook settings
  WEBHOOK: {
    ENABLED: false,
    URL: '',
    METHOD: 'POST'
  },
  
  // Slack settings
  SLACK: {
    ENABLED: false,
    WEBHOOK_URL: ''
  },
  
  // Discord settings
  DISCORD: {
    ENABLED: false,
    WEBHOOK_URL: ''
  },
  
  // Notification types to enable
  TYPES: {
    BATCH_STARTED: true,
    BATCH_COMPLETED: true,
    BATCH_FAILED: true,
    GAMMA_STARTED: true,
    GAMMA_COMPLETED: true,
    GAMMA_FAILED: true,
    WEEKLY_SUMMARY: true,
    ERROR_ALERTS: true
  }
};

// =============================================================================
// EMAIL NOTIFICATIONS
// =============================================================================

/**
 * Sends email notification
 */
function sendEmailNotification(subject, body, options) {
  if (!NOTIFICATION_CONFIG.EMAIL.ENABLED || !NOTIFICATION_CONFIG.EMAIL.TO) {
    return false;
  }
  
  try {
    const emailOptions = {
      to: NOTIFICATION_CONFIG.EMAIL.TO,
      subject: `[E-Book Pipeline] ${subject}`,
      body: body,
      name: NOTIFICATION_CONFIG.EMAIL.FROM_NAME
    };
    
    if (NOTIFICATION_CONFIG.EMAIL.CC) {
      emailOptions.cc = NOTIFICATION_CONFIG.EMAIL.CC;
    }
    
    if (NOTIFICATION_CONFIG.EMAIL.BCC) {
      emailOptions.bcc = NOTIFICATION_CONFIG.EMAIL.BCC;
    }
    
    // Add HTML body if provided
    if (options && options.htmlBody) {
      emailOptions.htmlBody = options.htmlBody;
    }
    
    MailApp.sendEmail(emailOptions);
    Logger.log(`Email sent: ${subject}`);
    return true;
  } catch (error) {
    Logger.log(`Error sending email: ${error}`);
    return false;
  }
}

/**
 * Notification: Batch Started
 */
function notifyBatchStarted(batchId, imageCount) {
  if (!NOTIFICATION_CONFIG.TYPES.BATCH_STARTED) return;
  
  const subject = `Batch Processing Started: ${batchId}`;
  const body = `
A new batch has been created and processing has started.

Batch ID: ${batchId}
Images: ${imageCount}
Started: ${new Date().toLocaleString()}

The pipeline will automatically:
1. Extract prompts from images using AI vision
2. Generate new images based on prompts
3. Compile manuscript
4. Create professional e-book PDF

You'll receive another notification when complete.
  `;
  
  const htmlBody = `
    <h2>🚀 Batch Processing Started</h2>
    <p>A new batch has been created and processing has started.</p>
    <table style="border-collapse: collapse; margin: 20px 0;">
      <tr><td style="padding: 8px; font-weight: bold;">Batch ID:</td><td style="padding: 8px;">${batchId}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Images:</td><td style="padding: 8px;">${imageCount}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Started:</td><td style="padding: 8px;">${new Date().toLocaleString()}</td></tr>
    </table>
    <h3>Pipeline Steps:</h3>
    <ol>
      <li>Extract prompts from images using AI vision</li>
      <li>Generate new images based on prompts</li>
      <li>Compile manuscript</li>
      <li>Create professional e-book PDF</li>
    </ol>
    <p><em>You'll receive another notification when complete.</em></p>
  `;
  
  sendEmailNotification(subject, body, { htmlBody });
  sendSlackNotification(subject, body);
  sendDiscordNotification(subject, body);
}

/**
 * Notification: Batch Completed
 */
function notifyBatchCompleted(batchId, ebookUrl, gammaUrl, stats) {
  if (!NOTIFICATION_CONFIG.TYPES.BATCH_COMPLETED) return;
  
  const subject = `✅ E-Book Complete: ${batchId}`;
  const body = `
Your e-book has been successfully created!

Batch ID: ${batchId}
Completed: ${new Date().toLocaleString()}
Processing Time: ${stats.processingTime || 'N/A'}

Results:
- Images Processed: ${stats.totalImages || 'N/A'}
- Successful Generations: ${stats.successfulGenerations || 'N/A'}
- E-Book Pages: ${stats.pages || 'N/A'}

View E-Book: ${ebookUrl}
Gamma URL: ${gammaUrl}

The e-book has been saved to your Google Drive E-Books folder.
  `;
  
  const htmlBody = `
    <h2>✅ E-Book Complete!</h2>
    <p>Your e-book has been successfully created!</p>
    <table style="border-collapse: collapse; margin: 20px 0;">
      <tr><td style="padding: 8px; font-weight: bold;">Batch ID:</td><td style="padding: 8px;">${batchId}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Completed:</td><td style="padding: 8px;">${new Date().toLocaleString()}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Processing Time:</td><td style="padding: 8px;">${stats.processingTime || 'N/A'}</td></tr>
    </table>
    <h3>Results:</h3>
    <ul>
      <li>Images Processed: ${stats.totalImages || 'N/A'}</li>
      <li>Successful Generations: ${stats.successfulGenerations || 'N/A'}</li>
      <li>E-Book Pages: ${stats.pages || 'N/A'}</li>
    </ul>
    <p>
      <a href="${ebookUrl}" style="display: inline-block; padding: 10px 20px; background: #4285f4; color: white; text-decoration: none; border-radius: 4px;">View E-Book</a>
      <a href="${gammaUrl}" style="display: inline-block; padding: 10px 20px; background: #34a853; color: white; text-decoration: none; border-radius: 4px; margin-left: 10px;">Open in Gamma</a>
    </p>
  `;
  
  sendEmailNotification(subject, body, { htmlBody });
  sendSlackNotification(subject, body);
  sendDiscordNotification(subject, body, { color: '#34a853' });
}

/**
 * Notification: Batch Failed
 */
function notifyBatchFailed(batchId, error, phase) {
  if (!NOTIFICATION_CONFIG.TYPES.BATCH_FAILED) return;
  
  const subject = `❌ Batch Failed: ${batchId}`;
  const body = `
A batch has failed during processing.

Batch ID: ${batchId}
Failed At: ${phase}
Error: ${error}
Time: ${new Date().toLocaleString()}

Please check the logs for more details:
- Apps Script Logs: View → Executions
- Cloud Function Logs: gcloud functions logs read

The batch folder remains in Processing/Batches/ for investigation.
  `;
  
  const htmlBody = `
    <h2 style="color: #ea4335;">❌ Batch Failed</h2>
    <p>A batch has failed during processing.</p>
    <table style="border-collapse: collapse; margin: 20px 0;">
      <tr><td style="padding: 8px; font-weight: bold;">Batch ID:</td><td style="padding: 8px;">${batchId}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Failed At:</td><td style="padding: 8px;">${phase}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Error:</td><td style="padding: 8px; color: #ea4335;">${error}</td></tr>
      <tr><td style="padding: 8px; font-weight: bold;">Time:</td><td style="padding: 8px;">${new Date().toLocaleString()}</td></tr>
    </table>
    <h3>Next Steps:</h3>
    <ul>
      <li>Check Apps Script Logs: View → Executions</li>
      <li>Check Cloud Function Logs: <code>gcloud functions logs read</code></li>
      <li>Review batch folder in Processing/Batches/</li>
    </ul>
  `;
  
  sendEmailNotification(subject, body, { htmlBody });
  sendSlackNotification(subject, body);
  sendDiscordNotification(subject, body, { color: '#ea4335' });
}

// =============================================================================
// SLACK INTEGRATION
// =============================================================================

/**
 * Sends Slack notification
 */
function sendSlackNotification(title, message, options) {
  if (!NOTIFICATION_CONFIG.SLACK.ENABLED || !NOTIFICATION_CONFIG.SLACK.WEBHOOK_URL) {
    return false;
  }
  
  try {
    const payload = {
      text: title,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: title
          }
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: message
          }
        }
      ]
    };
    
    if (options && options.color) {
      payload.attachments = [{
        color: options.color
      }];
    }
    
    const response = UrlFetchApp.fetch(NOTIFICATION_CONFIG.SLACK.WEBHOOK_URL, {
      method: 'POST',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    
    Logger.log('Slack notification sent');
    return true;
  } catch (error) {
    Logger.log(`Error sending Slack notification: ${error}`);
    return false;
  }
}

// =============================================================================
// DISCORD INTEGRATION
// =============================================================================

/**
 * Sends Discord notification
 */
function sendDiscordNotification(title, message, options) {
  if (!NOTIFICATION_CONFIG.DISCORD.ENABLED || !NOTIFICATION_CONFIG.DISCORD.WEBHOOK_URL) {
    return false;
  }
  
  try {
    const embed = {
      title: title,
      description: message,
      timestamp: new Date().toISOString(),
      color: options && options.color ? parseInt(options.color.replace('#', ''), 16) : 4886754
    };
    
    const payload = {
      embeds: [embed]
    };
    
    const response = UrlFetchApp.fetch(NOTIFICATION_CONFIG.DISCORD.WEBHOOK_URL, {
      method: 'POST',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    
    Logger.log('Discord notification sent');
    return true;
  } catch (error) {
    Logger.log(`Error sending Discord notification: ${error}`);
    return false;
  }
}

// =============================================================================
// WEBHOOK INTEGRATION
// =============================================================================

/**
 * Sends generic webhook notification
 */
function sendWebhookNotification(event, data) {
  if (!NOTIFICATION_CONFIG.WEBHOOK.ENABLED || !NOTIFICATION_CONFIG.WEBHOOK.URL) {
    return false;
  }
  
  try {
    const payload = {
      event: event,
      timestamp: new Date().toISOString(),
      data: data
    };
    
    const response = UrlFetchApp.fetch(NOTIFICATION_CONFIG.WEBHOOK.URL, {
      method: NOTIFICATION_CONFIG.WEBHOOK.METHOD,
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    
    Logger.log('Webhook notification sent');
    return true;
  } catch (error) {
    Logger.log(`Error sending webhook notification: ${error}`);
    return false;
  }
}

// =============================================================================
// WEEKLY SUMMARY
// =============================================================================

/**
 * Generates and sends weekly summary
 */
function sendWeeklySummary() {
  if (!NOTIFICATION_CONFIG.TYPES.WEEKLY_SUMMARY) return;
  
  try {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    // Get tracking data from sheet
    const sheet = SpreadsheetApp.openById(CONFIG.TRACKING_SHEET_ID).getActiveSheet();
    const data = sheet.getDataRange().getValues();
    
    let totalBatches = 0;
    let completedBatches = 0;
    let failedBatches = 0;
    let totalImages = 0;
    
    // Skip header row
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const timestamp = new Date(row[2]);
      
      if (timestamp >= oneWeekAgo) {
        const status = row[1];
        
        if (status === 'SORTING_COMPLETE') {
          totalBatches++;
          const details = JSON.parse(row[3]);
          totalImages += details.imageCount || 0;
        } else if (status === 'COMPLETE' || status === 'COMPLETE_URL_ONLY') {
          completedBatches++;
        } else if (status === 'ERROR' || status === 'GAMMA_FAILED') {
          failedBatches++;
        }
      }
    }
    
    const successRate = totalBatches > 0 ? ((completedBatches / totalBatches) * 100).toFixed(1) : 0;
    
    const subject = `Weekly Summary: E-Book Pipeline`;
    const body = `
E-Book Pipeline - Weekly Summary
${oneWeekAgo.toLocaleDateString()} - ${new Date().toLocaleDateString()}

Performance:
- Total Batches: ${totalBatches}
- Completed: ${completedBatches}
- Failed: ${failedBatches}
- Success Rate: ${successRate}%
- Total Images Processed: ${totalImages}

Average per batch: ${totalBatches > 0 ? (totalImages / totalBatches).toFixed(1) : 0} images

Keep up the great work! 🎉
    `;
    
    const htmlBody = `
      <h2>📊 Weekly Summary: E-Book Pipeline</h2>
      <p><em>${oneWeekAgo.toLocaleDateString()} - ${new Date().toLocaleDateString()}</em></p>
      <table style="border-collapse: collapse; margin: 20px 0; width: 100%;">
        <tr style="background: #f5f5f5;">
          <th style="padding: 12px; text-align: left; border: 1px solid #ddd;">Metric</th>
          <th style="padding: 12px; text-align: right; border: 1px solid #ddd;">Value</th>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">Total Batches</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${totalBatches}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">Completed</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd; color: #34a853;">${completedBatches}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">Failed</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd; color: #ea4335;">${failedBatches}</td>
        </tr>
        <tr style="background: #f5f5f5; font-weight: bold;">
          <td style="padding: 12px; border: 1px solid #ddd;">Success Rate</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${successRate}%</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">Total Images Processed</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${totalImages}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">Average per Batch</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${totalBatches > 0 ? (totalImages / totalBatches).toFixed(1) : 0}</td>
        </tr>
      </table>
      <p style="font-size: 18px;">Keep up the great work! 🎉</p>
    `;
    
    sendEmailNotification(subject, body, { htmlBody });
  } catch (error) {
    Logger.log(`Error generating weekly summary: ${error}`);
  }
}

/**
 * Sets up weekly summary trigger
 */
function setupWeeklySummaryTrigger() {
  // Remove existing weekly summary triggers
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === 'sendWeeklySummary') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Create new trigger for Monday 9 AM
  ScriptApp.newTrigger('sendWeeklySummary')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(9)
    .create();
    
  Logger.log('Weekly summary trigger created');
}

// =============================================================================
// CONFIGURATION HELPERS
// =============================================================================

/**
 * Enables email notifications
 */
function enableEmailNotifications(email) {
  NOTIFICATION_CONFIG.EMAIL.ENABLED = true;
  NOTIFICATION_CONFIG.EMAIL.TO = email;
  
  // Save to script properties
  PropertiesService.getScriptProperties().setProperty('NOTIFICATION_EMAIL', email);
  PropertiesService.getScriptProperties().setProperty('ENABLE_NOTIFICATIONS', 'true');
  
  Logger.log(`Email notifications enabled for: ${email}`);
}

/**
 * Enables Slack notifications
 */
function enableSlackNotifications(webhookUrl) {
  NOTIFICATION_CONFIG.SLACK.ENABLED = true;
  NOTIFICATION_CONFIG.SLACK.WEBHOOK_URL = webhookUrl;
  
  PropertiesService.getScriptProperties().setProperty('SLACK_WEBHOOK_URL', webhookUrl);
  PropertiesService.getScriptProperties().setProperty('SLACK_ENABLED', 'true');
  
  Logger.log('Slack notifications enabled');
}

/**
 * Enables Discord notifications
 */
function enableDiscordNotifications(webhookUrl) {
  NOTIFICATION_CONFIG.DISCORD.ENABLED = true;
  NOTIFICATION_CONFIG.DISCORD.WEBHOOK_URL = webhookUrl;
  
  PropertiesService.getScriptProperties().setProperty('DISCORD_WEBHOOK_URL', webhookUrl);
  PropertiesService.getScriptProperties().setProperty('DISCORD_ENABLED', 'true');
  
  Logger.log('Discord notifications enabled');
}
