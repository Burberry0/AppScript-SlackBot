/**
 * Slack Quiz Bot - Cloudflare Worker
 * 
 * Main entry point for the hybrid architecture.
 * Handles all Slack webhooks instantly and delegates
 * data operations to the Apps Script API.
 * 
 * Endpoints:
 *   POST / - Slack webhooks (slash commands & interactions)
 *   GET /health - Health check
 * 
 * Note: Scheduled posting is handled by Apps Script (easier for clients to manage).
 * 
 * @version 3.0.0
 */

import { handleSlashCommand } from './handlers/slashCommands.js';
import { handleInteraction } from './handlers/interactivity.js';
import { validateSlackRequest } from './utils/security.js';
import { createAppsScriptClient } from './services/appsScript.js';

export default {
  /**
   * Main fetch handler
   * @param {Request} request - Incoming request
   * @param {Object} env - Environment variables
   * @param {Object} ctx - Execution context
   * @returns {Promise<Response>}
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;

    // CORS preflight
    if (method === 'OPTIONS') {
      return handleCors();
    }

    // Health check endpoint
    if (url.pathname === '/health' && method === 'GET') {
      return handleHealthCheck(env);
    }

    // API health check (for debugging)
    if (url.pathname === '/api-health' && method === 'GET') {
      return handleApiHealthCheck(env);
    }

    // All Slack requests come via POST
    if (method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    // Main Slack webhook handler
    return handleSlackWebhook(request, env, ctx);
  },

  /**
   * Scheduled handler - Called by Cron Triggers
   * 
   * ⚠️  INTENTIONALLY DISABLED - DO NOT ENABLE
   * 
   * Scheduled posting is handled by Apps Script (setupSchedule function).
   * This is easier for clients to manage via the Apps Script UI.
   * 
   * The cron triggers in wrangler.jsonc are commented out.
   * This handler exists only as a fallback if ever needed.
   */
  async scheduled(event, env, ctx) {
    // Scheduled posting is handled by Apps Script for easier client management.
    // See AppScript.js -> setupSchedule() and scheduledPost()
    console.log(`Cron triggered but ignored - scheduling handled by Apps Script`);
  }
};

/**
 * Handles incoming Slack webhooks
 * @param {Request} request - Incoming request
 * @param {Object} env - Environment variables
 * @param {Object} ctx - Execution context
 * @returns {Promise<Response>}
 */
async function handleSlackWebhook(request, env, ctx) {
  // Read body as text first (needed for signature verification)
  const body = await request.text();

  // Verify request is from Slack
  const validation = await validateSlackRequest(request, body, env);
  if (!validation.valid) {
    console.error('Request validation failed:', validation.error);
    return new Response('Unauthorized', { status: 401 });
  }

  // Parse the body
  const contentType = request.headers.get('content-type') || '';
  let payload;

  try {
    if (contentType.includes('application/json')) {
      payload = JSON.parse(body);
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      payload = parseFormData(body);
    } else {
      return new Response('Unsupported content type', { status: 400 });
    }
  } catch (error) {
    console.error('Failed to parse request body:', error);
    return new Response('Invalid request body', { status: 400 });
  }

  // Handle Slack URL verification challenge
  if (payload.type === 'url_verification') {
    return new Response(payload.challenge, {
      headers: { 'Content-Type': 'text/plain' }
    });
  }

  // Route to appropriate handler
  try {
    let result;

    // Check if this is an interaction (button click, etc.)
    if (payload.payload) {
      // Interaction payloads are JSON-encoded in a 'payload' field
      const interactionPayload = JSON.parse(payload.payload);
      result = await handleInteraction(interactionPayload, env, ctx);
    } 
    // Check if this is a slash command
    else if (payload.command) {
      result = await handleSlashCommand(payload, env, ctx);
    }
    // Unknown request type
    else {
      console.log('Unknown payload type:', Object.keys(payload));
      return new Response('OK', { status: 200 });
    }

    // Return JSON response
    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Handler error:', error);
    
    // Return a user-friendly error
    return new Response(JSON.stringify({
      response_type: 'ephemeral',
      text: '⚠️ Something went wrong. Please try again.'
    }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Parses URL-encoded form data
 * @param {string} body - Raw body string
 * @returns {Object} Parsed key-value pairs
 */
function parseFormData(body) {
  const params = new URLSearchParams(body);
  const result = {};
  
  for (const [key, value] of params) {
    result[key] = value;
  }
  
  return result;
}

/**
 * Handles CORS preflight requests
 * @returns {Response}
 */
function handleCors() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Slack-Signature, X-Slack-Request-Timestamp',
      'Access-Control-Max-Age': '86400'
    }
  });
}

/**
 * Worker health check
 * @param {Object} env - Environment variables
 * @returns {Response}
 */
function handleHealthCheck(env) {
  const status = {
    status: 'ok',
    version: '3.0.0',
    architecture: 'hybrid',
    timestamp: new Date().toISOString(),
    config: {
      appsScriptUrl: env.APPS_SCRIPT_URL ? 'configured' : 'missing',
      appsScriptApiKey: env.APPS_SCRIPT_API_KEY ? 'configured' : 'missing',
      slackBotToken: env.SLACK_BOT_TOKEN ? 'configured' : 'missing',
      slackSigningSecret: env.SLACK_SIGNING_SECRET ? 'configured' : 'missing'
    }
  };

  return new Response(JSON.stringify(status, null, 2), {
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Full API health check (tests Apps Script connectivity)
 * @param {Object} env - Environment variables
 * @returns {Promise<Response>}
 */
async function handleApiHealthCheck(env) {
  const status = {
    worker: 'ok',
    version: '3.0.0',
    timestamp: new Date().toISOString()
  };

  // Test Apps Script API
  try {
    const appsScript = createAppsScriptClient(env);
    const apiHealth = await appsScript.health();
    status.appsScript = {
      status: 'ok',
      ...apiHealth
    };
  } catch (error) {
    status.appsScript = {
      status: 'error',
      error: error.message
    };
  }

  const overallStatus = status.appsScript?.status === 'ok' ? 200 : 503;

  return new Response(JSON.stringify(status, null, 2), {
    status: overallStatus,
    headers: { 'Content-Type': 'application/json' }
  });
}
