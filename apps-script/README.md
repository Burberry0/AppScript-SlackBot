# Apps Script API - Slack Quiz Bot

This is the refactored Google Apps Script that exposes a REST API for the Cloudflare Worker to consume.

## Architecture

```
Slack Webhooks → Cloudflare Worker (instant) → Apps Script API → Google Sheets
```

The Apps Script now serves as a **data layer API** instead of handling webhooks directly. This eliminates the 1-minute queue delay!

## Quick Start

### 1. Copy Code to Apps Script

1. Go to [script.google.com](https://script.google.com)
2. Create a new project or open your existing Quiz Bot project
3. Replace all code in `Code.gs` with the contents of `Code.gs` from this folder
4. Save the project

### 2. Configure Script Properties

Go to **Project Settings → Script Properties** and add:

| Property | Value | Required |
|----------|-------|----------|
| `SPREADSHEET_ID` | Your Google Sheets ID | ✅ Yes |
| `API_KEYS` | Generate with `generateApiKey()` | ✅ Yes |
| `SLACK_BOT_TOKEN` | Your `xoxb-...` token | For scheduled posts |
| `SLACK_CHANNEL_ID` | Fallback channel ID | Optional |
| `ADMIN_USER_IDS` | Comma-separated user IDs | For admin whitelist |

### 3. Generate API Key

Run this in the Apps Script editor:

```javascript
function generateApiKey() {
  // This function is already in Code.gs
  // Run it to generate a secure key
}
```

Copy the generated key and add it to `API_KEYS` in Script Properties.

### 4. Deploy as Web App

1. Click **Deploy → New deployment**
2. Click **Select type → Web app**
3. Configure:
   - **Description:** Quiz Bot API v3
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy**
5. **Copy the Web App URL** - you'll need this for the Cloudflare Worker

### 5. Test the API

```bash
# Replace with your actual URL and API key
export API_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
export API_KEY="your-api-key"

# Health check
curl "$API_URL?action=health&apiKey=$API_KEY"

# Get random question
curl "$API_URL?action=getQuestion&apiKey=$API_KEY"

# Get leaderboard
curl "$API_URL?action=getLeaderboard&apiKey=$API_KEY&limit=5"
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `?action=health` | GET | Health check |
| `?action=getQuestion` | GET | Get random question |
| `?action=getLeaderboard` | GET | Get top scores |
| `?action=getUserStats` | GET | Get user's stats |
| `?action=submitAnswer` | GET/POST | Submit and verify answer |
| `?action=getActiveChannels` | GET | Get posting channels |
| `?action=checkAdmin` | GET | Check admin whitelist |

See `API_SPECIFICATION.md` for complete documentation.

## Admin Functions

These functions run manually in the Apps Script editor (not via API):

### `discoverChannels()`
Fetches all channels from Slack and populates the Channels sheet.

### `setup()`
Removes old triggers. No queue processing needed with hybrid architecture!

### `setupSchedule()`
Sets up automatic daily posting at 10 AM Mon-Fri.

### `setCredentials(token, sheetId, channelId)`
Sets Slack credentials in Script Properties.

### `setAdminWhitelist(userIds)`
Sets admin user IDs for posting permissions.

## Testing Functions

Run these in the Apps Script editor to test:

```javascript
testApiConfig()      // Check configuration
testGetQuestion()    // Test question retrieval
testGetLeaderboard() // Test leaderboard
testGetActiveChannels() // Test channel list
testHealth()         // Test health endpoint
```

## Migration Notes

### What Changed

| Before (v2) | After (v3) |
|-------------|------------|
| `doPost()` handles Slack webhooks | `doPost()` handles API calls |
| Queue-based async processing | Instant API responses |
| 1-minute trigger delay | No delay! |
| `processRequest()` trigger | Eliminated |
| `keepWarm()` trigger | Eliminated |

### Removed Functions
- `processRequest()` - No longer needed
- `queueRequest()` - No longer needed
- `keepWarm()` - No longer needed
- `verifySlackRequest()` - Moved to Cloudflare Worker
- `handleSlashCommand()` - Moved to Cloudflare Worker

### New Functions
- `handleGetQuestion()` - API endpoint
- `handleGetLeaderboard()` - API endpoint
- `handleGetUserStats()` - API endpoint
- `handleSubmitAnswer()` - API endpoint
- `handleGetActiveChannels()` - API endpoint
- `handleCheckAdmin()` - API endpoint
- `handleHealthCheck()` - API endpoint
- `isValidApiKey()` - Authentication
- `createSuccessResponse()` - JSON helper
- `createErrorResponse()` - JSON helper

## Troubleshooting

### "Unauthorized: Invalid API key"
- Verify `API_KEYS` is set in Script Properties
- Make sure you're passing `apiKey` parameter

### "SPREADSHEET_ID not configured"
- Add your Google Sheets ID to Script Properties

### Empty responses
- Check that your spreadsheet has the correct sheet names:
  - `Questions`
  - `Leaderboard`
  - `Response Log`
  - `Channels`

### API returns HTML instead of JSON
- You may need to redeploy the web app after making changes
- Make sure "Who has access" is set to "Anyone"
