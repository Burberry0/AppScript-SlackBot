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
  RESPONSES: 'Response Log',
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
  REAL_NAME: 2,
  USERNAME: 3,
  QUESTION_ID: 4,
  ANSWER: 5,
  IS_CORRECT: 6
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
  
  // Log the response (with real name)
  logResponse(userId, username, questionId, answer, isCorrect, realName);
  
  // Update leaderboard (with real name and email from Slack profile)
  var newStats = updateLeaderboardAndGetStats(userId, username, isCorrect, realName, email);
  
  // Update Members sheet with latest answer date
  updateMemberLastAnswer(userId);
  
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
 * @param {string} [realName] - User's real name (optional)
 */
function logResponse(userId, username, questionId, answer, isCorrect, realName) {
  var sheet = getOrCreateSheet(SHEETS.RESPONSES, [
    'Timestamp', 'User ID', 'Real Name', 'Username', 'Question ID', 'Answer', 'Correct'
  ]);
  
  if (!sheet) {
    logError('logResponse', 'Could not get/create Response Log sheet');
    return;
  }
  
  // Always check and fix headers to ensure correct structure
  var numColumns = Math.max(sheet.getLastColumn(), 7);
  var currentHeaders = sheet.getRange(1, 1, 1, numColumns).getValues()[0];
  var expectedHeaders = ['Timestamp', 'User ID', 'Real Name', 'Username', 'Question ID', 'Answer', 'Correct'];
  var hasRealNameCol = currentHeaders.indexOf('Real Name') !== -1;
  
  // Check if headers match exactly
  var headersMatch = currentHeaders.length >= 7 && 
                     String(currentHeaders[0]) === 'Timestamp' &&
                     String(currentHeaders[1]) === 'User ID' &&
                     String(currentHeaders[2]) === 'Real Name' &&
                     String(currentHeaders[3]) === 'Username' &&
                     String(currentHeaders[4]) === 'Question ID' &&
                     String(currentHeaders[5]) === 'Answer' &&
                     String(currentHeaders[6]) === 'Correct';
  
  // Migrate if headers don't match expected format
  if (!headersMatch || !hasRealNameCol) {
    // Check if we need to insert Real Name column (old format without it)
    var hasOldFormat = currentHeaders.length >= 6 && 
                       String(currentHeaders[0]) === 'Timestamp' && 
                       String(currentHeaders[1]) === 'User ID' &&
                       String(currentHeaders[2]) === 'Username' &&
                       !hasRealNameCol;
    
    if (hasOldFormat && sheet.getLastRow() > 1) {
      // Insert Real Name column after User ID (column 2, 1-based)
      // This automatically shifts existing data columns to the right
      sheet.insertColumnAfter(2);
    } else if (sheet.getLastColumn() < 7) {
      // Sheet exists but doesn't have enough columns, add them at the end
      var missingCols = 7 - sheet.getLastColumn();
      for (var i = 0; i < missingCols; i++) {
        sheet.insertColumnAfter(sheet.getLastColumn());
      }
    }
    
    // Always update headers to ensure correct format (first 7 columns)
    // Clear any extra columns beyond 7 if they exist
    if (sheet.getLastColumn() > 7) {
      sheet.deleteColumns(8, sheet.getLastColumn() - 7);
    }
    
    // Set correct headers
    sheet.getRange(1, 1, 1, 7).setValues([expectedHeaders]);
    sheet.getRange(1, 1, 1, 7)
      .setFontWeight('bold')
      .setBackground('#4285f4')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    
    // Clear cache to force fresh read next time
    _cache.sheets[SHEETS.RESPONSES] = null;
  }
  
  // Write data using explicit range to ensure correct column placement (A-G)
  var newRow = sheet.getLastRow() + 1;
  sheet.getRange(newRow, 1, 1, 7).setValues([[
    new Date(),           // Column A: Timestamp
    userId,               // Column B: User ID
    realName || '',       // Column C: Real Name
    username,             // Column D: Username
    questionId,           // Column E: Question ID
    answer,               // Column F: Answer
    isCorrect ? 'Yes' : 'No'  // Column G: Correct
  ]]);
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
 * Sets up scheduled question posting AND daily participation reports
 * HARDCODED SCHEDULE:
 *   - Quiz posting: Monday-Friday at 10:00 AM CST
 *   - Daily participation report to admin: Monday-Friday at 6:00 PM CST
 *
 * IMPORTANT: Set your Apps Script project timezone to "America/Chicago" (CST/CDT):
 *   1. Go to Project Settings (gear icon)
 *   2. Set "Time zone" to "(GMT-06:00) Central Time - Chicago"
 *
 * This ensures triggers fire at correct Central Time.
 * Duplicate prevention is handled in scheduledPost() via LAST_POST_DATE property.
 */
function setupSchedule() {
  // Remove existing posting triggers
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    var handler = trigger.getHandlerFunction();
    if (handler === 'scheduledPost' || handler === 'sendDailyParticipationToAdmin') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create MONDAY-FRIDAY triggers at 10 AM for quiz posting
  // Each trigger fires once per day at 10 AM in the script's timezone (must be CST)
  ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].forEach(function(day) {
    ScriptApp.newTrigger('scheduledPost')
      .timeBased()
      .onWeekDay(ScriptApp.WeekDay[day])
      .atHour(10)  // 10 AM in script timezone
      .create();
  });

  // Create MONDAY-FRIDAY triggers at 6 PM for daily participation report to admin
  ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].forEach(function(day) {
    ScriptApp.newTrigger('sendDailyParticipationToAdmin')
      .timeBased()
      .onWeekDay(ScriptApp.WeekDay[day])
      .atHour(18)  // 6 PM in script timezone (end of day)
      .create();
  });

  Logger.log('✅ Scheduled posting configured: Monday-Friday at 10 AM CST');
  Logger.log('✅ Daily participation reports configured: Monday-Friday at 6 PM CST');
  Logger.log('⚠️  VERIFY: Project Settings → Time zone = America/Chicago (Central Time)');
}

