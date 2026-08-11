/**
 * Slack Quiz Bot - Apps Script API
 * 
 * This is the refactored Apps Script that exposes REST API endpoints
 * for the Cloudflare Worker to consume. All Google Sheets operations
 * are handled here.
 * 
 * MIGRATION: This replaces the webhook handling with a clean API.
 * The Cloudflare Worker handles Slack webhooks and calls this API.
 * 
 * @author Quiz Bot Team
 * @version 3.0.0 (Hybrid Architecture)
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

/** @type {GoogleAppsScript.Properties.Properties} */
var PROPS = PropertiesService.getScriptProperties();

/**
 * Sheet names used throughout the application
 * @constant {Object}
 */
var SHEETS = {
  QUESTIONS: 'Questions',
  LEADERBOARD: 'Leaderboard',
  RESPONSES: 'Responses',
  CHANNELS: 'Channels',
  MEMBERS: 'Members'
};

/**
 * Column indices for Questions sheet (0-based)
 * @constant {Object}
 */
var Q_COLS = {
  ID: 0,
  QUESTION: 1,
  OPTION_A: 2,
  OPTION_B: 3,
  OPTION_C: 4,
  OPTION_D: 5,
  CORRECT: 6,
  SOURCE: 7,
  EXPLANATION: 8,
  LAST_ASKED: 9
};

/**
 * Column indices for Leaderboard sheet (0-based)
 * @constant {Object}
 */
var L_COLS = {
  USER_ID: 0,
  USERNAME: 1,
  REAL_NAME: 2,
  EMAIL: 3,
  CORRECT: 4,
  WRONG: 5,
  ACCURACY: 6,
  LAST_UPDATED: 7,
  FIRST_ANSWER: 8,
  QUIZZES_ANSWERED: 9
};

/**
 * Column indices for Members sheet (0-based)
 * @constant {Object}
 */
var M_COLS = {
  USER_ID: 0,
  USERNAME: 1,
  REAL_NAME: 2,
  EMAIL: 3,
  CHANNELS: 4,
  DISCOVERED_DATE: 5,
  HAS_PARTICIPATED: 6,
  LAST_ANSWER_DATE: 7,
  TOTAL_ANSWERS: 8
};

/**
 * Column indices for Response Log sheet (0-based)
 * @constant {Object}
 */
var R_COLS = {
  TIMESTAMP: 0,
  USER_ID: 1,
  USERNAME: 2,
  QUESTION_ID: 3,
  ANSWER: 4,
  IS_CORRECT: 5
};

/**
 * Column indices for Channels sheet (0-based)
 * @constant {Object}
 */
var C_COLS = {
  ACTIVE: 0,
  CHANNEL_ID: 1,
  CHANNEL_NAME: 2,
  IS_MEMBER: 3,
  LAST_POSTED: 4
};

/**
 * Slack API endpoints (kept for admin functions like discoverChannels)
 * @constant {Object}
 */
var SLACK_API = {
  CONVERSATIONS_LIST: 'https://slack.com/api/conversations.list'
};

// =============================================================================
// API ROUTER
// =============================================================================

/**
 * Main API entry point. Routes requests based on 'action' parameter.
 * 
 * @param {GoogleAppsScript.Events.DoGet} e - The GET event
 * @returns {GoogleAppsScript.Content.TextOutput} JSON response
 * 
 * Endpoints:
 *   ?action=getQuestion         - Get a random question
 *   ?action=getLeaderboard      - Get top N scores (default 10)
 *   ?action=getUserStats        - Get stats for a specific user
 *   ?action=submitAnswer        - Submit and verify an answer
 *   ?action=getActiveChannels   - Get list of active channels
 *   ?action=checkAdmin          - Check if user is whitelisted admin
 *   ?action=health              - Health check
 */
function doGet(e) {
  // CORS headers for preflight
  if (e.parameter.preflight === 'true') {
    return createCorsResponse();
  }
  
  // Validate API key
  var apiKey = e.parameter.apiKey || e.parameter.key;
  if (!isValidApiKey(apiKey)) {
    return createErrorResponse('Unauthorized: Invalid API key', 401);
  }
  
  var action = e.parameter.action;
  
  try {
    switch (action) {
      case 'getQuestion':
        return handleGetQuestion(e.parameter);
      
      case 'getLeaderboard':
        return handleGetLeaderboard(e.parameter);
      
      case 'getUserStats':
        return handleGetUserStats(e.parameter);
      
      case 'submitAnswer':
        return handleSubmitAnswer(e.parameter);
      
      case 'getActiveChannels':
        return handleGetActiveChannels();
      
      case 'checkAdmin':
        return handleCheckAdmin(e.parameter);
      
      case 'health':
        return handleHealthCheck();
      
      case 'getParticipationReport':
        return handleGetParticipationReport(e.parameter);
      
      default:
        return createErrorResponse('Invalid action: ' + action, 400);
    }
  } catch (error) {
    logError('doGet', error, { action: action });
    return createErrorResponse('Internal server error: ' + error.message, 500);
  }
}

/**
 * Handle POST requests (for operations that modify data)
 * Uses POST for submitAnswer to prevent caching issues
 * 
 * @param {GoogleAppsScript.Events.DoPost} e - The POST event
 * @returns {GoogleAppsScript.Content.TextOutput} JSON response
 */
function doPost(e) {
  // Validate API key from header or body
  var apiKey = e.parameter.apiKey || e.parameter.key;
  if (!apiKey && e.postData) {
    try {
      var body = JSON.parse(e.postData.contents);
      apiKey = body.apiKey || body.key;
    } catch (err) {
      // Not JSON, ignore
    }
  }
  
  if (!isValidApiKey(apiKey)) {
    return createErrorResponse('Unauthorized: Invalid API key', 401);
  }
  
  var action = e.parameter.action;
  
  try {
    // Parse body for POST data
    var params = e.parameter;
    if (e.postData && e.postData.contents) {
      try {
        var body = JSON.parse(e.postData.contents);
        // Merge body into params
        Object.keys(body).forEach(function(key) {
          params[key] = body[key];
        });
      } catch (err) {
        // Not JSON, use form params
      }
    }
    
    switch (action) {
      case 'submitAnswer':
        return handleSubmitAnswer(params);
      
      case 'markQuestionAsked':
        return handleMarkQuestionAsked(params);
      
      default:
        return createErrorResponse('Invalid POST action: ' + action, 400);
    }
  } catch (error) {
    logError('doPost', error, { action: action });
    return createErrorResponse('Internal server error: ' + error.message, 500);
  }
}

// =============================================================================
// AUTHENTICATION
// =============================================================================

/**
 * Validates an API key against stored keys
 * 
 * @param {string} key - The API key to validate
 * @returns {boolean} True if valid
 */
