/**
 * Apps Script API Client
 * 
 * Handles all communication with the Google Apps Script API
 * for data operations (questions, leaderboard, responses).
 */

/**
 * Apps Script API Client class
 */
export class AppsScriptClient {
  /**
   * @param {string} baseUrl - The Apps Script web app URL
   * @param {string} apiKey - API key for authentication
   * @param {Object} [options] - Additional options
   * @param {number} [options.timeout=10000] - Request timeout in ms
   * @param {number} [options.retries=2] - Number of retries
   */
  constructor(baseUrl, apiKey, options = {}) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this.timeout = options.timeout || 10000;
    this.retries = options.retries || 2;
  }

  /**
   * Health check - verify API is working
   * @returns {Promise<Object>}
   */
  async health() {
    return this._request('health');
  }

  /**
   * Get a random question
   * @param {boolean} [markAsAsked=true] - Whether to mark the question as asked
   * @returns {Promise<Object>} Question data
   */
  async getQuestion(markAsAsked = true) {
    return this._request('getQuestion', { markAsAsked: markAsAsked ? 'true' : 'false' });
  }

  /**
   * Get leaderboard
   * @param {number} [limit=10] - Number of results
   * @returns {Promise<Object>} Leaderboard data
   */
  async getLeaderboard(limit = 10) {
    return this._request('getLeaderboard', { limit: String(limit) });
  }

  /**
   * Get user stats
   * @param {string} userId - Slack user ID
   * @returns {Promise<Object>} User stats
   */
  async getUserStats(userId) {
    return this._request('getUserStats', { userId });
  }

  /**
   * Submit an answer
   * @param {string} userId - Slack user ID
   * @param {string} questionId - Question ID
   * @param {string} answer - Answer (A, B, C, or D)
   * @param {string} [username] - Slack username
   * @param {string} [realName] - User's real name from Slack profile
   * @param {string} [email] - User's email from Slack profile
   * @returns {Promise<Object>} Submission result
   */
  async submitAnswer(userId, questionId, answer, username = 'unknown', realName = '', email = '') {
    return this._request('submitAnswer', {
      userId,
      questionId,
      answer,
      username,
      realName,
      email
    }, 'POST');
  }

  /**
   * Get active channels
   * @returns {Promise<Object>} Active channels list
   */
  async getActiveChannels() {
    return this._request('getActiveChannels');
  }

  /**
   * Check if user is whitelisted admin
   * @param {string} userId - Slack user ID
   * @returns {Promise<Object>} Admin status
   */
  async checkAdmin(userId) {
    return this._request('checkAdmin', { userId });
  }

  /**
   * Mark a question as asked
   * @param {string} questionId - Question ID
   * @returns {Promise<Object>} Result
   */
  async markQuestionAsked(questionId) {
    return this._request('markQuestionAsked', { questionId }, 'POST');
  }

  /**
   * Get participation report
   * @param {number} [days=7] - Days to consider someone inactive
   * @returns {Promise<Object>} Participation report
   */
  async getParticipationReport(days = 7) {
    return this._request('getParticipationReport', { days: String(days) });
  }

  /**
   * Make a request to the Apps Script API
   * @private
   * @param {string} action - API action
   * @param {Object} [params={}] - Additional parameters
   * @param {string} [method='GET'] - HTTP method
   * @returns {Promise<Object>} Response data
   */
  async _request(action, params = {}, method = 'GET') {
    const url = new URL(this.baseUrl);
    url.searchParams.set('action', action);
    url.searchParams.set('apiKey', this.apiKey);

    // Add GET parameters
    if (method === 'GET') {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined) {
          url.searchParams.set(key, params[key]);
        }
      });
    }

    const options = {
      method,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    };

    // Add POST body
    if (method === 'POST') {
      options.body = JSON.stringify(params);
    }

    let lastError;
    
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        // Create abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        options.signal = controller.signal;

        const response = await fetch(url.toString(), options);
        clearTimeout(timeoutId);

        // Apps Script always returns 200, even for redirects
        // The actual response is in the body
        const text = await response.text();
        
        let data;
        try {
          data = JSON.parse(text);
        } catch (parseError) {
          // Apps Script might return HTML on error
          console.error(`Apps Script returned non-JSON (${action}):`, text.substring(0, 200));
          throw new Error('Apps Script returned invalid response');
        }

        if (!data.success) {
          throw new Error(data.error || 'Unknown API error');
        }

        return data.data;

      } catch (error) {
        lastError = error;
        console.error(`Apps Script API error (${action}, attempt ${attempt + 1}):`, error.message);
        
        // Don't retry on abort (timeout)
        if (error.name === 'AbortError') {
          throw new Error(`Request timeout after ${this.timeout}ms`);
        }
        
        // Wait before retry (exponential backoff)
        if (attempt < this.retries) {
          await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
    }

    throw lastError;
  }
}

/**
 * Creates an Apps Script client from environment variables
 * @param {Object} env - Cloudflare Worker environment
 * @returns {AppsScriptClient}
 */
export function createAppsScriptClient(env) {
  if (!env.APPS_SCRIPT_URL) {
    throw new Error('APPS_SCRIPT_URL environment variable not set');
  }
  if (!env.APPS_SCRIPT_API_KEY) {
    throw new Error('APPS_SCRIPT_API_KEY environment variable not set');
  }

  return new AppsScriptClient(
    env.APPS_SCRIPT_URL,
    env.APPS_SCRIPT_API_KEY,
    {
      timeout: parseInt(env.API_TIMEOUT) || 10000,
      retries: parseInt(env.API_RETRIES) || 2
    }
  );
}
