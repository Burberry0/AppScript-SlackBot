/**
 * Slack API Service
 * 
 * Handles Slack API communication including:
 * - Posting messages to channels
 * - Sending responses via response_url
 * - User info lookups
 */

const SLACK_API_BASE = 'https://slack.com/api';

/**
 * Posts a message to a Slack channel
 * @param {string} channelId - Channel ID
 * @param {Object} message - Message payload (blocks, text, etc.)
 * @param {string} token - Slack bot token
 * @returns {Promise<Object>} Slack API response
 */
export async function postToChannel(channelId, message, token) {
  const response = await fetch(`${SLACK_API_BASE}/chat.postMessage`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      channel: channelId,
      ...message
    })
  });

  const data = await response.json();
  
  if (!data.ok) {
    console.error(`Failed to post to ${channelId}:`, data.error);
    throw new Error(`Slack API error: ${data.error}`);
  }

  return data;
}

/**
 * Sends a response to Slack via response_url
 * @param {string} responseUrl - Slack response URL
 * @param {Object} message - Message payload
 * @returns {Promise<boolean>} Success status
 */
export async function sendResponse(responseUrl, message) {
  if (!isValidResponseUrl(responseUrl)) {
    console.error('Invalid response URL:', responseUrl);
    return false;
  }

  try {
    const response = await fetch(responseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });

    return response.ok;
  } catch (error) {
    console.error('Failed to send response:', error);
    return false;
  }
}

/**
 * Gets a user's profile information from Slack
 * Requires users:read and users:read.email scopes
 * 
 * @param {string} userId - Slack user ID
 * @param {string} token - Slack bot token
 * @returns {Promise<{realName: string, email: string, username: string}|null>}
 */
export async function getUserProfile(userId, token) {
  try {
    const response = await fetch(`${SLACK_API_BASE}/users.info?user=${userId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!data.ok) {
      console.error('Failed to get user profile:', data.error);
      return null;
    }

    const user = data.user;
    return {
      username: user.name || user.id,
      realName: user.real_name || user.profile?.real_name || '',
      email: user.profile?.email || ''
    };
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
}

/**
 * Checks if a user is a Slack workspace admin
 * @param {string} userId - Slack user ID
 * @param {string} token - Slack bot token
 * @returns {Promise<boolean>} True if admin or owner
 */
export async function isSlackAdmin(userId, token) {
  try {
    const response = await fetch(`${SLACK_API_BASE}/users.info?user=${userId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!data.ok) {
      console.error('Failed to check admin status:', data.error);
      return false;
    }

    return data.user && (data.user.is_admin === true || data.user.is_owner === true);
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
}

/**
 * Validates that a response URL is from Slack
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid Slack URL
 */
export function isValidResponseUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return url.startsWith('https://hooks.slack.com/') || 
         url.startsWith('https://slack.com/');
}

/**
 * Posts a message to multiple channels
 * @param {Array<{id: string, name: string}>} channels - Array of channel objects
 * @param {Object} message - Message payload
 * @param {string} token - Slack bot token
 * @returns {Promise<{success: number, failed: number}>} Results summary
 */
export async function postToChannels(channels, message, token) {
  const results = { success: 0, failed: 0, errors: [] };

  // Post to all channels in parallel
  const promises = channels.map(async (channel) => {
    try {
      await postToChannel(channel.id, message, token);
      results.success++;
      return { channel: channel.name, success: true };
    } catch (error) {
      results.failed++;
      // Check for private channel access errors
      let errorMsg = error.message;
      if (error.message && (
        error.message.includes('not_in_channel') || 
        error.message.includes('channel_not_found') ||
        error.message.includes('is_archived')
      )) {
        if (error.message.includes('not_in_channel')) {
          errorMsg = `Bot is not a member of this private channel. Invite the bot to ${channel.name} to post quizzes.`;
        } else if (error.message.includes('is_archived')) {
          errorMsg = `Channel ${channel.name} is archived.`;
        }
      }
      results.errors.push({ channel: channel.name, error: errorMsg });
      return { channel: channel.name, success: false, error: errorMsg };
    }
  });

  await Promise.all(promises);
  return results;
}
