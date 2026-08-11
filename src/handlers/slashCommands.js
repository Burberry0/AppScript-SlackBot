/**
 * Slash Command Handlers
 * 
 * Handles all Slack slash commands:
 * - /quiz - Post a quiz question (admin only)
 * - /leaderboard - View top scores
 * - /mystats - View personal stats
 * - /quiz-help - Show help
 * - /participation - View participation report (admin only)
 */

import { createAppsScriptClient } from '../services/appsScript.js';
import { postToChannels, isSlackAdmin } from '../services/slack.js';
import {
  buildQuestionMessage,
  buildLeaderboardMessage,
  buildStatsMessage,
  buildHelpMessage,
  buildErrorMessage,
  buildQuizPostedMessage,
  buildUnauthorizedMessage,
  buildParticipationReportMessage
} from '../utils/slack.js';

/**
 * Checks if a user is an admin (Slack workspace admin OR whitelisted)
 * @param {string} userId - Slack user ID
 * @param {Object} env - Environment variables
 * @returns {Promise<boolean>} True if user is admin
 */
async function checkIsAdmin(userId, env) {
  // First check: Slack workspace admin
  if (env.SLACK_BOT_TOKEN) {
    const isSlackWorkspaceAdmin = await isSlackAdmin(userId, env.SLACK_BOT_TOKEN);
    if (isSlackWorkspaceAdmin) {
      return true;
    }
  }
  
  // Second check: Apps Script whitelist
  try {
    const appsScript = createAppsScriptClient(env);
    const adminResult = await appsScript.checkAdmin(userId);
    return adminResult.isWhitelistedAdmin === true;
  } catch (e) {
    console.error('Admin check error:', e);
    return false;
  }
}

/**
 * Routes slash commands to appropriate handlers
 * @param {Object} payload - Parsed slash command payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context (for waitUntil)
 * @returns {Promise<Object>} Slack response
 */
export async function handleSlashCommand(payload, env, ctx) {
  const command = payload.command;

  switch (command) {
    case '/quiz':
      return handleQuizCommand(payload, env, ctx);
    
    case '/leaderboard':
      return handleLeaderboardCommand(payload, env, ctx);
    
    case '/mystats':
      return handleMyStatsCommand(payload, env, ctx);
    
    case '/quiz-help':
      return buildHelpMessage();
    
    case '/participation':
      return handleParticipationCommand(payload, env, ctx);
    
    default:
      return buildErrorMessage(`Unknown command: ${command}. Try /quiz-help`);
  }
}

/**
 * Handles /quiz command - posts a question to active channels
 * Admin only
 * 
 * Uses deferred response pattern to avoid Slack's 3-second timeout:
 * 1. Immediately acknowledge the request
 * 2. Process in background using ctx.waitUntil() and send result via response_url
 * 
 * @param {Object} payload - Slash command payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleQuizCommand(payload, env, ctx) {
  const userId = payload.user_id;
  const responseUrl = payload.response_url;

  // Use ctx.waitUntil to process in background after returning response
  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(processQuizInBackground(userId, responseUrl, env));
  } else {
    // Fallback for testing - just run it (may timeout)
    processQuizInBackground(userId, responseUrl, env);
  }
  
  return {
    response_type: 'ephemeral',
    text: '⏳ Posting quiz question... Please wait a moment.'
  };
}

/**
 * Process quiz posting in background and send result via response_url
 */
async function processQuizInBackground(userId, responseUrl, env) {
  try {
    const appsScript = createAppsScriptClient(env);
    
    // Check if user is admin
    const isAdmin = await checkIsAdmin(userId, env);
    
    if (!isAdmin) {
      await sendToResponseUrl(responseUrl, buildUnauthorizedMessage());
      return;
    }

    // Get a random question (marks it as asked)
    const question = await appsScript.getQuestion(true);

    // Get active channels
    const channelsData = await appsScript.getActiveChannels();
    
    if (channelsData.count === 0) {
      await sendToResponseUrl(responseUrl, buildErrorMessage(
        'No active channels configured. ' +
        'Run discoverChannels() in Apps Script, then check the Active box for desired channels.'
      ));
      return;
    }

    // Build the question message
    const message = buildQuestionMessage(question);

    // Post to all active channels
    const results = await postToChannels(
      channelsData.channels,
      message,
      env.SLACK_BOT_TOKEN
    );

    // Log results
    console.log(`Quiz posted: ${results.success}/${channelsData.count} channels`);
    if (results.errors.length > 0) {
      console.error('Posting errors:', results.errors);
    }

    // Check for private channel errors
    const privateChannelErrors = results.errors.filter(e => 
      e.error && e.error.includes('not a member of this private channel')
    );

    await sendToResponseUrl(responseUrl, buildQuizPostedMessage(
      results.success, 
      channelsData.count,
      privateChannelErrors.length > 0 ? privateChannelErrors : null
    ));

  } catch (error) {
    console.error('Quiz command error:', error);
    await sendToResponseUrl(responseUrl, buildErrorMessage('Failed to post question. Please try again.'));
  }
}