/**
 * Scheduled post function - posts ONE question per day to Slack channels
 *
 * DUPLICATE PREVENTION: Uses LAST_POST_DATE property to ensure only one post per day
 * - Checks if already posted today before sending
 * - Records the date after successful posting
 * - Multiple trigger fires on same day will be skipped
 *
 * This is triggered by setupSchedule() on Monday-Friday at 10 AM CST
 */
function scheduledPost() {
  var token = PROPS.getProperty('SLACK_BOT_TOKEN');
  if (!token) {
    Logger.log('❌ SLACK_BOT_TOKEN not configured');
    return;
  }

  // DUPLICATE PREVENTION: Check if already posted today
  var today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
  var lastPostedDate = PROPS.getProperty("LAST_POST_DATE");

  if (lastPostedDate === today) {
    Logger.log("✋ Already posted today (" + today + "). Skipping to prevent duplicates.");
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

  // DUPLICATE PREVENTION: Mark today as posted to prevent re-posting
  if (results.success > 0) {
    PROPS.setProperty('LAST_POST_DATE', today);
    PROPS.setProperty('LAST_POST_QUESTION_ID', q.id);
    Logger.log('✅ Marked ' + today + ' as posted (Question: ' + q.id + ')');
    Logger.log('   This prevents duplicate posts if trigger fires again today');
  }

  Logger.log('📊 Posted to ' + results.success + '/' + channelsData.data.count + ' channels');

  // Log final status
  if (results.success > 0 && results.failed === 0) {
    Logger.log('🎉 All channels posted successfully!');
  } else if (results.success > 0 && results.failed > 0) {
    Logger.log('⚠️  Partial success: ' + results.success + ' succeeded, ' + results.failed + ' failed');
  } else {
    Logger.log('❌ All channel posts failed');
  }
}

/**
 * Sends daily participation report to admin at end of day
 * Triggered automatically Monday-Friday at 6 PM CST
 *
 * Format:
 * Question ID: Q123
 * Question: What is the capital of France?
 * {participation data}
 */
function sendDailyParticipationToAdmin() {
  var token = PROPS.getProperty('SLACK_BOT_TOKEN');
  if (!token) {
    Logger.log('❌ SLACK_BOT_TOKEN not configured');
    return;
  }

  // Hardcoded admin user ID for the workspace admin (admin@example.com)
  var adminUserId = 'U0123456789';
  Logger.log('📧 Sending daily participation report to the workspace admin: ' + adminUserId);

  // Check if Members sheet exists (required for participation data)
  var membersSheet = getSheet(SHEETS.MEMBERS);
  if (!membersSheet || membersSheet.getLastRow() < 2) {
    Logger.log('⚠️ No members found. Run discoverMembers() first.');
    sendSlackDM(adminUserId, '⚠️ Cannot generate daily participation report: No member data. Run `discoverMembers()` in Apps Script.', token);
    return;
  }

  // Get unique members
  var members = membersSheet.getDataRange().getValues().slice(1);
  var uniqueMembers = {};
  members.forEach(function(row) {
    var userId = row[M_COLS.USER_ID];
    uniqueMembers[userId] = {
      userId: userId,
      username: row[M_COLS.USERNAME],
      realName: row[M_COLS.REAL_NAME],
      email: row[M_COLS.EMAIL],
      channels: row[M_COLS.CHANNELS] || ''
    };
  });

  // Get today's quiz participation
  var dailyData = getDailyQuizParticipation(uniqueMembers);

  if (!dailyData.hasRecentQuiz) {
    Logger.log('⚠️ No quiz posted today');
    sendSlackDM(adminUserId, '📊 *Daily Participation Report*\n\n⚠️ No quiz was posted today.', token);
    return;
  }

  // Build formatted message
  var message = '📊 *Daily Participation Report*\n\n';
  message += '*Question ID:* ' + dailyData.questionId + '\n';
  message += '*Question:* ' + dailyData.questionText + '\n';
  message += '*Posted:* ' + formatTime(dailyData.postedDate) + '\n\n';

  // Summary
  message += '📈 *Summary*\n';
  message += '• Participation Rate: *' + dailyData.participationRate + '%* (' + dailyData.answeredCount + '/' + dailyData.totalMembers + ')\n';
  message += '• Correct: ' + dailyData.correctCount + ' | Wrong: ' + dailyData.wrongCount + ' | Accuracy: *' + dailyData.accuracy + '%*\n';
  if (dailyData.responseWindowMinutes > 0) {
    message += '• Response Window: ' + dailyData.responseWindowMinutes + ' minutes\n';
  }
  message += '\n';

  // Who answered (limit to 10)
  message += '✅ *Answered (' + dailyData.answeredCount + '):*\n';
  var showCount = Math.min(10, dailyData.answered.length);
  for (var i = 0; i < showCount; i++) {
    var a = dailyData.answered[i];
    var emoji = a.isCorrect ? '✓' : '✗';
    var name = a.realName || a.username;
    message += emoji + ' ' + name;
    if (a.responseTimeMinutes > 0) {
      message += ' (+" + a.responseTimeMinutes + 'm)';
    }
    message += '\n';
  }
  if (dailyData.answered.length > 10) {
    message += '_...and ' + (dailyData.answered.length - 10) + ' more_\n';
  }
  message += '\n';

  // Who didn't answer (limit to 15)
  if (dailyData.notAnsweredCount > 0) {
    message += '❌ *Didn\'t Answer (' + dailyData.notAnsweredCount + '):*\n';
    var showNotAnswered = Math.min(15, dailyData.notAnswered.length);
    for (var j = 0; j < showNotAnswered; j++) {
      var na = dailyData.notAnswered[j];
      var nameNA = na.realName || na.username;
      message += '• ' + nameNA;
      if (na.email) {
        message += ' (' + na.email + ')';
      }
      message += '\n';
    }
    if (dailyData.notAnswered.length > 15) {
      message += '_...and ' + (dailyData.notAnswered.length - 15) + ' more_\n';
    }
  } else {
    message += '🎉 *Everyone answered!*\n';
  }

  // Send DM to admin
  var success = sendSlackDM(adminUserId, message, token);

  if (success) {
    Logger.log('✅ Daily participation report sent to admin');
  } else {
    Logger.log('❌ Failed to send daily participation report');
  }
}