function isValidApiKey(key) {
  if (!key) return false;
  
  var validKeys = PROPS.getProperty('API_KEYS');
  if (!validKeys) {
    // If no keys configured, log warning and allow (for initial setup)
    Logger.log('⚠️ API_KEYS not configured - all requests allowed');
    return true;
  }
  
  var keys = validKeys.split(',').map(function(k) { return k.trim(); });
  return keys.indexOf(key) > -1;
}

/**
 * Generates a secure random API key
 * Run this function manually to generate a key
 * 
 * @returns {string} A secure random key
 */
function generateApiKey() {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var key = '';
  for (var i = 0; i < 32; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  Logger.log('Generated API Key: ' + key);
  Logger.log('Add this to Script Properties as API_KEYS');
  return key;
}

/**
 * Sets API keys in script properties
 * 
 * @param {string} keys - Comma-separated list of API keys
 */
function setApiKeys(keys) {
  PROPS.setProperty('API_KEYS', keys);
  Logger.log('✅ API keys configured');
}

// =============================================================================
// RESPONSE HELPERS
// =============================================================================

/**
 * Creates a successful JSON response
 * 
 * @param {Object} data - The data to return
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function createSuccessResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: true,
      data: data,
      timestamp: new Date().toISOString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Creates an error JSON response
 * 
 * @param {string} message - Error message
 * @param {number} [code=400] - HTTP status code (informational only)
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function createErrorResponse(message, code) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: false,
      error: message,
      code: code || 400,
      timestamp: new Date().toISOString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Creates CORS preflight response
 * 
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function createCorsResponse() {
  return ContentService
    .createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT);
}

// =============================================================================
// API ENDPOINT HANDLERS
// =============================================================================

/**
 * GET ?action=getQuestion
 * 
 * Returns a random question that hasn't been asked recently.
 * Marks the question as asked (updates Last Asked column).
 * 
 * @param {Object} params - Request parameters
 * @param {string} [params.markAsAsked] - If 'true', mark question as asked
 * @returns {GoogleAppsScript.Content.TextOutput}
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     id: "Q001",
 *     question: "What is the capital of France?",
 *     options: {
 *       A: "London",
 *       B: "Paris",
 *       C: "Berlin",
 *       D: "Madrid"
 *     },
 *     correctAnswer: "B",
 *     source: "Geography 101",
 *     explanation: "Paris has been the capital since..."
 *   }
 * }
 */
function handleGetQuestion(params) {
  var sheet = getSheet(SHEETS.QUESTIONS);
  if (!sheet || sheet.getLastRow() < 2) {
    return createErrorResponse('No questions available', 404);
  }
  
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  
  // Find or create "Last Asked" column
  var lastAskedCol = headers.indexOf('Last Asked');
  if (lastAskedCol === -1) {
    lastAskedCol = headers.length;
    sheet.getRange(1, lastAskedCol + 1).setValue('Last Asked');
  }
  
  // Find questions not asked in last 24 hours
  var now = new Date();
  var dayAgo = now.getTime() - 86400000;
  var available = [];
  
  for (var i = 1; i < data.length; i++) {
    if (!data[i][Q_COLS.ID]) continue; // Skip empty rows
    
    var lastAsked = data[i][lastAskedCol];
    if (!lastAsked || new Date(lastAsked).getTime() < dayAgo) {
      available.push({ row: i + 1, data: data[i] });
    }
  }
  
  // If all asked recently, use all questions
  if (available.length === 0) {
    for (var j = 1; j < data.length; j++) {
      if (data[j][Q_COLS.ID]) {
        available.push({ row: j + 1, data: data[j] });
      }
    }
  }
  
  if (available.length === 0) {
    return createErrorResponse('No questions available', 404);
  }
  
  // Pick random question
  var pick = available[Math.floor(Math.random() * available.length)];
  var q = pick.data;
  
  // Mark as asked if requested
  if (params.markAsAsked === 'true') {
    sheet.getRange(pick.row, lastAskedCol + 1).setValue(now);
  }
  
  return createSuccessResponse({
    id: String(q[Q_COLS.ID]),
    question: String(q[Q_COLS.QUESTION]),
    options: {
      A: String(q[Q_COLS.OPTION_A]),
      B: String(q[Q_COLS.OPTION_B]),
      C: String(q[Q_COLS.OPTION_C]),
      D: String(q[Q_COLS.OPTION_D])
    },
    correctAnswer: String(q[Q_COLS.CORRECT]).toUpperCase().trim(),
    source: q[Q_COLS.SOURCE] || '',
    explanation: q[Q_COLS.EXPLANATION] || ''
  });
}

/**
 * POST ?action=markQuestionAsked
 * 
 * Marks a question as asked (separate from getQuestion for atomicity)
 * 
 * @param {Object} params
 * @param {string} params.questionId - The question ID to mark
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function handleMarkQuestionAsked(params) {
  var questionId = params.questionId;
  if (!questionId) {
    return createErrorResponse('Missing required parameter: questionId', 400);
  }
  
  var sheet = getSheet(SHEETS.QUESTIONS);
  if (!sheet) {
    return createErrorResponse('Questions sheet not found', 500);
  }
  
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var lastAskedCol = headers.indexOf('Last Asked');
  
  if (lastAskedCol === -1) {
    lastAskedCol = headers.length;
    sheet.getRange(1, lastAskedCol + 1).setValue('Last Asked');
  }
  
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][Q_COLS.ID]) === String(questionId)) {
      sheet.getRange(i + 1, lastAskedCol + 1).setValue(new Date());
      return createSuccessResponse({ marked: true, questionId: questionId });
    }
  }
  
  return createErrorResponse('Question not found: ' + questionId, 404);
}

/**
 * GET ?action=getLeaderboard&limit=10
 * 
 * Returns the top N users by correct answers.
 * 
 * @param {Object} params
 * @param {string} [params.limit='10'] - Number of results to return
 * @returns {GoogleAppsScript.Content.TextOutput}
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     leaders: [
 *       { rank: 1, userId: "U123", name: "John", correct: 42, accuracy: 87 },
 *       ...
 *     ],
 *     totalPlayers: 150
 *   }
 * }
 */
function handleGetLeaderboard(params) {
  var limit = parseInt(params.limit) || 10;
  
  var sheet = getSheet(SHEETS.LEADERBOARD);
  if (!sheet || sheet.getLastRow() < 2) {
    return createSuccessResponse({
      leaders: [],
      totalPlayers: 0,
      message: 'No scores yet!'
    });
  }
  
  var data = sheet.getDataRange().getValues().slice(1)
    .filter(function(row) { return row[L_COLS.USER_ID]; })
    .map(function(row) {
      return {
        userId: row[L_COLS.USER_ID],
        username: row[L_COLS.USERNAME] || '',
        name: row[L_COLS.REAL_NAME] || row[L_COLS.USERNAME] || 'Unknown',
        correct: row[L_COLS.CORRECT] || 0,
        wrong: row[L_COLS.WRONG] || 0,
        accuracy: row[L_COLS.ACCURACY] || 0
      };
    })
    .sort(function(a, b) { return b.correct - a.correct; });
  
  var totalPlayers = data.length;
  
  // Add rank and limit results
  var leaders = data.slice(0, limit).map(function(player, index) {
    return {
      rank: index + 1,
      userId: player.userId,
      username: player.username,
      name: player.name,
      correct: player.correct,
      wrong: player.wrong,
      accuracy: player.accuracy
    };
  });
  
  return createSuccessResponse({
    leaders: leaders,
    totalPlayers: totalPlayers
  });
}

/**
 * GET ?action=getUserStats&userId=U123
 * 
 * Returns statistics for a specific user.
 * 
 * @param {Object} params
 * @param {string} params.userId - The Slack user ID
 * @returns {GoogleAppsScript.Content.TextOutput}
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     userId: "U123",
 *     name: "John Doe",
 *     rank: 5,
 *     totalPlayers: 150,
 *     correct: 42,
 *     wrong: 8,
 *     accuracy: 84,
 *     lastUpdated: "2024-01-15T10:30:00Z"
 *   }
 * }
 */
function handleGetUserStats(params) {
  var userId = params.userId;
  if (!userId) {
    return createErrorResponse('Missing required parameter: userId', 400);
  }
  
  var sheet = getSheet(SHEETS.LEADERBOARD);
  if (!sheet || sheet.getLastRow() < 2) {
    return createSuccessResponse({
      userId: userId,
      found: false,
      message: 'No stats yet! Answer a quiz to get started.'
    });
  }
  
  var data = sheet.getDataRange().getValues();
  var userEntry = null;
  var userRow = -1;
  
  // Find user and calculate rank
  var allUsers = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][L_COLS.USER_ID]) continue;
    
    var user = {
      row: i,
      userId: data[i][L_COLS.USER_ID],
      username: data[i][L_COLS.USERNAME],
      name: data[i][L_COLS.REAL_NAME] || data[i][L_COLS.USERNAME],
      correct: data[i][L_COLS.CORRECT] || 0,
      wrong: data[i][L_COLS.WRONG] || 0,
      accuracy: data[i][L_COLS.ACCURACY] || 0,
      lastUpdated: data[i][L_COLS.LAST_UPDATED]
    };
    
    allUsers.push(user);
    
    if (String(data[i][L_COLS.USER_ID]) === String(userId)) {
      userEntry = user;
      userRow = i;
    }
  }
  
  if (!userEntry) {
    return createSuccessResponse({
      userId: userId,
      found: false,
      message: 'No stats yet! Answer a quiz to get started.'
    });
  }
  
  // Calculate rank
  allUsers.sort(function(a, b) { return b.correct - a.correct; });
  var rank = allUsers.findIndex(function(u) { return u.userId === userId; }) + 1;
  
  return createSuccessResponse({
    userId: userEntry.userId,
    username: userEntry.username,
    name: userEntry.name,
    found: true,
    rank: rank,
    totalPlayers: allUsers.length,
    correct: userEntry.correct,
    wrong: userEntry.wrong,
    accuracy: userEntry.accuracy,
    lastUpdated: userEntry.lastUpdated ? new Date(userEntry.lastUpdated).toISOString() : null
  });
}