/**
 * Send a message to Slack's response_url
 */
async function sendToResponseUrl(responseUrl, message) {
  if (!responseUrl) return;
  
  try {
    await fetch(responseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...message,
        replace_original: true
      })
    });
  } catch (error) {
    console.error('Failed to send to response_url:', error);
  }
}

/**
 * Handles /leaderboard command - shows top scores
 * Uses deferred response pattern to avoid Slack's 3-second timeout
 * 
 * @param {Object} payload - Slash command payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleLeaderboardCommand(payload, env, ctx) {
  const userId = payload.user_id;
  const responseUrl = payload.response_url;

  // Use ctx.waitUntil to process in background after returning response
  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(processLeaderboardInBackground(responseUrl, env));
  } else {
    // Fallback for testing - just run it (may timeout)
    processLeaderboardInBackground(responseUrl, env);
  }
  
  return {
    response_type: 'ephemeral',
    text: '⏳ Loading leaderboard... Please wait a moment.'
  };
}

/**
 * Process leaderboard in background and send result via response_url
 */
async function processLeaderboardInBackground(responseUrl, env) {
  try {
    const appsScript = createAppsScriptClient(env);
    const data = await appsScript.getLeaderboard(10);
    await sendToResponseUrl(responseUrl, buildLeaderboardMessage(data));
  } catch (error) {
    console.error('Leaderboard command error:', error);
    await sendToResponseUrl(responseUrl, buildErrorMessage('Failed to load leaderboard. Please try again.'));
  }
}

/**
 * Handles /mystats command - shows user's personal stats
 * Uses deferred response pattern to avoid Slack's 3-second timeout
 * 
 * @param {Object} payload - Slash command payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleMyStatsCommand(payload, env, ctx) {
  const userId = payload.user_id;
  const responseUrl = payload.response_url;

  // Use ctx.waitUntil to process in background after returning response
  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(processStatsInBackground(userId, responseUrl, env));
  } else {
    // Fallback for testing - just run it (may timeout)
    processStatsInBackground(userId, responseUrl, env);
  }
  
  return {
    response_type: 'ephemeral',
    text: '⏳ Loading your stats... Please wait a moment.'
  };
}

/**
 * Process stats in background and send result via response_url
 */
async function processStatsInBackground(userId, responseUrl, env) {
  try {
    const appsScript = createAppsScriptClient(env);
    const data = await appsScript.getUserStats(userId);
    await sendToResponseUrl(responseUrl, buildStatsMessage(data));
  } catch (error) {
    console.error('Stats command error:', error);
    await sendToResponseUrl(responseUrl, buildErrorMessage('Failed to load your stats. Please try again.'));
  }
}

/**
 * Handles /participation command - shows who's not completing quizzes
 * Admin only
 * 
 * @param {Object} payload - Slash command payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleParticipationCommand(payload, env, ctx) {
  const userId = payload.user_id;
  const responseUrl = payload.response_url;

  // Use ctx.waitUntil to process in background (report can take time)
  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(processParticipationInBackground(userId, responseUrl, env));
  } else {
    processParticipationInBackground(userId, responseUrl, env);
  }
  
  return {
    response_type: 'ephemeral',
    text: '⏳ Generating participation report... Please wait a moment.'
  };
}

/**
 * Process participation report in background and send via response_url
 */
async function processParticipationInBackground(userId, responseUrl, env) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin(userId, env);
    
    if (!isAdmin) {
      await sendToResponseUrl(responseUrl, buildUnauthorizedMessage());
      return;
    }
    
    const appsScript = createAppsScriptClient(env);

    // Get participation report (7 days = inactive threshold)
    const report = await appsScript.getParticipationReport(7);
    
    await sendToResponseUrl(responseUrl, buildParticipationReportMessage(report));

  } catch (error) {
    console.error('Participation command error:', error);
    await sendToResponseUrl(responseUrl, buildErrorMessage(
      'Failed to generate report. Make sure you\'ve run discoverMembers() in Apps Script first.'
    ));
  }
}

