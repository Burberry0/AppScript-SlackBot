# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **hybrid-architecture Slack Quiz Bot** that provides instant responses by combining:
- **Cloudflare Workers** - Handles Slack webhooks with <100ms response time
- **Google Apps Script** - Manages data operations with Google Sheets backend
- **Slack API** - Interactive slash commands and button interactions

The architecture eliminates the 1-minute queue delay of pure Apps Script implementations while maintaining Google Sheets as the data layer.

## Tech Stack

- **Frontend/API**: Cloudflare Workers (JavaScript/Node.js compat mode)
- **Backend**: Google Apps Script (REST API)
- **Data Layer**: Google Sheets (via Apps Script)
- **Testing**: Vitest with `@cloudflare/vitest-pool-workers`
- **Deployment**: Wrangler CLI

## Common Development Commands

### Local Development
```bash
# Start local dev server (http://localhost:8787)
npm run dev

# Run all tests
npm test

# Run specific test suites
npm run test:unit          # Unit tests only
npm run test:integration   # Integration tests only
npm run test:watch        # Watch mode
```

### Deployment
```bash
# Deploy to Cloudflare
npm run deploy

# Set secrets (required for production)
wrangler secret put SLACK_BOT_TOKEN
wrangler secret put SLACK_SIGNING_SECRET
wrangler secret put APPS_SCRIPT_URL
wrangler secret put APPS_SCRIPT_API_KEY
```

### Testing Scripts
```bash
# Test worker locally (requires dev server running)
./scripts/test-local.sh all              # Test all commands
./scripts/test-local.sh leaderboard      # Test specific command

# Test Apps Script API directly
APPS_SCRIPT_URL=<url> APPS_SCRIPT_API_KEY=<key> ./scripts/test-apps-script.sh all
```

## Architecture & Code Organization

### Request Flow
```
Slack → Cloudflare Worker → Apps Script API → Google Sheets
         (instant response)    (data ops)
```

The Worker handles ALL Slack webhooks and returns instant responses. Apps Script is called via REST API for data operations only (no webhook handling).

### Key Directories

- **`src/`** - Cloudflare Worker source code
  - `index.js` - Main entry point, request routing, health checks
  - `handlers/` - Command and interaction handlers
    - `slashCommands.js` - `/quiz`, `/leaderboard`, `/mystats`, `/quiz-help`, `/participation`
    - `interactivity.js` - Button click handlers (answer submissions)
  - `services/` - External API clients
    - `appsScript.js` - Apps Script API client with retry logic and timeout handling
    - `slack.js` - Slack API client (posting to channels, user lookups)
  - `utils/` - Utilities
    - `security.js` - Slack signature verification (HMAC-SHA256, replay protection)
    - `slack.js` - Message formatting helpers (Block Kit builders)

- **`apps-script/`** - Google Apps Script backend
  - `Code.gs` - Apps Script API implementation
  - `API_SPECIFICATION.md` - Complete API documentation
  - `README.md` - Apps Script setup instructions

- **`test/`** - Test suites
  - `index.spec.js` - Unit tests
  - `integration.spec.js` - Integration tests
  - `fixtures/` - Test payloads and mock data

- **`docs/`** - Comprehensive documentation
  - `HOW_IT_WORKS.md` - Architecture deep dive
  - `COMPLETE_SETUP_GUIDE.md` - Full setup instructions
  - `TESTING.md` - Testing guide with test plans
  - `DEPLOYMENT.md` - Production deployment guide

### Important Architecture Notes

1. **Deferred Response Pattern**: Critical pattern to avoid Slack's 3-second timeout:
   - Immediately return acknowledgment message (e.g., "⏳ Loading...")
   - Use `ctx.waitUntil()` to process in background
   - Send final result via `response_url` when complete
   - Used in ALL slash commands and interactions
   - Example: `/leaderboard` returns "Loading..." instantly, then sends leaderboard via response_url

2. **Apps Script as Data Layer**: Apps Script is NOT a webhook handler. It exposes REST endpoints that the Worker calls. This eliminates queue delays.

