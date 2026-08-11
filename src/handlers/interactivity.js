/**
 * Interactivity Handler
 * 
 * Handles Slack interactive components:
 * - Button clicks (answer submissions)
 * - Other interactive elements
 * 
 * Uses deferred response pattern to avoid Slack's 3-second timeout.
 */

import { createAppsScriptClient } from '../services/appsScript.js';
import { sendResponse, getUserProfile } from '../services/slack.js';
import { buildAnswerFeedback, buildErrorMessage } from '../utils/slack.js';

/**
 * Handles interactive payloads (button clicks, etc.)
 * 
 * @param {Object} payload - Parsed interaction payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context (for waitUntil)
 * @returns {Promise<Object>} Slack response
 */
export async function handleInteraction(payload, env, ctx) {
  const type = payload.type;

  switch (type) {
    case 'block_actions':
      return handleBlockActions(payload, env, ctx);
    
    case 'view_submission':
      // Handle modal submissions if needed
      return { response_action: 'clear' };
    
    default:
      console.log('Unknown interaction type:', type);
      return buildErrorMessage('Unknown interaction type');
  }
}

/**
 * Handles block actions (button clicks)
 * 
 * @param {Object} payload - Block actions payload
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleBlockActions(payload, env, ctx) {
  const actions = payload.actions;
  
  if (!actions || actions.length === 0) {
    return buildErrorMessage('No action provided');
  }

  const action = actions[0];
  const actionId = action.action_id;

  // Check if this is an answer button
  if (actionId.startsWith('answer_')) {
    return handleAnswerButton(payload, action, env, ctx);
  }

  console.log('Unknown action:', actionId);
  return buildErrorMessage('Unknown action');
}

/**
 * Handles answer button clicks
 * 
 * Uses deferred response: returns immediate acknowledgment,
 * processes in background, sends result via response_url.
 * 
 * @param {Object} payload - Full interaction payload
 * @param {Object} action - The specific action
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Object>} Slack response
 */
async function handleAnswerButton(payload, action, env, ctx) {
  const user = payload.user;
  const responseUrl = payload.response_url;

  // Parse button value
  let buttonValue;
  try {
    buttonValue = JSON.parse(action.value);
  } catch (error) {
    console.error('Failed to parse button value:', action.value);
    return buildErrorMessage('Invalid button data');
  }

  const { question_id: questionId, answer } = buttonValue;

  if (!questionId || !answer) {
    return buildErrorMessage('Missing question ID or answer');
  }

  // Process in background and send result via response_url
  const backgroundTask = processAnswerInBackground(
    user,
    questionId,
    answer,
    responseUrl,
    env
  );

  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(backgroundTask);
  } else {
    // Fallback for testing
    backgroundTask;
  }

  // Return immediate acknowledgment
  return {
    response_type: 'ephemeral',
    text: `⏳ Checking your answer...`
  };
}

/**
 * Process answer submission in background and send result via response_url
 */
async function processAnswerInBackground(user, questionId, answer, responseUrl, env) {
  try {
    const appsScript = createAppsScriptClient(env);

    // Fetch user profile for real name and email
    let userProfile = null;
    if (env.SLACK_BOT_TOKEN) {
      userProfile = await getUserProfile(user.id, env.SLACK_BOT_TOKEN);
    }

    // Submit the answer with profile info
    const result = await appsScript.submitAnswer(
      user.id,
      questionId,
      answer,
      userProfile?.username || user.username || user.name || 'unknown',
      userProfile?.realName || '',
      userProfile?.email || ''
    );

    // Build feedback message
    const feedback = buildAnswerFeedback(result, userProfile?.realName || user.username || user.name);

    // Send via response_url
    if (responseUrl) {
      await sendResponse(responseUrl, {
        ...feedback,
        replace_original: false
      });
    }

  } catch (error) {
    console.error('Answer submission error:', error);
    
    if (responseUrl) {
      await sendResponse(responseUrl, {
        response_type: 'ephemeral',
        replace_original: false,
        text: '⚠️ Failed to submit answer. Please try again.'
      });
    }
  }
}

/**
 * Parses the button value JSON safely
 * 
 * @param {string} value - JSON string from button value
 * @returns {Object|null} Parsed value or null
 */
export function parseButtonValue(value) {
  try {
    const parsed = JSON.parse(value);
    if (!parsed.question_id || !parsed.answer) {
      return null;
    }
    return {
      questionId: parsed.question_id,
      answer: parsed.answer
    };
  } catch (error) {
    return null;
  }
}