/**
 * GET/POST ?action=submitAnswer&userId=U123&questionId=Q001&answer=B&username=john
 * 
 * Submits an answer, verifies it, updates leaderboard, and logs the response.
 * Prevents duplicate answers.
 * 
 * @param {Object} params
 * @param {string} params.userId - Slack user ID
 * @param {string} params.questionId - Question ID being answered
 * @param {string} params.answer - User's answer (A, B, C, or D)
 * @param {string} [params.username] - Slack username (for logging)
 * @returns {GoogleAppsScript.Content.TextOutput}
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     accepted: true,
 *     isCorrect: true,
 *     correctAnswer: "B",
 *     explanation: "Paris has been the capital since...",
 *     source: "Geography 101",
 *     newStats: { correct: 43, wrong: 8, accuracy: 84 }
 *   }
 * }
 */
function handleSubmitAnswer(params) {
  var userId = params.userId;
  var questionId = params.questionId;
  var answer = params.answer;
  var username = params.username || 'unknown';
  var realName = params.realName || '';
  var email = params.email || '';
  
  // Validate required params
  if (!userId) {
    return createErrorResponse('Missing required parameter: userId', 400);
  }
  if (!questionId) {
    return createErrorResponse('Missing required parameter: questionId', 400);
  }
  if (!answer) {
    return createErrorResponse('Missing required parameter: answer', 400);
  }
  
  // Normalize answer
  answer = String(answer).toUpperCase().trim();
  if (['A', 'B', 'C', 'D'].indexOf(answer) === -1) {
    return createErrorResponse('Invalid answer. Must be A, B, C, or D', 400);
  }
  
  // Check for duplicate answer
  var duplicate = checkDuplicateAnswer(userId, questionId);
  if (duplicate && duplicate.answered) {
    return createSuccessResponse({
      accepted: false,
      duplicate: true,
      previousAnswer: duplicate.answer,
      wasCorrect: duplicate.wasCorrect,
      message: duplicate.wasCorrect 
        ? 'You already answered correctly!'
        : 'You already answered this question. No retries allowed.'
    });
  }
  
  // Get question to verify answer
  var question = getQuestionById(questionId);
  if (!question) {
    return createErrorResponse('Question not found: ' + questionId, 404);
  }
  
  var isCorrect = answer === question.correct;
  
  // Log the response
  logResponse(userId, username, questionId, answer, isCorrect);
  
  // Update leaderboard (with real name and email from Slack profile)
  var newStats = updateLeaderboardAndGetStats(userId, username, isCorrect, realName, email);
  
  return createSuccessResponse({
    accepted: true,
    isCorrect: isCorrect,
    userAnswer: answer,
    correctAnswer: question.correct,
    explanation: question.explanation,
    source: question.source,
    newStats: newStats
  });
}

/**
 * GET ?action=getActiveChannels
 * 
 * Returns list of active channels where the bot is a member.
 * 
 * @returns {GoogleAppsScript.Content.TextOutput}
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     channels: [
 *       { id: "C123", name: "#general" },
 *       { id: "C456", name: "#quiz" }
 *     ],
 *     count: 2
 *   }
 * }
 */
