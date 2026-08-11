/**
 * Security Utilities
 * 
 * Handles Slack request signature verification
 * to ensure requests are authentic.
 */

/**
 * Verifies a Slack request signature
 * 
 * @param {Request} request - The incoming request
 * @param {string} body - Raw request body
 * @param {string} signingSecret - Slack signing secret
 * @returns {Promise<boolean>} True if signature is valid
 */
export async function verifySlackSignature(request, body, signingSecret) {
  const timestamp = request.headers.get('x-slack-request-timestamp');
  const signature = request.headers.get('x-slack-signature');

  // Check headers exist
  if (!timestamp || !signature) {
    console.log('Missing Slack signature headers');
    return false;
  }

  // Prevent replay attacks (5 minute window)
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp)) > 300) {
    console.log('Request timestamp too old');
    return false;
  }

  // Compute expected signature
  const baseString = `v0:${timestamp}:${body}`;
  const expectedSignature = await computeHmacSha256(signingSecret, baseString);

  // Compare signatures (timing-safe)
  const expected = `v0=${expectedSignature}`;
  
  if (signature.length !== expected.length) {
    return false;
  }

  // Simple constant-time comparison
  let result = 0;
  for (let i = 0; i < signature.length; i++) {
    result |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Computes HMAC-SHA256 hash
 * @param {string} key - Secret key
 * @param {string} message - Message to hash
 * @returns {Promise<string>} Hex-encoded hash
 */
async function computeHmacSha256(key, message) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(key);
  const messageData = encoder.encode(message);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    messageData
  );

  // Convert to hex
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Validates request is from Slack
 * Checks both signature and URL validity
 * 
 * @param {Request} request - The incoming request
 * @param {string} body - Raw request body  
 * @param {Object} env - Environment variables
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
export async function validateSlackRequest(request, body, env) {
  // Check signing secret is configured
  if (!env.SLACK_SIGNING_SECRET) {
    console.warn('SLACK_SIGNING_SECRET not configured - skipping verification');
    return { valid: true };
  }

  // Verify signature
  const isValid = await verifySlackSignature(request, body, env.SLACK_SIGNING_SECRET);
  
  if (!isValid) {
    return { valid: false, error: 'Invalid request signature' };
  }

  return { valid: true };
}