/**
 * Sends a direct message to a Slack user
 *
 * @param {string} userId - Slack user ID
 * @param {string} message - Message text (supports markdown)
 * @param {string} token - Slack bot token
 * @returns {boolean} Success status
 */
function sendSlackDM(userId, message, token) {
  try {
    // Open a DM channel with the user
    var openResponse = UrlFetchApp.fetch('https://slack.com/api/conversations.open', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'Authorization': 'Bearer ' + token },
      payload: JSON.stringify({ users: userId }),
      muteHttpExceptions: true
    });

    var openData = JSON.parse(openResponse.getContentText());
    if (!openData.ok) {
      Logger.log('❌ Failed to open DM channel: ' + openData.error);
      return false;
    }

    var channelId = openData.channel.id;

    // Send message to the DM channel
    var messageResponse = UrlFetchApp.fetch('https://slack.com/api/chat.postMessage', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'Authorization': 'Bearer ' + token },
      payload: JSON.stringify({
        channel: channelId,
        text: message,
        mrkdwn: true
      }),
      muteHttpExceptions: true
    });

    var messageData = JSON.parse(messageResponse.getContentText());
    if (!messageData.ok) {
      Logger.log('❌ Failed to send DM: ' + messageData.error);
      return false;
    }

    return true;
  } catch (error) {
    Logger.log('❌ Error sending DM: ' + error.message);
    return false;
  }
}

/**
 * Formats ISO timestamp to readable format
 *
 * @param {string} isoString - ISO timestamp string
 * @returns {string} Formatted time
 */
function formatTime(isoString) {
  if (!isoString) return 'N/A';
  var date = new Date(isoString);
  var hours = date.getHours();
  var minutes = date.getMinutes();
  var ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 should be 12
  minutes = minutes < 10 ? '0' + minutes : minutes;
  return hours + ':' + minutes + ' ' + ampm;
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
    Logger.log("Could not update Last Posted for channel: " + error.message);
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
      // Check if it's a private channel access issue
      if (err.message.indexOf('not_in_channel') > -1 || err.message.indexOf('channel_not_found') > -1) {
        Logger.log('⚠️ ' + channel.name + ': Bot is not a member of this private channel. Invite the bot to the channel to track members.');
      } else {
        Logger.log('❌ Error fetching ' + channel.name + ': ' + err.message);
      }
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
      // Check if it's a "not_in_channel" error for private channels
      if (data.error === 'not_in_channel' || data.error === 'channel_not_found') {
        Logger.log('⚠️ Bot is not a member of this channel. Invite the bot to private channels to track members.');
        return []; // Return empty array instead of throwing
      }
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
 * Gets detailed participation data including accuracy and weekly counts
 * Optimized to avoid storing all timestamps
 * 
 * @param {Date} weekAgo - Date 7 days ago
 * @param {Date} twoWeeksAgo - Date 14 days ago
 * @param {Date} threeWeeksAgo - Date 21 days ago
 * @returns {Object} Map of userId -> { correct, total, thisWeek, lastWeek, twoWeeksAgo }
 */
function getDetailedParticipationData(weekAgo, twoWeeksAgo, threeWeeksAgo) {
  var sheet = getSheet(SHEETS.RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return {};
  
  var data = sheet.getDataRange().getValues().slice(1);
  var participation = {};
  
  data.forEach(function(row) {
    var userId = row[R_COLS.USER_ID];
    var timestamp = new Date(row[R_COLS.TIMESTAMP]);
    var isCorrect = row[R_COLS.IS_CORRECT];
    
    if (!participation[userId]) {
      participation[userId] = { 
        correct: 0, 
        total: 0,
        thisWeek: 0,
        lastWeek: 0,
        twoWeeksAgo: 0
      };
    }
    
    participation[userId].total++;
    if (isCorrect === true || isCorrect === 'Yes' || isCorrect === 'TRUE' || isCorrect === 'True' || isCorrect === 1) {
      participation[userId].correct++;
    }
    
    // Count weekly participation during the pass (more efficient)
    if (timestamp >= weekAgo) {
      participation[userId].thisWeek++;
    } else if (timestamp >= twoWeeksAgo) {
      participation[userId].lastWeek++;
    } else if (timestamp >= threeWeeksAgo) {
      participation[userId].twoWeeksAgo++;
    }
  });
  
  return participation;
}

/**
 * Updates a single member's last answer date in the Members sheet
 * Called automatically when a user submits an answer
 * 
 * @param {string} userId - Slack user ID
 */
function updateMemberLastAnswer(userId) {
  var sheet = getSheet(SHEETS.MEMBERS);
  if (!sheet || sheet.getLastRow() < 2) {
    return; // Silently fail if Members sheet doesn't exist yet
  }
  
  var data = sheet.getDataRange().getValues();
  var now = new Date();
  
  // Find the user in the Members sheet
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][M_COLS.USER_ID]) === String(userId)) {
      var row = i + 1;
      
      // Update last answer date
      sheet.getRange(row, M_COLS.LAST_ANSWER_DATE + 1).setValue(now);
      
      // Update has participated
      sheet.getRange(row, M_COLS.HAS_PARTICIPATED + 1).setValue('Yes');
      
      // Increment total answers count (more efficient than recalculating)
      var currentTotal = data[i][M_COLS.TOTAL_ANSWERS] || 0;
      sheet.getRange(row, M_COLS.TOTAL_ANSWERS + 1).setValue(currentTotal + 1);
      
      return; // Found and updated, exit
    }
  }
  
  // User not found in Members sheet - they might be new
  // This is okay, they'll be added when discoverMembers() is run
}

