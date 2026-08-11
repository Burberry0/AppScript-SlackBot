/**
 * Test Payloads for Slack Quiz Bot
 * 
 * This file contains mock payloads for testing all Slack interactions:
 * - Slash commands (/quiz, /leaderboard, /mystats, /quiz-help)
 * - Button interactions (answer submissions)
 * - URL verification
 * - Error scenarios
 */

// =============================================================================
// SLACK SIGNING HELPERS
// =============================================================================

/**
 * Creates headers for Slack request signature verification
 * Note: For real tests, you'd compute the actual HMAC signature
 */
export function createSlackHeaders(timestamp = Math.floor(Date.now() / 1000)) {
  return {
    'X-Slack-Request-Timestamp': String(timestamp),
    'X-Slack-Signature': 'v0=test_signature', // For testing without verification
    'Content-Type': 'application/x-www-form-urlencoded'
  };
}

// =============================================================================
// SLASH COMMAND PAYLOADS
// =============================================================================

/**
 * /quiz command payload
 * Admin command to post a quiz question to active channels
 */
export const quizCommand = {
  token: 'test-token',
  team_id: 'T12345678',
  team_domain: 'test-workspace',
  channel_id: 'C12345678',
  channel_name: 'general',
  user_id: 'U12345678',
  user_name: 'testuser',
  command: '/quiz',
  text: '',
  api_app_id: 'A12345678',
  is_enterprise_install: 'false',
  response_url: 'https://hooks.slack.com/commands/T12345678/1234567890/abcdef',
  trigger_id: '1234567890.123456'
};

/**
 * /leaderboard command payload
 * Shows top 10 quiz scores
 */
export const leaderboardCommand = {
  token: 'test-token',
  team_id: 'T12345678',
  team_domain: 'test-workspace',
  channel_id: 'C12345678',
  channel_name: 'general',
  user_id: 'U12345678',
  user_name: 'testuser',
  command: '/leaderboard',
  text: '',
  api_app_id: 'A12345678',
  is_enterprise_install: 'false',
  response_url: 'https://hooks.slack.com/commands/T12345678/1234567890/abcdef',
  trigger_id: '1234567890.123456'
};

/**
 * /mystats command payload
 * Shows personal quiz stats
 */
export const myStatsCommand = {
  token: 'test-token',
  team_id: 'T12345678',
  team_domain: 'test-workspace',
  channel_id: 'C12345678',
  channel_name: 'general',
  user_id: 'U12345678',
  user_name: 'testuser',
  command: '/mystats',
  text: '',
  api_app_id: 'A12345678',
  is_enterprise_install: 'false',
  response_url: 'https://hooks.slack.com/commands/T12345678/1234567890/abcdef',
  trigger_id: '1234567890.123456'
};

/**
 * /quiz-help command payload
 * Shows help information
 */
export const helpCommand = {
  token: 'test-token',
  team_id: 'T12345678',
  team_domain: 'test-workspace',
  channel_id: 'C12345678',
  channel_name: 'general',
  user_id: 'U12345678',
  user_name: 'testuser',
  command: '/quiz-help',
  text: '',
  api_app_id: 'A12345678',
  is_enterprise_install: 'false',
  response_url: 'https://hooks.slack.com/commands/T12345678/1234567890/abcdef',
  trigger_id: '1234567890.123456'
};

/**
 * Unknown command payload (for error testing)
 */
export const unknownCommand = {
  ...quizCommand,
  command: '/unknown-command'
};

// =============================================================================
// BUTTON INTERACTION PAYLOADS
// =============================================================================

/**
 * Base button click payload structure
 */
const baseButtonPayload = {
  type: 'block_actions',
  user: {
    id: 'U12345678',
    username: 'testuser',
    name: 'Test User',
    team_id: 'T12345678'
  },
  api_app_id: 'A12345678',
  token: 'test-token',
  container: {
    type: 'message',
    message_ts: '1234567890.123456',
    channel_id: 'C12345678',
    is_ephemeral: false
  },
  channel: {
    id: 'C12345678',
    name: 'general'
  },
  message: {
    type: 'message',
    subtype: 'bot_message',
    text: '🎯 Quiz Time!',
    ts: '1234567890.123456',
    bot_id: 'B12345678'
  },
  response_url: 'https://hooks.slack.com/actions/T12345678/1234567890/abcdef',
  trigger_id: '1234567890.123456'
};

/**
 * Answer A button click
 */
export const answerButtonA = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_a',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'A', emoji: true },
      value: JSON.stringify({ question_id: 'Q001', answer: 'A' }),
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Answer B button click
 */
export const answerButtonB = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_b',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'B', emoji: true },
      value: JSON.stringify({ question_id: 'Q001', answer: 'B' }),
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Answer C button click
 */