function handleGetActiveChannels() {
  try {
    var sheet = getSheet(SHEETS.CHANNELS);
    
    if (!sheet || sheet.getLastRow() < 2) {
      // Check for fallback channel
      var fallbackId = PROPS.getProperty('SLACK_CHANNEL_ID');
      if (fallbackId) {
        return createSuccessResponse({
          channels: [{ id: fallbackId, name: 'Fallback Channel' }],
          count: 1,
          fallback: true
        });
      }
      return createSuccessResponse({
        channels: [],
        count: 0,
        message: 'No channels configured. Run discoverChannels() first.'
      });
    }
    
    var data = sheet.getDataRange().getValues();
    var active = [];
    
    for (var i = 1; i < data.length; i++) {
      var isActive = data[i][C_COLS.ACTIVE];
      var channelId = data[i][C_COLS.CHANNEL_ID];
      var channelName = data[i][C_COLS.CHANNEL_NAME];
      var isMember = data[i][C_COLS.IS_MEMBER];
      
      if (isActive === true && channelId) {
        if (isMember && String(isMember).indexOf('Yes') === 0) {
          active.push({
            id: String(channelId).trim(),
            name: channelName || 'Unknown'
          });
        }
      }
    }
    
    return createSuccessResponse({
      channels: active,
      count: active.length
    });
    
  } catch (err) {
    logError('handleGetActiveChannels', err);
    return createErrorResponse('Error fetching channels: ' + err.message, 500);
  }
}

/**
 * GET ?action=checkAdmin&userId=U123
 * 
 * Checks if a user is in the admin whitelist.
 * Note: Slack admin check is done by the Worker directly.
 * 
 * @param {Object} params
 * @param {string} params.userId - Slack user ID to check
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function handleCheckAdmin(params) {
  var userId = params.userId;
  if (!userId) {
    return createErrorResponse('Missing required parameter: userId', 400);
  }
  
  var isWhitelisted = isWhitelistedAdmin(userId);
  
  return createSuccessResponse({
    userId: userId,
    isWhitelistedAdmin: isWhitelisted
  });
}

/**
 * GET ?action=health
 * 
 * Health check endpoint to verify API is working.
 * 
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function handleHealthCheck() {
  var ss = getSpreadsheet();
  var sheetsOk = ss !== null;
  
  return createSuccessResponse({
    status: 'ok',
    version: '3.0.0',
    architecture: 'hybrid',
    sheetsConnected: sheetsOk,
    timestamp: new Date().toISOString()
  });
}

// =============================================================================
// DATA ACCESS LAYER (Unchanged from original)
// =============================================================================

/** @type {Object} Cache for spreadsheet and sheet references */
var _cache = {
  spreadsheet: null,
  sheets: {}
};

/**
 * Gets the main spreadsheet (cached)
 * 
 * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet|null}
 */
function getSpreadsheet() {
  if (_cache.spreadsheet) return _cache.spreadsheet;
  
  var sheetId = PROPS.getProperty('SPREADSHEET_ID');
  if (!sheetId) {
    Logger.log('❌ SPREADSHEET_ID not configured');
    return null;
  }
  
  try {
    _cache.spreadsheet = SpreadsheetApp.openById(sheetId);
    return _cache.spreadsheet;
  } catch (err) {
    logError('getSpreadsheet', err);
    return null;
  }
}

/**
 * Gets a sheet by name (cached)
 * 
 * @param {string} sheetName - Name of the sheet
 * @returns {GoogleAppsScript.Spreadsheet.Sheet|null}
 */
function getSheet(sheetName) {
  if (_cache.sheets[sheetName]) return _cache.sheets[sheetName];
  
  var ss = getSpreadsheet();
  if (!ss) return null;
  
  var sheet = ss.getSheetByName(sheetName);
  if (sheet) {
    _cache.sheets[sheetName] = sheet;
  }
  return sheet;
}

/**
 * Gets or creates a sheet with headers
 * 
 * @param {string} sheetName - Name of the sheet
 * @param {string[]} headers - Header row values
 * @returns {GoogleAppsScript.Spreadsheet.Sheet|null}
 */
function getOrCreateSheet(sheetName, headers) {
  var sheet = getSheet(sheetName);
  if (sheet) return sheet;
  
  var ss = getSpreadsheet();
  if (!ss) return null;
  
  try {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#4285f4')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    _cache.sheets[sheetName] = sheet;
    return sheet;
  } catch (err) {
    logError('getOrCreateSheet', err);
    return null;
  }
}

/**
 * Checks if a user has already answered a question
 * 
 * @param {string} userId - The Slack user ID
 * @param {string} questionId - The question ID
 * @returns {{answered: boolean, wasCorrect: boolean, answer: string}|null}
 */
function checkDuplicateAnswer(userId, questionId) {
  var sheet = getSheet(SHEETS.RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return null;
  
  var data = sheet.getDataRange().getValues();
  
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][R_COLS.USER_ID]) === String(userId) && 
        String(data[i][R_COLS.QUESTION_ID]) === String(questionId)) {
      return {
        answered: true,
        wasCorrect: data[i][R_COLS.IS_CORRECT] === 'Yes',
        answer: data[i][R_COLS.ANSWER]
      };
    }
  }
  return null;
}

/**
 * Gets a question by ID
 * 
 * @param {string} questionId - The question ID
 * @returns {{correct: string, source: string, explanation: string}|null}
 */
function getQuestionById(questionId) {
  var sheet = getSheet(SHEETS.QUESTIONS);
  if (!sheet || sheet.getLastRow() < 2) return null;
  
  var data = sheet.getDataRange().getValues();
  
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][Q_COLS.ID]) === String(questionId)) {
      return {
        correct: String(data[i][Q_COLS.CORRECT]).toUpperCase().trim(),
        source: data[i][Q_COLS.SOURCE] || '',
        explanation: data[i][Q_COLS.EXPLANATION] || ''
      };
    }
  }
  return null;
}

/**
 * Logs a response to the Response Log sheet
 * 
 * @param {string} userId - Slack user ID
 * @param {string} username - Slack username
 * @param {string} questionId - Question ID
 * @param {string} answer - User's answer
 * @param {boolean} isCorrect - Whether the answer was correct
 */
function logResponse(userId, username, questionId, answer, isCorrect) {
  var sheet = getOrCreateSheet(SHEETS.RESPONSES, [
    'Timestamp', 'User ID', 'Username', 'Question ID', 'Answer', 'Correct'
  ]);
  
  if (!sheet) {
    logError('logResponse', 'Could not get/create Response Log sheet');
    return;
  }
  
  sheet.appendRow([
    new Date(),
    userId,
    username,
    questionId,
    answer,
    isCorrect ? 'Yes' : 'No'
  ]);
}