/**
 * Updates participation stats in the Members sheet for all members
 * Run this manually to refresh all participation data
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
 * Gets monthly participation - who answered quizzes in the last 30 days
 * 
 * @param {Object} uniqueMembers - Map of userId -> member info
 * @returns {Object} Monthly participation data
 */
function getMonthlyParticipation(uniqueMembers) {
  var now = new Date();
  var thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
  var week1Ago = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
  var week2Ago = new Date(now.getTime() - (14 * 24 * 60 * 60 * 1000));
  var week3Ago = new Date(now.getTime() - (21 * 24 * 60 * 60 * 1000));
  
  var responsesSheet = getSheet(SHEETS.RESPONSES);
  if (!responsesSheet || responsesSheet.getLastRow() < 2) {
    return {
      period: 'Last 30 days',
      totalMembers: Object.keys(uniqueMembers).length,
      participated: [],
      notParticipated: [],
      participationRate: 0,
      byWeek: {
        week1: { answered: [], count: 0 },
        week2: { answered: [], count: 0 },
        week3: { answered: [], count: 0 },
        week4: { answered: [], count: 0 }
      }
    };
  }
  
  var responses = responsesSheet.getDataRange().getValues().slice(1);
  var monthlyResponses = {};
  var weeklyResponses = {
    week1: {},
    week2: {},
    week3: {},
    week4: {}
  };
  
  // Process all responses from last 30 days
  responses.forEach(function(row) {
    var timestamp = new Date(row[R_COLS.TIMESTAMP]);
    var userId = row[R_COLS.USER_ID];
    
    if (timestamp >= thirtyDaysAgo) {
      // Track monthly participation
      if (!monthlyResponses[userId]) {
        monthlyResponses[userId] = {
          count: 0,
          firstAnswer: timestamp,
          lastAnswer: timestamp,
          answersByWeek: { week1: 0, week2: 0, week3: 0, week4: 0 }
        };
      }
      monthlyResponses[userId].count++;
      if (timestamp < monthlyResponses[userId].firstAnswer) {
        monthlyResponses[userId].firstAnswer = timestamp;
      }
      if (timestamp > monthlyResponses[userId].lastAnswer) {
        monthlyResponses[userId].lastAnswer = timestamp;
      }
      
      // Track weekly participation (count answers per week)
      if (timestamp >= week1Ago) {
        weeklyResponses.week1[userId] = true;
        monthlyResponses[userId].answersByWeek.week1++;
      } else if (timestamp >= week2Ago) {
        weeklyResponses.week2[userId] = true;
        monthlyResponses[userId].answersByWeek.week2++;
      } else if (timestamp >= week3Ago) {
        weeklyResponses.week3[userId] = true;
        monthlyResponses[userId].answersByWeek.week3++;
      } else {
        weeklyResponses.week4[userId] = true;
        monthlyResponses[userId].answersByWeek.week4++;
      }
    }
  });
  
  // Categorize members with participation patterns
  var participated = [];
  var notParticipated = [];
  var droppedOff = []; // Active early but stopped
  var consistent = []; // Active throughout
  
  Object.keys(uniqueMembers).forEach(function(userId) {
    var member = uniqueMembers[userId];
    var userData = monthlyResponses[userId];
    
    if (userData && userData.count > 0) {
      var daysSinceLastAnswer = Math.floor((now - userData.lastAnswer) / (24 * 60 * 60 * 1000));
      var daysSinceFirstAnswer = Math.floor((now - userData.firstAnswer) / (24 * 60 * 60 * 1000));
      
      // Determine participation pattern
      var pattern = 'consistent';
      var trend = 'stable';
      
      // Check if they dropped off (active early but not recently)
      var wasActiveEarly = userData.answersByWeek.week4 > 0 || userData.answersByWeek.week3 > 0;
      var isActiveNow = userData.answersByWeek.week1 > 0;
      var wasActiveMiddle = userData.answersByWeek.week2 > 0;
      
      if (wasActiveEarly && !isActiveNow && daysSinceLastAnswer >= 7) {
        pattern = 'dropped_off';
        trend = 'declining';
      } else if (isActiveNow && wasActiveEarly) {
        pattern = 'consistent';
        // Check if increasing or decreasing
        if (userData.answersByWeek.week1 >= userData.answersByWeek.week2) {
          trend = 'stable';
        } else {
          trend = 'declining';
        }
      } else if (isActiveNow && !wasActiveEarly) {
        pattern = 'newly_active';
        trend = 'increasing';
      }
      
      var userInfo = {
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email,
        quizCount: userData.count,
        firstAnswer: userData.firstAnswer.toISOString(),
        lastAnswer: userData.lastAnswer.toISOString(),
        daysSinceLastAnswer: daysSinceLastAnswer,
        daysSinceFirstAnswer: daysSinceFirstAnswer,
        pattern: pattern,
        trend: trend,
        answersByWeek: userData.answersByWeek
      };
      
      participated.push(userInfo);
      
      // Categorize further
      if (pattern === 'dropped_off') {
        droppedOff.push(userInfo);
      } else if (pattern === 'consistent' && trend === 'stable') {
        consistent.push(userInfo);
      }
    } else {
      notParticipated.push({
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email
      });
    }
  });
  
  // Build weekly breakdown
  var byWeek = {
    week1: {
      answered: Object.keys(uniqueMembers).filter(function(userId) {
        return weeklyResponses.week1[userId] === true;
      }).map(function(userId) {
        return uniqueMembers[userId];
      }),
      count: Object.keys(weeklyResponses.week1).length
    },
    week2: {
      answered: Object.keys(uniqueMembers).filter(function(userId) {
        return weeklyResponses.week2[userId] === true;
      }).map(function(userId) {
        return uniqueMembers[userId];
      }),
      count: Object.keys(weeklyResponses.week2).length
    },
    week3: {
      answered: Object.keys(uniqueMembers).filter(function(userId) {
        return weeklyResponses.week3[userId] === true;
      }).map(function(userId) {
        return uniqueMembers[userId];
      }),
      count: Object.keys(weeklyResponses.week3).length
    },
    week4: {
      answered: Object.keys(uniqueMembers).filter(function(userId) {
        return weeklyResponses.week4[userId] === true;
      }).map(function(userId) {
        return uniqueMembers[userId];
      }),
      count: Object.keys(weeklyResponses.week4).length
    }
  };
  
  var totalMembers = Object.keys(uniqueMembers).length;
  var participationRate = totalMembers > 0 
    ? Math.round((participated.length / totalMembers) * 100) 
    : 0;
  
  return {
    period: 'Last 30 days',
    totalMembers: totalMembers,
    participated: participated,
    notParticipated: notParticipated,
    droppedOff: droppedOff, // Active early but stopped
    consistent: consistent, // Active throughout
    participationRate: participationRate,
    participatedCount: participated.length,
    notParticipatedCount: notParticipated.length,
    droppedOffCount: droppedOff.length,
    consistentCount: consistent.length,
    byWeek: byWeek
  };
}

