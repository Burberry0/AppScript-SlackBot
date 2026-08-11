# AppScript SlackBot

A hybrid-architecture Slack quiz bot that provides **instant responses** by using Cloudflare Workers for webhook handling and Google Apps Script for data operations.

> **About this repository** — this is a public reference/showcase copy of a production Slack bot. It contains no credentials, workspace IDs, or customer data: every secret is loaded at runtime from Cloudflare Worker secrets or Apps Script properties, and all identifiers in the docs are placeholders. Bring your own Slack app, Google Sheet, and Cloudflare account to run it.

## Architecture

```
Slack Webhooks → Cloudflare Worker (< 100ms) → Apps Script API → Google Sheets
                        ↓
              Instant response to user
```

**Key Benefits:**
- ⚡ **Instant responses** - No more 1-minute delays
- 📊 **Google Sheets backend** - Keep your existing data workflow
- 🔒 **Secure** - Slack signature verification
- 💰 **Free** - Both Cloudflare Workers and Apps Script free tiers

## Quick Start

### Prerequisites

1. A Slack App with:
   - Slash commands: `/quiz`, `/leaderboard`, `/mystats`, `/quiz-help`
   - Interactivity enabled
   - Bot token with `chat:write`, `users:read` scopes

2. Google Apps Script deployed as web app (see `apps-script/` folder)

3. Node.js and npm installed

### Installation

```bash
# Install dependencies
npm install

# Install Wrangler CLI globally (if not already)
npm install -g wrangler

# Login to Cloudflare
wrangler login
```

### Configuration

Set the required secrets:

```bash
# Slack credentials
wrangler secret put SLACK_BOT_TOKEN
# Enter your xoxb-... token

wrangler secret put SLACK_SIGNING_SECRET
# Enter your signing secret from Slack app settings

# Apps Script API
wrangler secret put APPS_SCRIPT_URL
# Enter: https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec

wrangler secret put APPS_SCRIPT_API_KEY
# Enter the API key you generated in Apps Script
```

For local development, copy `.dev.vars.example` to `.dev.vars` (git-ignored) and fill in
the same four values — `wrangler dev` reads them automatically.

**No secret is ever committed to this repository.** `wrangler.jsonc` holds only
non-sensitive vars; everything else lives in Worker secrets or Apps Script properties.

### Development

```bash
# Start local development server
npm run dev

# The worker will be available at http://localhost:8787
```

### Deployment

```bash
# Deploy to Cloudflare
npm run deploy

# Output will show your worker URL, e.g.:
# https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev
```

### Update Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Select your Quiz Bot app
3. Update **Slash Commands** Request URLs to your worker URL
4. Update **Interactivity** Request URL to your worker URL
5. Save changes

## Project Structure

```
slack-quiz-bot/
├── src/
│   ├── index.js              # Main worker entry point
│   ├── handlers/
│   │   ├── slashCommands.js  # /quiz, /leaderboard, /mystats handlers
│   │   └── interactivity.js  # Button click handlers
│   ├── services/
│   │   ├── appsScript.js     # Apps Script API client
│   │   └── slack.js          # Slack API client
│   └── utils/
│       ├── security.js       # Request signature verification
│       └── slack.js          # Message formatting utilities
├── apps-script/              # Google Apps Script code
│   ├── Code.gs               # Refactored API code
│   ├── API_SPECIFICATION.md  # API documentation
│   └── README.md             # Setup instructions
├── test/
│   ├── index.spec.js         # Unit tests
│   ├── integration.spec.js   # Integration tests
│   └── fixtures/
│       └── payloads.js       # Test payloads & mock data
├── scripts/
│   ├── test-local.sh         # Local testing script
│   └── test-apps-script.sh   # Apps Script API testing
├── docs/
│   ├── TESTING.md            # Testing documentation
│   ├── DEPLOYMENT.md         # Deployment guide
│   └── CUTOVER_CHECKLIST.md  # Migration checklist
├── wrangler.jsonc            # Cloudflare Worker configuration
└── package.json
```

## Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | POST | Slack webhooks (commands & interactions) |
| `/health` | GET | Worker health check |
| `/api-health` | GET | Full health check (tests Apps Script) |

## Environment Variables

### Secrets (Required)

Set these with `wrangler secret put`:

| Variable | Description |
|----------|-------------|
| `SLACK_BOT_TOKEN` | Slack bot token (`xoxb-...`) |
| `SLACK_SIGNING_SECRET` | Slack signing secret for verification |
| `APPS_SCRIPT_URL` | Google Apps Script web app URL |
| `APPS_SCRIPT_API_KEY` | API key for Apps Script |

### Variables (Optional)

Set in `wrangler.jsonc`:

| Variable | Default | Description |
|----------|---------|-------------|
| `API_TIMEOUT` | 10000 | Apps Script API timeout (ms) |
| `API_RETRIES` | 2 | Number of retries on failure |

## Slash Commands

| Command | Description | Access |
|---------|-------------|--------|
| `/quiz` | Post a quiz question to active channels | Admin only |
| `/leaderboard` | View top 10 scores | Everyone |
| `/mystats` | View your personal stats | Everyone |
| `/quiz-help` | Show help message | Everyone |
| `/participation` | Daily/weekly/monthly participation report | Admin only |

## Testing

```bash
# Run unit tests
npm test

# Run integration tests
npm test -- test/integration.spec.js

# Run local test script (all commands)
./scripts/test-local.sh all

# Test specific command
./scripts/test-local.sh leaderboard

# Test Apps Script API directly
APPS_SCRIPT_URL=your-url APPS_SCRIPT_API_KEY=your-key ./scripts/test-apps-script.sh all
```

See [docs/TESTING.md](docs/TESTING.md) for comprehensive testing documentation.

## Troubleshooting

### "Unauthorized" errors
- Verify `SLACK_SIGNING_SECRET` is set correctly
- Check Slack request headers are being forwarded

### "Apps Script API error"
- Verify `APPS_SCRIPT_URL` is the full web app URL
- Verify `APPS_SCRIPT_API_KEY` matches Apps Script config
- Check Apps Script execution logs

### Commands not responding
- Verify Slack app URLs point to your worker
- Check Cloudflare Worker logs for errors
- Ensure all secrets are configured

### Slow responses
- Apps Script has cold start latency (~1-2s first request)
- Subsequent requests should be faster
- Consider using scheduled triggers in Apps Script to keep warm

## Migration from Pure Apps Script

If migrating from the original Apps Script-only bot:

1. Deploy the Apps Script API (see `apps-script/README.md`)
2. Deploy this Cloudflare Worker
3. Update Slack app URLs to point to the Worker
4. Remove old Apps Script triggers (`processRequest`, `keepWarm`)

Your Google Sheets data remains unchanged!

## Documentation

| Document | Description |
|----------|-------------|
| [docs/TESTING.md](docs/TESTING.md) | Testing guide, test payloads, E2E test plan |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Production deployment guide |
| [docs/CUTOVER_CHECKLIST.md](docs/CUTOVER_CHECKLIST.md) | Printable cutover checklist |
| [apps-script/README.md](apps-script/README.md) | Apps Script setup |
| [apps-script/API_SPECIFICATION.md](apps-script/API_SPECIFICATION.md) | API documentation |

## Scripts

```bash
npm run dev           # Start local development server
npm run deploy        # Deploy to Cloudflare
npm test              # Run all tests

# Test scripts (in scripts/ folder)
./scripts/test-local.sh        # Test Worker locally
./scripts/test-apps-script.sh  # Test Apps Script API
```

## License

MIT