/**
 * Updates user's leaderboard entry and returns new stats
 * 
 * @param {string} userId - Slack user ID
 * @param {string} username - Slack username
 * @param {boolean} isCorrect - Whether the answer was correct
 * @returns {Object} New stats { correct, wrong, accuracy }
 */
function updateLeaderboardAndGetStats(userId, username, isCorrect, realName, email) {
  var sheet = getOrCreateSheet(SHEETS.LEADERBOARD, [
    'User ID', 'Username', 'Real Name', 'Email', 
    'Total Correct', 'Total Wrong', 'Accuracy %', 'Last Updated',
    'First Answer', 'Quizzes Answered'
  ]);
  
  if (!sheet) {
    logError('updateLeaderboard', 'Could not get/create Leaderboard sheet');
    return { correct: 0, wrong: 0, accuracy: 0 };
  }
  
  // Ensure new columns exist (for existing sheets)
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (headers.length < 10) {
    if (headers.indexOf('First Answer') === -1) {
      sheet.getRange(1, 9).setValue('First Answer');
    }
    if (headers.indexOf('Quizzes Answered') === -1) {
      sheet.getRange(1, 10).setValue('Quizzes Answered');
    }
  }
  
  var existing = findUserInLeaderboard(sheet, userId);
  var now = new Date();
  
  var correct, wrong, accuracy, quizzesAnswered;
  
  if (!existing) {
    // New user
    correct = isCorrect ? 1 : 0;
    wrong = isCorrect ? 0 : 1;
    accuracy = isCorrect ? 100 : 0;
    quizzesAnswered = 1;
    
    sheet.appendRow([
      userId,
      username,
      realName || '',
      email || '',
      correct,
      wrong,
      accuracy,
      now,
      now,  // First Answer
      quizzesAnswered
    ]);
  } else {
    // Update existing user
    correct = (existing.data[L_COLS.CORRECT] || 0) + (isCorrect ? 1 : 0);
    wrong = (existing.data[L_COLS.WRONG] || 0) + (isCorrect ? 0 : 1);
    accuracy = Math.round((correct / (correct + wrong)) * 100);
    quizzesAnswered = (existing.data[L_COLS.QUIZZES_ANSWERED] || 0) + 1;
    
    // Update stats
    sheet.getRange(existing.row, L_COLS.CORRECT + 1, 1, 4).setValues([
      [correct, wrong, accuracy, now]
    ]);
    
    // Update quizzes answered
    sheet.getRange(existing.row, L_COLS.QUIZZES_ANSWERED + 1).setValue(quizzesAnswered);
    
    // Update real name and email if provided (keeps profile info fresh)
    if (realName) {
      sheet.getRange(existing.row, L_COLS.REAL_NAME + 1).setValue(realName);
    }
    if (email) {
      sheet.getRange(existing.row, L_COLS.EMAIL + 1).setValue(email);
    }
  }
  
  return { correct: correct, wrong: wrong, accuracy: accuracy };
}

/**
 * Finds a user row in the leaderboard by user ID
 * 
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - The leaderboard sheet
 * @param {string} userId - The Slack user ID
 * @param {Array[]} data - Optional pre-fetched data
 * @returns {{row: number, data: Array}|null} Row number (1-based) and data, or null
 */
function findUserInLeaderboard(sheet, userId, data) {
  if (!data) {
    if (sheet.getLastRow() < 2) return null;
    data = sheet.getDataRange().getValues();
  }
  
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][L_COLS.USER_ID]) === String(userId)) {
      return { row: i + 1, data: data[i] };
    }
  }
  return null;
}

/**
 * Checks if a user is in the manual admin whitelist
 * 
 * @param {string} userId - Slack user ID
 * @returns {boolean} True if user is whitelisted
 */
function isWhitelistedAdmin(userId) {
  var adminList = PROPS.getProperty('ADMIN_USER_IDS');
  if (!adminList) return false;
  
  var admins = adminList.split(',').map(function(id) { 
    return id.trim(); 
  });
  
  return admins.indexOf(userId) > -1;
}

// =============================================================================
// ADMIN FUNCTIONS (Keep in Apps Script - run manually)
// =============================================================================

/**
 * Discovers all channels from Slack and populates the Channels sheet
 * Run this manually from Apps Script editor
 */
function discoverChannels() {
  var token = PROPS.getProperty('SLACK_BOT_TOKEN');
  
  if (!token) {
    Logger.log('❌ No Slack token found. Run setCredentials() first.');
    return;
  }
  
  Logger.log('🔍 Fetching channels from Slack...');
  
  var ss = getSpreadsheet();
  if (!ss) {
    Logger.log('❌ Could not open spreadsheet');
    return;
  }
  
  var sheet = ss.getSheetByName(SHEETS.CHANNELS);
  
  // Create sheet if it doesn't exist
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.CHANNELS);
    sheet.appendRow(['Active', 'Channel ID', 'Channel Name', 'Bot is Member?', 'Last Posted']);
    sheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  
  try {
    var channels = fetchSlackChannels(token);
    Logger.log('✅ Found ' + channels.length + ' channels');
    
    // Clear existing data (keep header)
    if (sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).clearContent();
    }
    
    // Prepare rows
    var rows = channels.map(function(ch) {
      return [
        false,
        ch.id,
        ch.name,
        ch.is_member ? 'Yes ✓' : 'No (invite bot)',
        ''
      ];
    });
    
    if (rows.length > 0) {
      sheet.getRange(2, 1, rows.length, 5).setValues(rows);
      sheet.getRange(2, 1, rows.length, 1).insertCheckboxes();
    }
    
    Logger.log('✅ Sheet updated successfully');
    
  } catch (err) {
    logError('discoverChannels', err);
  }
}

/**
 * Fetches all channels from Slack API
 * 
 * @param {string} token - Slack bot token
 * @returns {Array} Array of channel objects
 */
function fetchSlackChannels(token) {
  var url = SLACK_API.CONVERSATIONS_LIST + 
            '?types=public_channel,private_channel&exclude_archived=true&limit=1000';
  
  var response = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { 'Authorization': 'Bearer ' + token },
    muteHttpExceptions: true
  });
  
  var data = JSON.parse(response.getContentText());
  
  if (!data.ok) {
    throw new Error(data.error || 'Failed to fetch channels');
  }
  
  return data.channels
    .filter(function(ch) { return !ch.is_archived; })
    .map(function(ch) {
      return {
        id: ch.id,
        name: '#' + ch.name,
        is_member: ch.is_member || false
      };
    })
    .sort(function(a, b) {
      if (a.is_member && !b.is_member) return -1;
      if (!a.is_member && b.is_member) return 1;
      return a.name.localeCompare(b.name);
    });
}