/**
 * ENHANCED: Gets daily quiz participation - FOCUSED ON NON-RESPONDERS
 *
 * Identifies today's quiz question and returns detailed lists of:
 * - Who answered (with correctness and response time)
 * - Who DID NOT answer (KEY METRIC - for follow-up and engagement)
 *
 * @param {Object} uniqueMembers - Map of userId -> member info
 * @returns {Object} Enhanced daily quiz participation data with non-responder focus
 */
function getDailyQuizParticipation(uniqueMembers) {
  var now = new Date();
  var todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0); // Start of today
  var oneDayAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

  var responsesSheet = getSheet(SHEETS.RESPONSES);
  if (!responsesSheet || responsesSheet.getLastRow() < 2) {
    return {
      hasRecentQuiz: false,
      questionId: null,
      questionText: null,
      postedDate: null,
      answered: [],
      notAnswered: [],
      participationRate: 0,
      totalMembers: Object.keys(uniqueMembers).length,
      answeredCount: 0,
      notAnsweredCount: Object.keys(uniqueMembers).length
    };
  }

  // Get all responses from last 24 hours
  var responses = responsesSheet.getDataRange().getValues().slice(1);
  var recentResponses = [];
  var questionIds = {};

  responses.forEach(function(row) {
    var timestamp = new Date(row[R_COLS.TIMESTAMP]);
    if (timestamp >= oneDayAgo) {
      var questionId = String(row[R_COLS.QUESTION_ID]);
      var isCorrect = row[R_COLS.IS_CORRECT];
      recentResponses.push({
        userId: row[R_COLS.USER_ID],
        questionId: questionId,
        timestamp: timestamp,
        isCorrect: (isCorrect === 'Yes' || isCorrect === true || isCorrect === 'TRUE'),
        answer: row[R_COLS.ANSWER]
      });
      questionIds[questionId] = true;
    }
  });

  // Find the most recent question (prioritize today, then most answered in last 24h)
  var todayResponses = recentResponses.filter(function(r) {
    return r.timestamp >= todayStart;
  });

  var questionCounts = {};
  var targetResponses = todayResponses.length > 0 ? todayResponses : recentResponses;

  targetResponses.forEach(function(r) {
    questionCounts[r.questionId] = (questionCounts[r.questionId] || 0) + 1;
  });

  var mostRecentQuestionId = null;
  var maxCount = 0;
  Object.keys(questionCounts).forEach(function(qId) {
    if (questionCounts[qId] > maxCount) {
      maxCount = questionCounts[qId];
      mostRecentQuestionId = qId;
    }
  });
  
  if (!mostRecentQuestionId) {
    return {
      hasRecentQuiz: false,
      questionId: null,
      questionText: null,
      postedDate: null,
      answered: [],
      notAnswered: [],
      participationRate: 0
    };
  }
  
  // Get question text
  var questionText = 'Question ' + mostRecentQuestionId;
  var questionsSheet = getSheet(SHEETS.QUESTIONS);
  if (questionsSheet) {
    var qData = questionsSheet.getDataRange().getValues();
    for (var i = 1; i < qData.length; i++) {
      if (String(qData[i][Q_COLS.ID]) === mostRecentQuestionId) {
        questionText = String(qData[i][Q_COLS.QUESTION]);
        break;
      }
    }
  }
  
  // ENHANCED: Track who answered with detailed response data
  var answeredUsers = {}; // userId -> response details
  var postedDate = null;
  var earliestResponseTime = null;
  var latestResponseTime = null;
  var correctCount = 0;
  var wrongCount = 0;

  recentResponses.forEach(function(r) {
    if (r.questionId === mostRecentQuestionId) {
      // Track each user's response (only first response counts if multiple)
      if (!answeredUsers[r.userId]) {
        answeredUsers[r.userId] = {
          timestamp: r.timestamp,
          isCorrect: r.isCorrect,
          answer: r.answer
        };

        if (r.isCorrect) {
          correctCount++;
        } else {
          wrongCount++;
        }
      }

      // Track posting time (earliest response is approximate post time)
      if (!postedDate || r.timestamp < postedDate) {
        postedDate = r.timestamp;
      }
      if (!earliestResponseTime || r.timestamp < earliestResponseTime) {
        earliestResponseTime = r.timestamp;
      }
      if (!latestResponseTime || r.timestamp > latestResponseTime) {
        latestResponseTime = r.timestamp;
      }
    }
  });

  // CATEGORIZE: ANSWERED vs NOT ANSWERED (primary focus for follow-up)
  var answered = [];
  var notAnswered = [];

  Object.keys(uniqueMembers).forEach(function(userId) {
    var member = uniqueMembers[userId];
    var response = answeredUsers[userId];

    if (response) {
      // User ANSWERED - include response details
      answered.push({
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email,
        answeredAt: response.timestamp.toISOString(),
        isCorrect: response.isCorrect,
        answer: response.answer,
        // Calculate response time (minutes since earliest response)
        responseTimeMinutes: earliestResponseTime
          ? Math.round((response.timestamp - earliestResponseTime) / (60 * 1000))
          : 0
      });
    } else {
      // User DID NOT ANSWER - this is what we want to track for follow-up!
      notAnswered.push({
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email,
        channels: member.channels // Include channels for outreach
      });
    }
  });

  // Sort notAnswered by name for easier reading
  notAnswered.sort(function(a, b) {
    var nameA = (a.realName || a.username || '').toLowerCase();
    var nameB = (b.realName || b.username || '').toLowerCase();
    return nameA.localeCompare(nameB);
  });

  // Sort answered by response time (fastest first)
  answered.sort(function(a, b) {
    return a.responseTimeMinutes - b.responseTimeMinutes;
  });

  var totalMembers = Object.keys(uniqueMembers).length;
  var participationRate = totalMembers > 0
    ? Math.round((answered.length / totalMembers) * 100)
    : 0;
  var accuracy = answered.length > 0
    ? Math.round((correctCount / answered.length) * 100)
    : 0;

  return {
    hasRecentQuiz: true,
    questionId: mostRecentQuestionId,
    questionText: questionText,
    postedDate: postedDate ? postedDate.toISOString() : null,
    // ENHANCED: Include response time window
    earliestResponse: earliestResponseTime ? earliestResponseTime.toISOString() : null,
    latestResponse: latestResponseTime ? latestResponseTime.toISOString() : null,
    responseWindowMinutes: (earliestResponseTime && latestResponseTime)
      ? Math.round((latestResponseTime - earliestResponseTime) / (60 * 1000))
      : 0,
    // WHO ANSWERED - with detailed response data
    answered: answered,
    answeredCount: answered.length,
    correctCount: correctCount,
    wrongCount: wrongCount,
    accuracy: accuracy,
    // WHO DID NOT ANSWER - primary focus for engagement follow-up
    notAnswered: notAnswered,
    notAnsweredCount: notAnswered.length,
    // Summary stats
    participationRate: participationRate,
    totalMembers: totalMembers
  };
}