export const answerButtonC = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_c',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'C', emoji: true },
      value: JSON.stringify({ question_id: 'Q001', answer: 'C' }),
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Answer D button click
 */
export const answerButtonD = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_d',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'D', emoji: true },
      value: JSON.stringify({ question_id: 'Q001', answer: 'D' }),
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Button click with invalid JSON value (error scenario)
 */
export const invalidButtonPayload = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_a',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'A', emoji: true },
      value: 'not-valid-json',
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Button click with missing question_id (error scenario)
 */
export const missingQuestionIdPayload = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'answer_a',
      block_id: 'answer_block',
      text: { type: 'plain_text', text: 'A', emoji: true },
      value: JSON.stringify({ answer: 'A' }), // Missing question_id
      style: 'primary',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Unknown action type (error scenario)
 */
export const unknownActionPayload = {
  ...baseButtonPayload,
  actions: [
    {
      action_id: 'unknown_action',
      block_id: 'some_block',
      text: { type: 'plain_text', text: 'Unknown', emoji: true },
      value: 'test',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ]
};

/**
 * Empty actions array (error scenario)
 */
export const emptyActionsPayload = {
  ...baseButtonPayload,
  actions: []
};

// =============================================================================
// URL VERIFICATION PAYLOAD
// =============================================================================

/**
 * Slack URL verification challenge
 * Sent when configuring the app's request URL
 */
export const urlVerification = {
  type: 'url_verification',
  challenge: 'test-challenge-token-12345',
  token: 'test-token'
};

// =============================================================================
// VIEW SUBMISSION PAYLOAD
// =============================================================================

/**
 * Modal view submission (for future modal support)
 */
export const viewSubmission = {
  type: 'view_submission',
  team: { id: 'T12345678', domain: 'test-workspace' },
  user: { id: 'U12345678', username: 'testuser' },
  view: {
    id: 'V12345678',
    type: 'modal',
    callback_id: 'quiz_modal',
    state: { values: {} }
  }
};

// =============================================================================
// APPS SCRIPT API MOCK RESPONSES
// =============================================================================

/**
 * Mock question response from Apps Script
 */
export const mockQuestion = {
  success: true,
  data: {
    id: 'Q001',
    question: 'What is the capital of France?',
    options: {
      A: 'London',
      B: 'Paris',
      C: 'Berlin',
      D: 'Madrid'
    },
    correctAnswer: 'B'
  }
};

/**
 * Mock leaderboard response from Apps Script
 */
export const mockLeaderboard = {
  success: true,
  data: {
    leaders: [
      { rank: 1, name: 'Alice', correct: 15, wrong: 2, accuracy: 88 },
      { rank: 2, name: 'Bob', correct: 12, wrong: 3, accuracy: 80 },
      { rank: 3, name: 'Charlie', correct: 10, wrong: 5, accuracy: 67 },
      { rank: 4, name: 'Diana', correct: 8, wrong: 4, accuracy: 67 },
      { rank: 5, name: 'Eve', correct: 7, wrong: 8, accuracy: 47 }
    ],
    totalPlayers: 25
  }
};

/**
 * Mock empty leaderboard response
 */
export const mockEmptyLeaderboard = {
  success: true,
  data: {
    leaders: [],
    totalPlayers: 0
  }
};

/**
 * Mock user stats response from Apps Script
 */
export const mockUserStats = {
  success: true,
  data: {
    found: true,
    name: 'Test User',
    userId: 'U12345678',
    rank: 5,
    totalPlayers: 25,
    correct: 8,
    wrong: 4,
    accuracy: 67
  }
};

/**
 * Mock new user stats (no data yet)
 */
export const mockNewUserStats = {
  success: true,
  data: {
    found: false
  }
};

/**
 * Mock active channels response from Apps Script
 */
export const mockActiveChannels = {
  success: true,
  data: {
    channels: [
      { id: 'C12345678', name: 'general' },
      { id: 'C87654321', name: 'random' }
    ],
    count: 2
  }
};

/**
 * Mock no active channels
 */
export const mockNoActiveChannels = {
  success: true,
  data: {
    channels: [],
    count: 0
  }
};

/**
 * Mock correct answer submission response
 */
export const mockCorrectAnswer = {
  success: true,
  data: {
    isCorrect: true,
    correctAnswer: 'B',
    explanation: 'Paris is the capital and largest city of France.',
    source: 'Geography 101',
    newStats: {
      correct: 9,
      wrong: 4,
      accuracy: 69
    }
  }
};

/**
 * Mock incorrect answer submission response
 */
export const mockIncorrectAnswer = {
  success: true,
  data: {
    isCorrect: false,
    correctAnswer: 'B',
    explanation: 'Paris is the capital and largest city of France.',
    source: 'Geography 101',
    newStats: {
      correct: 8,
      wrong: 5,
      accuracy: 62
    }
  }
};

/**
 * Mock duplicate answer submission response
 */
export const mockDuplicateAnswer = {
  success: true,
  data: {
    duplicate: true,
    wasCorrect: true,
    message: "You've already answered this question correctly!"
  }
};

/**
 * Mock admin check - is admin
 */
export const mockIsAdmin = {
  success: true,
  data: {
    isWhitelistedAdmin: true
  }
};

/**
 * Mock admin check - not admin
 */
export const mockNotAdmin = {
  success: true,
  data: {
    isWhitelistedAdmin: false
  }
};

/**
 * Mock health check response from Apps Script
 */
export const mockHealthCheck = {
  success: true,
  data: {
    status: 'ok',
    version: '1.0.0',
    sheetsAccess: true
  }
};

/**
 * Mock API error response
 */
export const mockApiError = {
  success: false,
  error: 'Internal server error'
};

// =============================================================================
// HELPER FUNCTIONS FOR TEST REQUESTS
// =============================================================================

/**
 * Creates a URL-encoded form body from an object
 * @param {Object} payload - The payload to encode
 * @returns {string} URL-encoded string
 */
export function encodeFormData(payload) {
  return new URLSearchParams(payload).toString();
}

/**
 * Creates a slash command request body
 * @param {Object} commandPayload - Command payload object
 * @returns {string} URL-encoded form body
 */
export function createSlashCommandBody(commandPayload) {
  return encodeFormData(commandPayload);
}

/**
 * Creates an interaction request body (with nested payload)
 * @param {Object} interactionPayload - Interaction payload object
 * @returns {string} URL-encoded form body with JSON-encoded payload
 */
export function createInteractionBody(interactionPayload) {
  return encodeFormData({
    payload: JSON.stringify(interactionPayload)
  });
}

/**
 * Creates a complete test Request object for slash commands
 * @param {Object} commandPayload - Command payload
 * @param {string} [baseUrl='http://localhost'] - Base URL
 * @returns {Request}
 */
export function createSlashCommandRequest(commandPayload, baseUrl = 'http://localhost') {
  return new Request(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...createSlackHeaders()
    },
    body: createSlashCommandBody(commandPayload)
  });
}