// =============================================================================
// SETUP & CONFIGURATION
// =============================================================================

/**
 * Sets up the bot for hybrid architecture.
 * Creates only the scheduled posting trigger (no more queue processing needed!)
 */
function setup() {
  // Remove existing triggers
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    ScriptApp.deleteTrigger(trigger);
  });
  
  Logger.log('✅ Old triggers removed');
  Logger.log('');
  Logger.log('🎉 HYBRID ARCHITECTURE ACTIVE');
  Logger.log('The Cloudflare Worker now handles all Slack webhooks instantly!');
  Logger.log('');
  Logger.log('Optional: Run setupSchedule() if you want automatic daily questions');
}

/**
 * Sets up scheduled question posting (weekdays at 10 AM)
 * This posts directly to Slack (not through Worker)
 */
function setupSchedule() {
  // Remove existing posting triggers
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    var handler = trigger.getHandlerFunction();
    if (handler === 'scheduledPost') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Create weekday triggers
  ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].forEach(function(day) {
    ScriptApp.newTrigger('scheduledPost')
      .timeBased()
      .onWeekDay(ScriptApp.WeekDay[day])
      .atHour(10)
      .create();
  });
  
  Logger.log('✅ Scheduled posting: 10 AM Mon-Fri');
}

/**
 * Scheduled post function - posts question directly to Slack
 * Used by time-driven triggers for automatic daily questions
 */
function scheduledPost() {
  var token = PROPS.getProperty('SLACK_BOT_TOKEN');
  if (!token) {
    Logger.log('❌ SLACK_BOT_TOKEN not configured');
    return;
  }
  
  var today = new Date().toISOString().split('T')[0];
  var lastPostedDate = PROPS.getProperty("LAST_POST_DATE");

  if (lastPostedDate === today) {
    Logger.log("Already posted today (' + today + '). Skipping Duplicate Post");
    return;
  }

  // Get question
  var questionResponse = handleGetQuestion({ markAsAsked: 'true' });
  var questionData = JSON.parse(questionResponse.getContent());
  
  if (!questionData.success) {
    Logger.log('❌ Failed to get question: ' + questionData.error);
    return;
  }
  
  var q = questionData.data;
  
  // Get channels
  var channelsResponse = handleGetActiveChannels();
  var channelsData = JSON.parse(channelsResponse.getContent());
  
  if (!channelsData.success || channelsData.data.count === 0) {
    Logger.log('❌ No active channels');
    return;
  }
  
  // Build message blocks
  var blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: '🎯 Quiz Time!', emoji: true }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '*Q: ' + q.question + '*\n\n' +
              'A: ' + q.options.A + '\n' +
              'B: ' + q.options.B + '\n' +
              'C: ' + q.options.C + '\n' +
              'D: ' + q.options.D
      }
    },
    {
      type: 'actions',
      elements: ['A', 'B', 'C', 'D'].map(function(letter) {
        return {
          type: 'button',
          text: { type: 'plain_text', text: letter, emoji: true },
          value: JSON.stringify({ question_id: q.id, answer: letter }),
          action_id: 'answer_' + letter.toLowerCase(),
          style: 'primary'
        };
      })
    }
  ];
  
  // Post to each channel
  var results = { success: 0, failed: 0 };
  
  channelsData.data.channels.forEach(function(channel) {
    try {
      var response = UrlFetchApp.fetch('https://slack.com/api/chat.postMessage', {
        method: 'post',
        contentType: 'application/json',
        headers: { 'Authorization': 'Bearer ' + token },
        payload: JSON.stringify({
          channel: channel.id,
          blocks: blocks,
          text: '🎯 Quiz Time!'
        }),
        muteHttpExceptions: true
      });
      
      var result = JSON.parse(response.getContentText());
      if (result.ok) {
        results.success++;
        updateChannelLastPosted(channel.id);
      } else {
        results.failed++;
        Logger.log('❌ Failed to post to ' + channel.name + ': ' + result.error);
      }
    } catch (err) {
      results.failed++;
      logError('scheduledPost', err, { channel: channel.name });
    }
  });

  if (results.success > 0) {
    PROPS.setProperty('LAST_POST_DATE', today);
    PROPS.setProperty('LAST_POST_QUESTION_ID', q.id);
    Logger.log('✅ Marked ' + today + ' as posted (Question: ' + q.id + ')');
  }
  
  Logger.log('📊 Posted to ' + results.success + '/' + channelsData.data.count + ' channels');
}

/** 
 *  Updates the Last Posted TimeStamp for a channel
 * @param {String} channelId - The Channel ID
*/

function updateChannelLastPosted(channelId) {
  try {
    var sheet = getSheet(SHEETS.CHANNELS);
    if (!sheet || sheet.getLastRow() < 2) return;
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][C_COLS.CHANNEL_ID]).trim() === String(channelId).trim()) {
        sheet.getRange(i + 1, C_COLS.LAST_POSTED + 1).setValue(new Date());
        return;
      }
    }
  } catch (error) {
    Logger.log("Could not update Last Posted for channel " + error.message);
  }
}



/**
 * Sets bot credentials in script properties
 * 
 * @param {string} token - Slack bot token (xoxb-...)
 * @param {string} sheetId - Google Sheets spreadsheet ID
 * @param {string} [channelId] - Fallback channel ID (optional)
 */
function setCredentials(token, sheetId, channelId) {
  PROPS.setProperty('SLACK_BOT_TOKEN', token);
  PROPS.setProperty('SPREADSHEET_ID', sheetId);
  
  if (channelId) {
    PROPS.setProperty('SLACK_CHANNEL_ID', channelId);
  }
  
  Logger.log('✅ Credentials saved');
}

/**
 * Adds user IDs to admin whitelist
 * 
 * @param {string} userIds - Comma-separated Slack user IDs
 */
function setAdminWhitelist(userIds) {
  PROPS.setProperty('ADMIN_USER_IDS', userIds);
  Logger.log('✅ Admin whitelist updated: ' + userIds);
}

// =============================================================================
// MEMBER TRACKING & PARTICIPATION REPORTS
// =============================================================================

/**
 * Discovers all members from active channels and populates the Members sheet.
 * Run this manually or on a schedule to keep member list current.
 * 
 * Requires: users:read scope on Slack bot
 */