/**
 * Gets daily participation trends - participation by day for last 7 days
 * 
 * @param {Object} uniqueMembers - Map of userId -> member info
 * @returns {Object} Daily participation trends
 */
function getDailyParticipationTrends(uniqueMembers) {
  var now = new Date();
  var sevenDaysAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
  
  var responsesSheet = getSheet(SHEETS.RESPONSES);
  if (!responsesSheet || responsesSheet.getLastRow() < 2) {
    return {
      period: 'Last 7 days',
      days: [],
      averageParticipationRate: 0,
      totalMembers: Object.keys(uniqueMembers).length
    };
  }
  
  var responses = responsesSheet.getDataRange().getValues().slice(1);
  var dailyData = {};
  
  // Initialize last 7 days
  for (var i = 0; i < 7; i++) {
    var date = new Date(now);
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);
    var dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD
    dailyData[dateKey] = {
      date: dateKey,
      dateObj: date,
      answered: {},
      answeredCount: 0,
      notAnswered: [],
      participationRate: 0
    };
  }
  
  // Process responses from last 7 days
  responses.forEach(function(row) {
    var timestamp = new Date(row[R_COLS.TIMESTAMP]);
    var userId = row[R_COLS.USER_ID];
    
    if (timestamp >= sevenDaysAgo) {
      var dateKey = timestamp.toISOString().split('T')[0];
      if (dailyData[dateKey]) {
        dailyData[dateKey].answered[userId] = true;
      }
    }
  });
  
  // Calculate participation for each day
  var totalMembers = Object.keys(uniqueMembers).length;
  var days = [];
  var totalRate = 0;
  
  // Sort days (most recent first)
  var sortedDates = Object.keys(dailyData).sort().reverse();
  
  sortedDates.forEach(function(dateKey) {
    var dayData = dailyData[dateKey];
    dayData.answeredCount = Object.keys(dayData.answered).length;
    dayData.participationRate = totalMembers > 0 
      ? Math.round((dayData.answeredCount / totalMembers) * 100) 
      : 0;
    
    // Find who didn't answer on this day
    Object.keys(uniqueMembers).forEach(function(userId) {
      if (!dayData.answered[userId]) {
        var member = uniqueMembers[userId];
        dayData.notAnswered.push({
          userId: member.userId,
          username: member.username,
          realName: member.realName,
          email: member.email
        });
      }
    });
    
    // Format date for display
    var dateObj = dayData.dateObj;
    var dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dateObj.getDay()];
    var month = dateObj.getMonth() + 1;
    var day = dateObj.getDate();
    dayData.displayDate = dayName + ' ' + month + '/' + day;
    
    days.push(dayData);
    totalRate += dayData.participationRate;
  });
  
  var averageParticipationRate = days.length > 0 
    ? Math.round(totalRate / days.length) 
    : 0;
  
  return {
    period: 'Last 7 days',
    days: days,
    averageParticipationRate: averageParticipationRate,
    totalMembers: totalMembers
  };
}

