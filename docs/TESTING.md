# Slack Quiz Bot - Testing Guide

## Phase 4: Integration & Testing

This document provides comprehensive testing instructions for the Slack Quiz Bot hybrid architecture.

---

## Table of Contents

1. [Local Testing Setup](#local-testing-setup)
2. [Test Payloads](#test-payloads)
3. [Running Tests](#running-tests)
4. [End-to-End Test Plan](#end-to-end-test-plan)
5. [Manual Testing Procedures](#manual-testing-procedures)
6. [Troubleshooting](#troubleshooting)

---

## Local Testing Setup

### Prerequisites

1. **Node.js 18+** - Required for Cloudflare Workers
2. **Wrangler CLI** - Cloudflare's CLI tool
3. **curl** or **Postman** - For manual API testing

### Install Dependencies

```bash
cd slack-quiz-bot
npm install
```

### Start Local Development Server

```bash
# Start the Worker locally (hot reload enabled)
npm run dev

# OR with wrangler directly
npx wrangler dev
```

The Worker will be available at `http://localhost:8787`

### Environment Configuration for Local Testing

Create a `.dev.vars` file for local secrets:

```bash
# .dev.vars (do NOT commit this file)
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret
APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
APPS_SCRIPT_API_KEY=your-api-key
```

### Test Apps Script API Directly

```bash
# Health check
curl "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=health&apiKey=YOUR_KEY"

# Get a random question
curl "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=getQuestion&apiKey=YOUR_KEY"

# Get leaderboard
curl "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=getLeaderboard&limit=10&apiKey=YOUR_KEY"

# Get user stats
curl "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=getUserStats&userId=U12345678&apiKey=YOUR_KEY"

# Get active channels
curl "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=getActiveChannels&apiKey=YOUR_KEY"
```

---

## Test Payloads

### Slash Command Payloads

#### `/quiz` Command
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=U12345678&user_name=testuser&command=/quiz&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef&trigger_id=1234567890.123456"
```

#### `/leaderboard` Command
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=U12345678&user_name=testuser&command=/leaderboard&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef&trigger_id=1234567890.123456"
```

#### `/mystats` Command
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=U12345678&user_name=testuser&command=/mystats&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef&trigger_id=1234567890.123456"
```

#### `/quiz-help` Command
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=U12345678&user_name=testuser&command=/quiz-help&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef&trigger_id=1234567890.123456"
```

### Button Interaction Payloads

#### Answer Button Click (Answer B)
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d 'payload={"type":"block_actions","user":{"id":"U12345678","username":"testuser","name":"Test User"},"actions":[{"action_id":"answer_b","value":"{\"question_id\":\"Q001\",\"answer\":\"B\"}","type":"button"}],"response_url":"https://hooks.slack.com/actions/T12345678/1234567890/abcdef"}'
```

### URL Verification
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/json" \
  -d '{"type":"url_verification","challenge":"test-challenge-12345","token":"test-token"}'
```

### Health Check Endpoints
```bash
# Worker health
curl http://localhost:8787/health

# Full API health (tests Apps Script connectivity)
curl http://localhost:8787/api-health
```

---

## Running Tests

### Unit Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run specific test file
npm test -- test/index.spec.js

# Run with coverage
npm test -- --coverage
```

### Integration Tests

```bash
# Run integration tests
npm test -- test/integration.spec.js

# Run with verbose output
npm test -- test/integration.spec.js --reporter=verbose
```

### Test File Structure

```
test/
├── index.spec.js           # Unit tests
├── integration.spec.js     # Integration tests
└── fixtures/
    └── payloads.js         # Test payloads and mock data
```

---

## End-to-End Test Plan

### Test Environment Setup

| Environment | Worker URL | Apps Script URL | Purpose |
|-------------|------------|-----------------|---------|
| Local | http://localhost:8787 | Dev deployment | Development testing |
| Staging | https://slack-quiz-bot-staging.workers.dev | Staging deployment | Pre-production testing |
| Production | https://slack-quiz-bot.workers.dev | Production deployment | Live system |

---

### Test Matrix

#### 1. Apps Script API Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| API-001 | Health check endpoint | Returns `{ success: true, data: { status: "ok" } }` | ⬜ |
| API-002 | Get random question | Returns valid question with options A-D | ⬜ |
| API-003 | Get leaderboard (with data) | Returns ranked list of players | ⬜ |
| API-004 | Get leaderboard (empty) | Returns empty leaders array | ⬜ |
| API-005 | Get user stats (existing user) | Returns user rank and scores | ⬜ |
| API-006 | Get user stats (new user) | Returns `{ found: false }` | ⬜ |
| API-007 | Submit correct answer | Returns `{ isCorrect: true }` | ⬜ |
| API-008 | Submit incorrect answer | Returns `{ isCorrect: false, correctAnswer: "X" }` | ⬜ |
| API-009 | Submit duplicate answer | Returns `{ duplicate: true }` | ⬜ |
| API-010 | Get active channels | Returns list of active channels | ⬜ |
| API-011 | Check admin (is admin) | Returns `{ isWhitelistedAdmin: true }` | ⬜ |
| API-012 | Check admin (not admin) | Returns `{ isWhitelistedAdmin: false }` | ⬜ |
| API-013 | Invalid API key | Returns `{ success: false, error: "Unauthorized" }` | ⬜ |
| API-014 | Invalid action | Returns `{ success: false, error: "Invalid action" }` | ⬜ |

#### 2. Cloudflare Worker Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| WRK-001 | Health check `/health` | Returns worker status with config info | ⬜ |
| WRK-002 | API health `/api-health` | Returns worker + Apps Script status | ⬜ |
| WRK-003 | CORS preflight (OPTIONS) | Returns 204 with CORS headers | ⬜ |
| WRK-004 | URL verification challenge | Echoes challenge value | ⬜ |
| WRK-005 | Reject GET to root | Returns 405 Method Not Allowed | ⬜ |
| WRK-006 | Reject invalid content type | Returns 400 Bad Request | ⬜ |

#### 3. Slash Command Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| CMD-001 | `/quiz` as admin | Posts question, returns success | ⬜ |
| CMD-002 | `/quiz` as non-admin | Returns unauthorized message | ⬜ |
| CMD-003 | `/quiz` with no active channels | Returns error about no channels | ⬜ |
| CMD-004 | `/quiz` API error | Returns friendly error message | ⬜ |
| CMD-005 | `/leaderboard` with scores | Shows top 10 with medals | ⬜ |
| CMD-006 | `/leaderboard` empty | Shows "No scores yet" | ⬜ |
| CMD-007 | `/mystats` existing user | Shows personal stats | ⬜ |
| CMD-008 | `/mystats` new user | Shows "No stats yet" | ⬜ |
| CMD-009 | `/quiz-help` | Shows command list | ⬜ |
| CMD-010 | Unknown command | Shows error message | ⬜ |

#### 4. Button Interaction Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| BTN-001 | Correct answer (A, B, C, D) | Shows "Correct!" with explanation | ⬜ |
| BTN-002 | Incorrect answer | Shows correct answer with explanation | ⬜ |
| BTN-003 | Duplicate answer (was correct) | Shows "Already answered correctly" | ⬜ |
| BTN-004 | Duplicate answer (was wrong) | Shows previous answer reminder | ⬜ |
| BTN-005 | Invalid button JSON | Returns error message | ⬜ |
| BTN-006 | Missing question_id | Returns error message | ⬜ |
| BTN-007 | Unknown action_id | Returns error message | ⬜ |
| BTN-008 | API error on submit | Returns friendly error | ⬜ |

#### 5. Performance Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| PERF-001 | Slash command response time | < 3 seconds | ⬜ |
| PERF-002 | Button click response time | < 3 seconds | ⬜ |
| PERF-003 | Health check response time | < 500ms | ⬜ |
| PERF-004 | Multiple concurrent users | All respond correctly | ⬜ |
| PERF-005 | Post to 10+ channels | All channels receive message | ⬜ |

#### 6. Security Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| SEC-001 | Invalid Slack signature | Returns 401 Unauthorized | ⬜ |
| SEC-002 | Expired timestamp (>5 min old) | Returns 401 Unauthorized | ⬜ |
| SEC-003 | Missing signing secret | Skips verification (dev mode) | ⬜ |
| SEC-004 | XSS in question text | HTML entities escaped | ⬜ |
| SEC-005 | XSS in username | HTML entities escaped | ⬜ |
| SEC-006 | Invalid response_url domain | Rejected | ⬜ |

#### 7. Error Handling Tests

| Test ID | Test Case | Expected Result | Status |
|---------|-----------|-----------------|--------|
| ERR-001 | Apps Script timeout | Returns user-friendly error | ⬜ |
| ERR-002 | Apps Script returns HTML | Handled gracefully | ⬜ |
| ERR-003 | Network failure | Returns error, retries attempted | ⬜ |
| ERR-004 | Malformed request body | Returns 400 Bad Request | ⬜ |
| ERR-005 | Missing env variables | Health check shows "missing" | ⬜ |

---

### Test Execution Checklist

#### Pre-Testing
- [ ] Apps Script deployed and accessible
- [ ] Worker deployed (or running locally)
- [ ] Environment variables configured
- [ ] At least one active channel configured
- [ ] At least one question in Questions sheet
- [ ] Test user exists or can be created

#### Testing Steps

**Phase 1: API Verification**
```bash
# 1. Test Apps Script directly
curl "APPS_SCRIPT_URL?action=health&apiKey=YOUR_KEY"

# 2. Test Worker health
curl http://localhost:8787/health

# 3. Test full connectivity
curl http://localhost:8787/api-health
```

**Phase 2: Command Testing**
1. [ ] Run `/quiz-help` - Verify help message
2. [ ] Run `/leaderboard` - Verify display (may be empty)
3. [ ] Run `/mystats` - Verify display (may be "no stats")
4. [ ] Run `/quiz` as admin - Verify question posts
5. [ ] Run `/quiz` as non-admin - Verify rejection

**Phase 3: Interaction Testing**
1. [ ] Click answer button (correct) - Verify feedback
2. [ ] Click answer button (incorrect) - Verify correct answer shown
3. [ ] Click answer button again - Verify duplicate handling
4. [ ] Run `/mystats` - Verify stats updated
5. [ ] Run `/leaderboard` - Verify rankings updated

**Phase 4: Error Testing**
1. [ ] Stop Apps Script - Verify graceful degradation
2. [ ] Use invalid API key - Verify error message
3. [ ] Send malformed request - Verify 400 response

---

## Manual Testing Procedures

### Testing in Slack

1. **Install the App** (if not already installed)
   - Go to Slack App settings
   - Install to workspace

2. **Test Commands**
   ```
   /quiz-help     # Should show command list
   /leaderboard   # Should show scores or "no scores"
   /mystats       # Should show your stats or "no stats"
   /quiz          # Should post question (admin only)
   ```

3. **Test Answer Buttons**
   - When a question appears, click A, B, C, or D
   - Verify you get correct/incorrect feedback
   - Try clicking again to verify duplicate handling

### Using ngrok for Local Slack Testing

If you need to test with real Slack webhooks locally:

```bash
# Start ngrok tunnel
ngrok http 8787

# Use the ngrok URL in Slack app settings
# e.g., https://abc123.ngrok.io
```

### Postman Collection

Import this collection for easy testing:

```json
{
  "info": {
    "name": "Slack Quiz Bot",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health Check",
      "request": {
        "method": "GET",
        "url": "{{workerUrl}}/health"
      }
    },
    {
      "name": "API Health",
      "request": {
        "method": "GET",
        "url": "{{workerUrl}}/api-health"
      }
    },
    {
      "name": "Leaderboard Command",
      "request": {
        "method": "POST",
        "url": "{{workerUrl}}",
        "header": [
          {"key": "Content-Type", "value": "application/x-www-form-urlencoded"}
        ],
        "body": {
          "mode": "urlencoded",
          "urlencoded": [
            {"key": "command", "value": "/leaderboard"},
            {"key": "user_id", "value": "U12345678"},
            {"key": "user_name", "value": "testuser"},
            {"key": "team_id", "value": "T12345678"},
            {"key": "channel_id", "value": "C12345678"}
          ]
        }
      }
    }
  ],
  "variable": [
    {"key": "workerUrl", "value": "http://localhost:8787"}
  ]
}
```

---

## Troubleshooting

### Common Issues

#### "Unauthorized" on all requests
- Check `SLACK_SIGNING_SECRET` is set correctly
- Verify request timestamp is within 5 minutes
- For local testing, leave `SLACK_SIGNING_SECRET` empty to skip verification

#### "Apps Script returned invalid response"
- Check Apps Script is deployed as "Execute as: Me" and "Anyone can access"
- Verify API key is correct
- Check Apps Script logs for errors

#### Timeout errors
- Increase `API_TIMEOUT` environment variable
- Check Apps Script for long-running operations
- Verify network connectivity

#### "No active channels"
- Run `discoverChannels()` in Apps Script
- Check Channels sheet and set "Active" column to TRUE

#### Button clicks not working
- Verify `response_url` is valid Slack URL
- Check button `value` is valid JSON
- Ensure `question_id` exists

### Debug Mode

Enable verbose logging:

```javascript
// In your Worker code, add:
console.log('Request:', JSON.stringify(payload));
console.log('Response:', JSON.stringify(result));
```

View logs:
```bash
# Local
npm run dev

# Production
wrangler tail
```

### Getting Help

1. Check Cloudflare Worker logs: `wrangler tail`
2. Check Apps Script logs: View > Logs in Apps Script editor
3. Check Slack app logs: App settings > Event Subscriptions > Request URL status

---

## Success Criteria

The testing phase is complete when:

- [ ] All unit tests pass (`npm test`)
- [ ] All integration tests pass
- [ ] All E2E test matrix items marked as passed
- [ ] Response times < 3 seconds for all commands
- [ ] No errors in Worker or Apps Script logs
- [ ] Successfully processed 10+ quiz questions
- [ ] Multiple users can answer simultaneously
- [ ] Leaderboard updates correctly

---

## Next Steps

After completing Phase 4, proceed to:

**Phase 5: Deployment & Cutover**
- Deploy to production
- Update Slack app URLs
- Monitor for issues
- Document rollback procedures