function discoverMembers() {
  var token = PROPS.getProperty('SLACK_BOT_TOKEN');
  if (!token) {
    Logger.log('❌ No Slack token found. Run setCredentials() first.');
    return;
  }
  
  Logger.log('🔍 Fetching members from active channels...');
  
  // Get active channels
  var channelsResponse = handleGetActiveChannels();
  var channelsData = JSON.parse(channelsResponse.getContent());
  
  if (!channelsData.success || channelsData.data.count === 0) {
    Logger.log('❌ No active channels found. Run discoverChannels() first.');
    return;
  }
  
  var ss = getSpreadsheet();
  if (!ss) {
    Logger.log('❌ Could not open spreadsheet');
    return;
  }
  
  // Delete and recreate Members sheet for clean refresh
  var existingSheet = ss.getSheetByName(SHEETS.MEMBERS);
  if (existingSheet) {
    ss.deleteSheet(existingSheet);
  }
  
  var sheet = ss.insertSheet(SHEETS.MEMBERS);
  sheet.appendRow([
    'User ID', 'Username', 'Real Name', 'Email', 
    'Channels', 'Discovered Date',
    'Has Participated', 'Last Answer Date', 'Total Answers'
  ]);
  sheet.getRange(1, 1, 1, 9).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  
  // Get participation data from Response Log
  var participationData = getParticipationData();
  
  // Collect all unique members across channels
  var uniqueMembers = {};
  var totalFound = 0;
  
  // Fetch members from each active channel
  channelsData.data.channels.forEach(function(channel) {
    try {
      var members = fetchChannelMembers(token, channel.id);
      totalFound += members.length;
      
      members.forEach(function(member) {
        if (!uniqueMembers[member.id]) {
          uniqueMembers[member.id] = {
            id: member.id,
            name: member.name,
            real_name: member.real_name || '',
            email: member.email || '',
            channels: []
          };
        }
        // Add channel to this member's list
        uniqueMembers[member.id].channels.push(channel.name);
      });
      
      Logger.log('✅ ' + channel.name + ': ' + members.length + ' members');
    } catch (err) {
      Logger.log('❌ Error fetching ' + channel.name + ': ' + err.message);
    }
  });
  
  // Convert unique members to rows
  var now = new Date();
  var memberRows = [];
  
  Object.keys(uniqueMembers).forEach(function(userId) {
    var member = uniqueMembers[userId];
    var participation = participationData[userId] || { count: 0, lastDate: null };
    
    memberRows.push([
      member.id,
      member.name,
      member.real_name,
      member.email,
      member.channels.join(', '),  // All channels in one cell
      now,
      participation.count > 0 ? 'Yes' : 'No',
      participation.lastDate || '',
      participation.count
    ]);
  });
  
  // Add all members to sheet
  if (memberRows.length > 0) {
    sheet.getRange(2, 1, memberRows.length, 9).setValues(memberRows);
  }
  
  Logger.log('📊 Found ' + totalFound + ' total memberships across channels');
  Logger.log('📊 Added ' + memberRows.length + ' unique members');
}

/**
 * Fetches members of a specific channel from Slack
 * 
 * @param {string} token - Slack bot token
 * @param {string} channelId - Channel ID
 * @returns {Array} Array of member objects
 */
function fetchChannelMembers(token, channelId) {
  var members = [];
  var cursor = '';
  
  do {
    var url = 'https://slack.com/api/conversations.members?channel=' + channelId + '&limit=200';
    if (cursor) url += '&cursor=' + encodeURIComponent(cursor);
    
    var response = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { 'Authorization': 'Bearer ' + token },
      muteHttpExceptions: true
    });
    
    var data = JSON.parse(response.getContentText());
    if (!data.ok) {
      throw new Error(data.error || 'Failed to fetch members');
    }
    
    // Fetch user details for each member
    data.members.forEach(function(userId) {
      var userInfo = fetchUserInfo(token, userId);
      if (userInfo && !userInfo.is_bot) {
        members.push(userInfo);
      }
    });
    
    cursor = data.response_metadata ? data.response_metadata.next_cursor : '';
  } while (cursor);
  
  return members;
}

/**
 * Fetches user info from Slack
 * 
 * @param {string} token - Slack bot token
 * @param {string} userId - User ID
 * @returns {Object|null} User info or null
 */
function fetchUserInfo(token, userId) {
  try {
    var response = UrlFetchApp.fetch('https://slack.com/api/users.info?user=' + userId, {
      method: 'get',
      headers: { 'Authorization': 'Bearer ' + token },
      muteHttpExceptions: true
    });
    
    var data = JSON.parse(response.getContentText());
    if (!data.ok) return null;
    
    return {
      id: data.user.id,
      name: data.user.name,
      real_name: data.user.real_name || data.user.profile.real_name || '',
      email: data.user.profile.email || '',
      is_bot: data.user.is_bot || false
    };
  } catch (err) {
    return null;
  }
}

/**
 * Gets participation data from Response Log
 * 
 * @returns {Object} Map of userId -> { count, lastDate }
 */