/**
 * Creates a complete test Request object for interactions
 * @param {Object} interactionPayload - Interaction payload
 * @param {string} [baseUrl='http://localhost'] - Base URL
 * @returns {Request}
 */
export function createInteractionRequest(interactionPayload, baseUrl = 'http://localhost') {
  return new Request(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...createSlackHeaders()
    },
    body: createInteractionBody(interactionPayload)
  });
}

// =============================================================================
// CURL COMMAND GENERATORS (for manual testing)
// =============================================================================

/**
 * Generates curl command for slash command testing
 * @param {Object} commandPayload - Command payload
 * @param {string} workerUrl - Worker URL
 * @returns {string} curl command
 */
export function generateSlashCommandCurl(commandPayload, workerUrl = 'http://localhost:8787') {
  const body = createSlashCommandBody(commandPayload);
  return `curl -X POST "${workerUrl}" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "${body}"`;
}

/**
 * Generates curl command for interaction testing
 * @param {Object} interactionPayload - Interaction payload
 * @param {string} workerUrl - Worker URL
 * @returns {string} curl command
 */
export function generateInteractionCurl(interactionPayload, workerUrl = 'http://localhost:8787') {
  const body = createInteractionBody(interactionPayload);
  return `curl -X POST "${workerUrl}" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d '${body}'`;
}

// =============================================================================
// EXPORTS SUMMARY
// =============================================================================
export default {
  // Slash commands
  quizCommand,
  leaderboardCommand,
  myStatsCommand,
  helpCommand,
  unknownCommand,
  
  // Button interactions
  answerButtonA,
  answerButtonB,
  answerButtonC,
  answerButtonD,
  invalidButtonPayload,
  missingQuestionIdPayload,
  unknownActionPayload,
  emptyActionsPayload,
  
  // Special payloads
  urlVerification,
  viewSubmission,
  
  // Mock API responses
  mockQuestion,
  mockLeaderboard,
  mockEmptyLeaderboard,
  mockUserStats,
  mockNewUserStats,
  mockActiveChannels,
  mockNoActiveChannels,
  mockCorrectAnswer,
  mockIncorrectAnswer,
  mockDuplicateAnswer,
  mockIsAdmin,
  mockNotAdmin,
  mockHealthCheck,
  mockApiError,
  
  // Helpers
  createSlackHeaders,
  encodeFormData,
  createSlashCommandBody,
  createInteractionBody,
  createSlashCommandRequest,
  createInteractionRequest,
  generateSlashCommandCurl,
  generateInteractionCurl
};