/**
 * ENHANCED: Generates a comprehensive participation report
 *
 * Provides THREE levels of participation analysis:
 *
 * 1. **DAILY** - Today's quiz (via dailyQuiz property):
 *    - Identifies the specific quiz question posted today
 *    - Lists who answered (with correctness, response time)
 *    - Lists who DID NOT answer (primary focus for immediate follow-up)
 *    - Includes response window, accuracy rate
 *
 * 2. **WEEKLY** - Last 7 days (via dailyTrends property):
 *    - Daily breakdown for each of the last 7 days
 *    - Who didn't answer each specific day
 *    - Participation rate trend (improving/declining)
 *    - Average participation rate across the week
 *
 * 3. **MONTHLY** - Last 30 days (via monthly property):
 *    - Who participated vs didn't participate in last 30 days
 *    - Who dropped off (was active early but stopped)
 *    - Who is consistent (active throughout)
 *    - Weekly breakdown (week 1, 2, 3, 4)
 *
 * @param {number} [daysSinceInactive=7] - Consider inactive if no answer in this many days
 * @returns {Object} Enhanced report with daily, weekly, and monthly analysis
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
  
  // Calculate weekly stats dates
  var weekAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
  var twoWeeksAgo = new Date(now.getTime() - (14 * 24 * 60 * 60 * 1000));
  var threeWeeksAgo = new Date(now.getTime() - (21 * 24 * 60 * 60 * 1000));
  
  // Get detailed participation (optimized - calculates weekly stats during pass)
  var detailedParticipation = getDetailedParticipationData(weekAgo, twoWeeksAgo, threeWeeksAgo);
  
  // Count unique questions asked
  var questionsAsked = countUniqueQuestions();
  
  var report = {
    generated: now.toISOString(),
    totalMembers: members.length,
    totalParticipants: 0,
    neverParticipated: [],
    inactive: [],
    active: [],
    // Enhanced categorization
    inactiveByTier: {
      recent: [],      // 1-3 days
      short: [],       // 4-7 days
      medium: [],      // 8-14 days
      long: [],        // 15-30 days
      veryLong: []     // 30+ days
    },
    questionsAsked: questionsAsked,
    weeklyStats: {
      thisWeek: 0,
      lastWeek: 0,
      twoWeeksAgo: 0
    },
    averageAccuracy: 0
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
  
  var totalCorrect = 0;
  var totalAnswers = 0;
  
  // Categorize members with enhanced analysis
  Object.keys(uniqueMembers).forEach(function(userId) {
    var member = uniqueMembers[userId];
    var userPart = participation[userId];
    var detailedPart = detailedParticipation[userId] || { correct: 0, total: 0, answers: [] };
    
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
      totalCorrect += detailedPart.correct || 0;
      totalAnswers += detailedPart.total || userPart.count;
      
      var lastAnswerDate = new Date(userPart.lastDate);
      var daysSince = Math.floor((now - lastAnswerDate) / (24 * 60 * 60 * 1000));
      
      // Add weekly participation counts (already calculated in getDetailedParticipationData)
      report.weeklyStats.thisWeek += detailedPart.thisWeek || 0;
      report.weeklyStats.lastWeek += detailedPart.lastWeek || 0;
      report.weeklyStats.twoWeeksAgo += detailedPart.twoWeeksAgo || 0;
      
      var memberData = {
        userId: member.userId,
        username: member.username,
        realName: member.realName,
        email: member.email,
        lastAnswer: userPart.lastDate,
        daysSinceAnswer: daysSince,
        totalAnswers: userPart.count,
        accuracy: detailedPart.total > 0 
          ? Math.round((detailedPart.correct / detailedPart.total) * 100) 
          : 0
      };
      
      if (lastAnswerDate < cutoffDate) {
        // Categorize by inactivity tier
        if (daysSince <= 3) {
          report.inactiveByTier.recent.push(memberData);
        } else if (daysSince <= 7) {
          report.inactiveByTier.short.push(memberData);
        } else if (daysSince <= 14) {
          report.inactiveByTier.medium.push(memberData);
        } else if (daysSince <= 30) {
          report.inactiveByTier.long.push(memberData);
        } else {
          report.inactiveByTier.veryLong.push(memberData);
        }
        
        // Also add to general inactive list
        report.inactive.push(memberData);
      } else {
        report.active.push(memberData);
      }
    }
  });
  
  // Calculate participation rate
  report.participationRate = report.uniqueMembers > 0 
    ? Math.round((report.totalParticipants / report.uniqueMembers) * 100) 
    : 0;
  
  // Calculate average accuracy
  report.averageAccuracy = totalAnswers > 0 
    ? Math.round((totalCorrect / totalAnswers) * 100) 
    : 0;
  
  // Get daily quiz participation (last 24 hours)
  var dailyQuizData = getDailyQuizParticipation(uniqueMembers);
  report.dailyQuiz = dailyQuizData;
  
  // Get daily participation trends (last 7 days)
  var dailyTrends = getDailyParticipationTrends(uniqueMembers);
  report.dailyTrends = dailyTrends;
  
  // Get monthly participation (last 30 days)
  var monthlyData = getMonthlyParticipation(uniqueMembers);
  report.monthly = monthlyData;
  
  // Log summary
  Logger.log('=== ENHANCED PARTICIPATION REPORT ===');
  Logger.log('Generated: ' + report.generated);
  Logger.log('');
  Logger.log('📊 SUMMARY');
  Logger.log('  Total unique members: ' + report.uniqueMembers);
  Logger.log('  Total participants: ' + report.totalParticipants);
  Logger.log('  Participation rate: ' + report.participationRate + '%');
  Logger.log('  Questions asked: ' + report.questionsAsked);
  if (report.averageAccuracy) {
    Logger.log('  Average accuracy: ' + report.averageAccuracy + '%');
  }
  Logger.log('');
  
  if (report.weeklyStats) {
    Logger.log('📅 WEEKLY TRENDS');
    Logger.log('  This week: ' + report.weeklyStats.thisWeek + ' answers');
    Logger.log('  Last week: ' + report.weeklyStats.lastWeek + ' answers');
    Logger.log('  Two weeks ago: ' + report.weeklyStats.twoWeeksAgo + ' answers');
    Logger.log('');
  }
  
  Logger.log('🚫 NEVER PARTICIPATED (' + report.neverParticipated.length + ')');
  report.neverParticipated.forEach(function(m) {
    Logger.log('  • ' + (m.realName || m.username) + ' (' + m.email + ')');
  });
  Logger.log('');
  
  if (report.inactiveByTier) {
    Logger.log('😴 INACTIVE BY TIER:');
    if (report.inactiveByTier.recent.length > 0) {
      Logger.log('  🟡 Recent (1-3 days): ' + report.inactiveByTier.recent.length);
    }
    if (report.inactiveByTier.short.length > 0) {
      Logger.log('  🟠 Short (4-7 days): ' + report.inactiveByTier.short.length);
    }
    if (report.inactiveByTier.medium.length > 0) {
      Logger.log('  🔴 Medium (8-14 days): ' + report.inactiveByTier.medium.length);
    }
    if (report.inactiveByTier.long.length > 0) {
      Logger.log('  🔴 Long (15-30 days): ' + report.inactiveByTier.long.length);
    }
    if (report.inactiveByTier.veryLong.length > 0) {
      Logger.log('  ⚫ Very Long (30+ days): ' + report.inactiveByTier.veryLong.length);
    }
  } else {
    Logger.log('😴 INACTIVE (no answer in ' + daysSinceInactive + '+ days): ' + report.inactive.length);
    report.inactive.forEach(function(m) {
      Logger.log('  • ' + (m.realName || m.username) + ' - last answer ' + m.daysSinceAnswer + ' days ago');
    });
  }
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