function getParticipationData() {
  var sheet = getSheet(SHEETS.RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return {};
  
  var data = sheet.getDataRange().getValues().slice(1);
  var participation = {};
  
  data.forEach(function(row) {
    var userId = row[R_COLS.USER_ID];
    var timestamp = row[R_COLS.TIMESTAMP];
    
    if (!participation[userId]) {
      participation[userId] = { count: 0, lastDate: null };
    }
    
    participation[userId].count++;
    
    if (!participation[userId].lastDate || timestamp > participation[userId].lastDate) {
      participation[userId].lastDate = timestamp;
    }
  });
  
  return participation;
}

/**
 * Updates participation stats in the Members sheet
 * Run this after quizzes to keep participation data current
 */
function updateMemberParticipation() {
  var sheet = getSheet(SHEETS.MEMBERS);
  if (!sheet || sheet.getLastRow() < 2) {
    Logger.log('❌ No members found. Run discoverMembers() first.');
    return;
  }
  
  var participation = getParticipationData();
  var data = sheet.getDataRange().getValues();
  
  for (var i = 1; i < data.length; i++) {
    var userId = data[i][M_COLS.USER_ID];
    var userPart = participation[userId];
    
    if (userPart) {
      sheet.getRange(i + 1, M_COLS.HAS_PARTICIPATED + 1).setValue('Yes');
      sheet.getRange(i + 1, M_COLS.LAST_ANSWER_DATE + 1).setValue(userPart.lastDate);
      sheet.getRange(i + 1, M_COLS.TOTAL_ANSWERS + 1).setValue(userPart.count);
    }
  }
  
  Logger.log('✅ Member participation updated');
}

/**
 * Generates a participation report
 * Shows who hasn't participated and engagement stats
 * 
 * @param {number} [daysSinceInactive=7] - Consider inactive if no answer in this many days
 * @returns {Object} Report data
 */
function generateParticipationReport(daysSinceInactive) {
  daysSinceInactive = daysSinceInactive || 7;
  
  var membersSheet = getSheet(SHEETS.MEMBERS);
  var responsesSheet = getSheet(SHEETS.RESPONSES);
  
  if (!membersSheet || membersSheet.getLastRow() < 2) {
    Logger.log('❌ No members found. Run discoverMembers() first.');
    return null;
  }
  
  var now = new Date();
  var cutoffDate = new Date(now.getTime() - (daysSinceInactive * 24 * 60 * 60 * 1000));
  
  var members = membersSheet.getDataRange().getValues().slice(1);
  var participation = getParticipationData();
  
  // Count unique questions asked
  var questionsAsked = countUniqueQuestions();
  
  var report = {
    generated: now.toISOString(),
    totalMembers: members.length,
    totalParticipants: 0,
    neverParticipated: [],
    inactive: [],
    active: [],
    questionsAsked: questionsAsked
  };
  
  // Build member map (already deduplicated in the sheet)
  var uniqueMembers = {};
  members.forEach(function(row) {
    var userId = row[M_COLS.USER_ID];
    uniqueMembers[userId] = {
      userId: userId,
      username: row[M_COLS.USERNAME],
      realName: row[M_COLS.REAL_NAME],
      email: row[M_COLS.EMAIL],
      channels: row[M_COLS.CHANNELS] || ''  // Already comma-separated
    };
  });
  
  report.uniqueMembers = Object.keys(uniqueMembers).length;
  
  // Categorize members
  Object.keys(uniqueMembers).forEach(function(userId) {
    var member = uniqueMembers[userId];
    var userPart = participation[userId];
    
    if (!userPart || userPart.count === 0) {
      report.neverParticipated.push({
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email,
        channels: member.channels
      });
    } else {
      report.totalParticipants++;
      var lastAnswerDate = new Date(userPart.lastDate);
      
      if (lastAnswerDate < cutoffDate) {
        report.inactive.push({
          userId: member.userId,
          username: member.username,
          realName: member.realName,
          email: member.email,
          lastAnswer: userPart.lastDate,
          daysSinceAnswer: Math.floor((now - lastAnswerDate) / (24 * 60 * 60 * 1000)),
          totalAnswers: userPart.count
        });
      } else {
        report.active.push({
          userId: member.userId,
          username: member.username,
          realName: member.realName,
          totalAnswers: userPart.count,
          lastAnswer: userPart.lastDate
        });
      }
    }
  });
  
  // Calculate participation rate
  report.participationRate = report.uniqueMembers > 0 
    ? Math.round((report.totalParticipants / report.uniqueMembers) * 100) 
    : 0;
  
  // Log summary
  Logger.log('=== PARTICIPATION REPORT ===');
  Logger.log('Generated: ' + report.generated);
  Logger.log('');
  Logger.log('📊 SUMMARY');
  Logger.log('  Total unique members: ' + report.uniqueMembers);
  Logger.log('  Total participants: ' + report.totalParticipants);
  Logger.log('  Participation rate: ' + report.participationRate + '%');
  Logger.log('  Questions asked: ' + report.questionsAsked);
  Logger.log('');
  Logger.log('🚫 NEVER PARTICIPATED (' + report.neverParticipated.length + ')');
  report.neverParticipated.forEach(function(m) {
    Logger.log('  • ' + (m.realName || m.username) + ' (' + m.email + ')');
  });
  Logger.log('');
  Logger.log('😴 INACTIVE (no answer in ' + daysSinceInactive + '+ days): ' + report.inactive.length);
  report.inactive.forEach(function(m) {
    Logger.log('  • ' + (m.realName || m.username) + ' - last answer ' + m.daysSinceAnswer + ' days ago');
  });
  Logger.log('');
  Logger.log('✅ ACTIVE: ' + report.active.length);
  
  return report;
}

/**
 * Counts unique questions that have been asked (have responses)
 * 
 * @returns {number} Count of unique questions
 */
function countUniqueQuestions() {
  var sheet = getSheet(SHEETS.RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return 0;
  
  var data = sheet.getDataRange().getValues().slice(1);
  var questions = {};
  
  data.forEach(function(row) {
    questions[row[R_COLS.QUESTION_ID]] = true;
  });
  
  return Object.keys(questions).length;
}

/**
 * API endpoint to get participation report
 * GET ?action=getParticipationReport&days=7
 */
function handleGetParticipationReport(params) {
  var days = parseInt(params.days) || 7;
  var report = generateParticipationReport(days);
  
  if (!report) {
    return createErrorResponse('No member data available. Run discoverMembers() first.', 404);
  }
  
  return createSuccessResponse(report);
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Logs an error with context
 * 
 * @param {string} functionName - Name of the function where error occurred
 * @param {Error|string} error - The error
 * @param {Object} [context] - Additional context
 */
function logError(functionName, error, context) {
  var message = '❌ Error in ' + functionName + ': ' + String(error);
  if (context) {
    message += ' | Context: ' + JSON.stringify(context);
  }
  Logger.log(message);
}

// =============================================================================
// TESTING
// =============================================================================

/**
 * Tests the API configuration
 */
function testApiConfig() {
  Logger.log('=== API Configuration Test ===\n');
  
  Logger.log('Spreadsheet: ' + (PROPS.getProperty('SPREADSHEET_ID') ? '✅ Set' : '❌ Missing'));
  Logger.log('API Keys: ' + (PROPS.getProperty('API_KEYS') ? '✅ Set' : '⚠️ Not set (all requests allowed)'));
  Logger.log('Slack Token: ' + (PROPS.getProperty('SLACK_BOT_TOKEN') ? '✅ Set' : '❌ Missing'));
  
  var ss = getSpreadsheet();
  Logger.log('Sheets Connection: ' + (ss ? '✅ Connected' : '❌ Failed'));
  
  if (ss) {
    Logger.log('\n=== Available Sheets ===');
    ss.getSheets().forEach(function(sheet) {
      Logger.log('  • ' + sheet.getName() + ' (' + sheet.getLastRow() + ' rows)');
    });
  }
}

/**
 * Tests the getQuestion endpoint
 */
function testGetQuestion() {
  var result = handleGetQuestion({ markAsAsked: 'false' });
  Logger.log(result.getContent());
}

/**
 * Tests the getLeaderboard endpoint
 */
function testGetLeaderboard() {
  var result = handleGetLeaderboard({ limit: '5' });
  Logger.log(result.getContent());
}

/**
 * Tests the getActiveChannels endpoint
 */
function testGetActiveChannels() {
  var result = handleGetActiveChannels();
  Logger.log(result.getContent());
}

/**
 * Tests the health endpoint
 */
function testHealth() {
  var result = handleHealthCheck();
  Logger.log(result.getContent());
}