3. **Admin Authorization**: Dual-check system for admin-only commands (`/quiz`, `/participation`):
   - First checks if user is Slack workspace admin (via `users.info` API)
   - If not, checks Apps Script whitelist (via `checkAdmin` endpoint)
   - Either grants access; allows flexible admin management

4. **Security**:
   - Slack signature verification using HMAC-SHA256 with timing-safe comparison
   - Replay attack prevention (5-minute timestamp window)
   - Apps Script API uses API key authentication
   - All validation in `utils/security.js`

5. **Error Handling**:
   - Retry logic with exponential backoff (2 retries, 1s then 2s delays)
   - Timeout handling (default 10s, configurable)
   - Private channel errors detected and user-friendly messages provided
   - All errors logged to console for debugging

6. **Scheduled Posting**: Handled by Apps Script triggers (via `setupSchedule()` function), NOT Worker cron triggers. This allows clients to manage scheduling via the Apps Script UI.

7. **Google Sheets Schema**: Apps Script manages 5 sheets with defined column structures:
   - **Questions**: ID, Question, Options A-D, Correct Answer, Source, Explanation, Last Asked
   - **Leaderboard**: User ID, Username, Real Name, Email, Correct, Wrong, Accuracy, Last Updated, First Answer, Total Quizzes
   - **Response Log**: Timestamp, User ID, Real Name, Username, Question ID, Answer, Is Correct
   - **Channels**: Active Flag, Channel ID, Channel Name, Is Member, Last Posted
   - **Members**: User ID, Username, Real Name, Email, Channels, Discovered Date, Has Participated, Last Answer Date, Total Answers

## Configuration

### Environment Variables (wrangler.jsonc)
```jsonc
{
  "vars": {
    "ENVIRONMENT": "production",
    "API_TIMEOUT": "30000",    // Apps Script timeout (ms)
    "API_RETRIES": "2"         // Number of retry attempts
  }
}
```

### Secrets (set via wrangler secret put)
- `SLACK_BOT_TOKEN` - Bot token (xoxb-...) - Required scopes: `chat:write`, `users:read`, `users:read.email`
- `SLACK_SIGNING_SECRET` - For request verification
- `APPS_SCRIPT_URL` - Web app deployment URL (from Deploy → Web App)
- `APPS_SCRIPT_API_KEY` - API authentication key (generated via `generateApiKey()` function)

### Apps Script Configuration (Script Properties)
Set in Apps Script Editor → Project Settings → Script Properties:
- `SPREADSHEET_ID` - Google Sheets ID (from sheet URL)
- `API_KEYS` - Comma-separated API keys
- `SLACK_BOT_TOKEN` - Bot token (for scheduled posting)
- `ADMIN_USER_IDS` - Comma-separated Slack user IDs for admin whitelist
- `SLACK_CHANNEL_ID` - Optional fallback channel ID

## Development Patterns

### Adding New Slash Commands

1. Add handler in `src/handlers/slashCommands.js`
   - Use deferred response pattern (immediate ack + background processing)
   - Call `processXInBackground()` with `ctx.waitUntil()`
   - Send result via `sendToResponseUrl()`
2. Add Apps Script endpoint if needed (see below)
3. Add method to `AppsScriptClient` class in `src/services/appsScript.js`
4. Add message builder in `src/utils/slack.js` (using Block Kit)
5. Add test in `test/index.spec.js`
6. Update Slack app configuration
7. Add to test script `scripts/test-local.sh`

### Adding New Apps Script Endpoints

1. Add handler function in `apps-script/Code.gs` (e.g., `handleGetQuestion()`)
2. Add route in `doGet()` or `doPost()` switch statement
3. Add method to client in `src/services/appsScript.js`
4. Update `apps-script/API_SPECIFICATION.md`
5. Add test in `scripts/test-apps-script.sh`

### Deferred Response Pattern (Template)

```javascript
async function handleMyCommand(payload, env, ctx) {
  const responseUrl = payload.response_url;

  // Start background processing
  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(processMyCommandInBackground(responseUrl, env));
  }

  // Return immediate acknowledgment
  return {
    response_type: 'ephemeral',
    text: '⏳ Processing... Please wait.'
  };
}

async function processMyCommandInBackground(responseUrl, env) {
  try {
    const appsScript = createAppsScriptClient(env);
    const data = await appsScript.myEndpoint();
    await sendToResponseUrl(responseUrl, buildMyMessage(data));
  } catch (error) {
    console.error('Command error:', error);
    await sendToResponseUrl(responseUrl, buildErrorMessage('Failed. Try again.'));
  }
}
```

### Error Handling Best Practices

- Always use deferred response pattern for slow operations (>1s)
- Return ephemeral messages for user errors
- Log detailed errors to console with context (user ID, command, etc.)
- Use try-catch blocks around ALL Apps Script API calls
- Handle specific Slack API errors (private channels, archived channels)
- Include helpful guidance in error messages ("Run X() in Apps Script first")

## Testing Strategy

- **Unit tests**: Test individual handlers and utilities
- **Integration tests**: Test full request flow with mocked APIs
- **Local testing**: Use test scripts against local dev server
- **Manual testing**: Test via Slack before production deployment

See `docs/TESTING.md` for comprehensive test plans and scenarios.

## Deployment Process

1. Test locally: `npm run dev` + `./scripts/test-local.sh all`
2. Run tests: `npm test`
3. Deploy: `npm run deploy`
4. Verify: Check `/health` and `/api-health` endpoints
5. Test in Slack with test commands

## Apps Script Manual Functions

These functions must be run manually in the Apps Script editor (not via API):

### Setup Functions
- `generateApiKey()` - Generate secure API key for Worker authentication
- `setApiKeys(keys)` - Set API keys in Script Properties
- `setCredentials(token, sheetId, channelId)` - Configure Slack credentials
- `setAdminWhitelist(userIds)` - Set admin user IDs (comma-separated)

### Discovery Functions (Run These First!)
- `discoverChannels()` - Fetch all Slack channels, populate Channels sheet
- `discoverMembers()` - Fetch all workspace members, populate Members sheet
  - **IMPORTANT**: Run this before using `/participation` command

### Scheduling Functions
- `setupSchedule()` - Set up automatic daily quiz posting (Mon-Fri, 10 AM)
- `scheduledPost()` - Manual trigger for scheduled posting
- `setup()` - Remove old triggers (cleanup from v2 architecture)

### Testing Functions
- `testApiConfig()` - Verify configuration
- `testGetQuestion()` - Test question retrieval
- `testGetLeaderboard()` - Test leaderboard
- `testGetActiveChannels()` - Test channel list
- `testHealth()` - Test health endpoint

## Slash Commands Reference

| Command | Description | Access | Uses Deferred Response |
|---------|-------------|--------|----------------------|
| `/quiz` | Post quiz to active channels | Admin only | ✅ Yes |
| `/leaderboard` | View top 10 scores | Everyone | ✅ Yes |
| `/mystats` | View personal stats | Everyone | ✅ Yes |
| `/quiz-help` | Show help message | Everyone | ❌ No (instant) |
| `/participation` | Enhanced participation report with daily/weekly/monthly tracking | Admin only | ✅ Yes |

**Note**: All commands except `/quiz-help` use the deferred response pattern to avoid Slack's 3-second timeout.

## Troubleshooting

### Worker Issues
- Check logs: `wrangler tail` or Cloudflare dashboard
- Verify secrets: `wrangler secret list`
- Test locally: `npm run dev`
- Check health endpoints: `GET /health` and `GET /api-health`

### Apps Script Issues
- Check Apps Script execution logs (View → Logs)
- Verify script properties are set (Project Settings → Script Properties)
- Test API directly with `scripts/test-apps-script.sh`
- Ensure web app is deployed with "Anyone" access
- If API returns HTML instead of JSON, redeploy the web app

### Slack Integration Issues
- Verify webhook URLs point to Worker (not Apps Script)
- Check signature validation (clock skew < 5 minutes between servers)
- Test with Slack request samples in `test/fixtures/`
- For private channels: Invite bot to channel before posting

### "Could not post to private channels" Error
- The bot must be explicitly invited to private channels
- Admins will see a warning with channel names when this happens
- Invite bot: `/invite @QuizBot` in the private channel

### "/participation returns no data"
- Run `discoverMembers()` in Apps Script first
- This function must run to populate the Members sheet
- Re-run periodically to keep member list current
