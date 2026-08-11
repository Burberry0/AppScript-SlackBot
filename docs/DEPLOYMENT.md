# Slack Quiz Bot - Deployment Guide

## Phase 5: Deployment & Cutover

This document provides step-by-step instructions for deploying the Slack Quiz Bot to production and completing the migration from the old polling-based architecture.

---

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Apps Script Deployment](#apps-script-deployment)
3. [Cloudflare Worker Deployment](#cloudflare-worker-deployment)
4. [Slack App Configuration](#slack-app-configuration)
5. [Cutover Procedure](#cutover-procedure)
6. [Post-Deployment Verification](#post-deployment-verification)
7. [Rollback Procedures](#rollback-procedures)
8. [Monitoring & Alerts](#monitoring--alerts)

---

## Pre-Deployment Checklist

Before deploying to production, ensure the following:

### Code & Testing
- [ ] All unit tests pass (`npm test`)
- [ ] All integration tests pass
- [ ] Local testing completed successfully
- [ ] Code reviewed and approved
- [ ] No hardcoded secrets in codebase

### Configuration
- [ ] Apps Script API key generated (secure random string)
- [ ] Slack Bot Token available (`xoxb-...`)
- [ ] Slack Signing Secret available
- [ ] Google Sheet structure verified
- [ ] At least one question in Questions sheet
- [ ] At least one active channel configured

### Documentation
- [ ] README updated
- [ ] API documentation current
- [ ] Rollback procedure documented
- [ ] Team notified of deployment window

---

## Apps Script Deployment

### Step 1: Set Script Properties

1. Open your Google Apps Script project
2. Go to **Project Settings** (gear icon)
3. Scroll to **Script Properties**
4. Add the following properties:

| Property | Value | Description |
|----------|-------|-------------|
| `API_KEYS` | `your-secure-api-key` | Comma-separated list of valid API keys |
| `ADMIN_USERS` | `U12345678,U87654321` | Comma-separated Slack user IDs of admins |

**Generate a secure API key:**
```bash
# On macOS/Linux
openssl rand -hex 32

# Or use Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 2: Deploy as Web App

1. In Apps Script editor, click **Deploy** → **New deployment**
2. Click the gear icon next to "Select type" → Choose **Web app**
3. Configure:
   - **Description**: `Quiz Bot API v1.0 - Production`
   - **Execute as**: `Me (your-email@gmail.com)`
   - **Who has access**: `Anyone`
4. Click **Deploy**
5. **IMPORTANT**: Copy the Web app URL

The URL format will be:
```
https://script.google.com/macros/s/AKfycbx...YOUR_SCRIPT_ID.../exec
```

### Step 3: Test Apps Script Deployment

```bash
# Set environment variables
export APPS_SCRIPT_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
export APPS_SCRIPT_API_KEY="your-api-key"

# Run test script
./scripts/test-apps-script.sh all
```

Expected output:
```
✓ Health check passed
✓ Get question passed
✓ Get leaderboard passed
✓ Get active channels passed
```

### Step 4: Note Deployment Details

Record these for the Worker deployment:
```
Apps Script URL: https://script.google.com/macros/s/.../exec
API Key: your-secure-api-key-here
Deployment ID: AKfycbx...
```

---

## Cloudflare Worker Deployment

### Step 1: Install Wrangler (if not already)

```bash
npm install -g wrangler

# Login to Cloudflare
wrangler login
```

### Step 2: Set Secrets

Secrets are encrypted and stored securely by Cloudflare:

```bash
cd slack-quiz-bot

# Apps Script credentials
wrangler secret put APPS_SCRIPT_URL
# Paste: https://script.google.com/macros/s/.../exec

wrangler secret put APPS_SCRIPT_API_KEY
# Paste: your-secure-api-key

# Slack credentials
wrangler secret put SLACK_BOT_TOKEN
# Paste: xoxb-your-bot-token

wrangler secret put SLACK_SIGNING_SECRET
# Paste: your-signing-secret (from Slack app settings)
```

### Step 3: Verify Configuration

Check `wrangler.jsonc` is correct:

```jsonc
{
  "name": "slack-quiz-bot",
  "main": "src/index.js",
  "compatibility_date": "2025-12-20",
  "vars": {
    "ENVIRONMENT": "production",
    "API_TIMEOUT": "10000",
    "API_RETRIES": "2"
  }
}
```

### Step 4: Deploy to Cloudflare

```bash
# Deploy to production
wrangler deploy

# Expected output:
# Uploaded slack-quiz-bot (1.23 sec)
# Published slack-quiz-bot (0.45 sec)
#   https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev
```

**Save the Worker URL** - you'll need it for Slack configuration.

### Step 5: Verify Worker Deployment

```bash
# Test health endpoint
curl https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev/health

# Expected response:
{
  "status": "ok",
  "version": "3.0.0",
  "architecture": "hybrid",
  "config": {
    "appsScriptUrl": "configured",
    "appsScriptApiKey": "configured",
    "slackBotToken": "configured",
    "slackSigningSecret": "configured"
  }
}

# Test full API connectivity
curl https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev/api-health
```

---

## Slack App Configuration

### Step 1: Access Slack App Settings

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Select your Quiz Bot app
3. Navigate to configuration sections below

### Step 2: Update Slash Commands

Go to **Slash Commands** in the left sidebar:

| Command | Request URL | Description |
|---------|-------------|-------------|
| `/quiz` | `https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev` | Post quiz question |
| `/leaderboard` | `https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev` | View leaderboard |
| `/mystats` | `https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev` | View personal stats |
| `/quiz-help` | `https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev` | Show help |

For each command:
1. Click the command name
2. Update **Request URL** to your Worker URL
3. Click **Save**

### Step 3: Update Interactivity

Go to **Interactivity & Shortcuts**:

1. Ensure **Interactivity** is turned ON
2. Set **Request URL** to: `https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev`
3. Click **Save Changes**

### Step 4: Verify Bot Token Scopes

Go to **OAuth & Permissions** and ensure these scopes are present:

**Bot Token Scopes:**
- `chat:write` - Send messages
- `commands` - Add slash commands
- `users:read` - Check admin status

### Step 5: Reinstall App (if scopes changed)

If you modified scopes:
1. Go to **Install App**
2. Click **Reinstall to Workspace**
3. Authorize the updated permissions

---

## Cutover Procedure

### Cutover Timeline

| Time | Action |
|------|--------|
| T-24h | Notify team of upcoming maintenance |
| T-1h | Final testing in staging |
| T-0 | Begin cutover |
| T+5m | Update Slack URLs |
| T+10m | Verify commands work |
| T+15m | Test button interactions |
| T+30m | Monitor for issues |
| T+24h | Confirm successful migration |

### Cutover Steps

#### 1. Pre-Cutover Backup

```bash
# Save current Apps Script code
# In Apps Script: File → Make a copy

# Document current Slack URLs
echo "Current slash command URL: [note it down]"
echo "Current interactivity URL: [note it down]"
```

#### 2. Disable Old Triggers (if applicable)

In Google Apps Script:
1. Go to **Triggers** (clock icon)
2. Delete any time-based triggers for the old polling system
3. Note what was disabled for potential rollback

#### 3. Update Slack App URLs

See [Slack App Configuration](#slack-app-configuration) above.

#### 4. Verify Each Command

```bash
# In Slack, test each command:
/quiz-help    # Should show help message
/leaderboard  # Should show scores
/mystats      # Should show your stats
/quiz         # Should post question (if admin)
```

#### 5. Test Button Interactions

1. When a quiz question appears, click an answer button
2. Verify you receive feedback (correct/incorrect)
3. Check that the leaderboard updates

#### 6. Monitor Logs

```bash
# Watch Cloudflare Worker logs in real-time
wrangler tail

# In another terminal, trigger commands and watch for errors
```

---

## Post-Deployment Verification

### Verification Checklist

| Test | Status | Notes |
|------|--------|-------|
| `/quiz-help` returns help message | ⬜ | |
| `/leaderboard` shows scores | ⬜ | |
| `/mystats` shows user stats | ⬜ | |
| `/quiz` posts question (admin) | ⬜ | |
| `/quiz` rejected (non-admin) | ⬜ | |
| Answer buttons work | ⬜ | |
| Correct answer shows feedback | ⬜ | |
| Wrong answer shows correct answer | ⬜ | |
| Duplicate answer handled | ⬜ | |
| Leaderboard updates after answer | ⬜ | |
| Response time < 3 seconds | ⬜ | |
| No errors in Worker logs | ⬜ | |
| No errors in Apps Script logs | ⬜ | |

### Performance Verification

```bash
# Time a command
time curl -X POST https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "command=/leaderboard&user_id=U12345678"

# Should complete in < 3 seconds
```

---

## Rollback Procedures

### When to Rollback

Rollback immediately if:
- Commands fail for all users
- Critical errors in Worker logs
- Data corruption in Google Sheets
- Response times > 10 seconds consistently
- Security incident detected

### Quick Rollback (< 5 minutes)

**Revert Slack URLs to previous endpoint:**

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Update all slash command URLs to the old endpoint
3. Update interactivity URL to old endpoint
4. Save changes

**If old endpoint was Apps Script doPost:**
1. Re-enable the time-based triggers you disabled
2. Verify the old system is responding

### Full Rollback Procedure

```bash
# 1. Revert Slack app URLs (manual in Slack dashboard)

# 2. If you need to revert Worker code
git log --oneline -5  # Find previous commit
git checkout <previous-commit> -- src/
wrangler deploy

# 3. Re-enable old Apps Script triggers
# Go to Apps Script → Triggers → Create new trigger

# 4. Verify old system is working
# Test commands in Slack
```

### Rollback Verification

After rollback:
- [ ] All commands work
- [ ] Old polling system responding
- [ ] No duplicate messages
- [ ] Team notified of rollback

---

## Monitoring & Alerts

### Cloudflare Dashboard

Access at: [dash.cloudflare.com](https://dash.cloudflare.com)

Monitor:
- **Requests**: Total requests, success/error rates
- **Errors**: 4xx, 5xx error counts
- **Latency**: P50, P95, P99 response times
- **CPU Time**: Worker execution time

### Real-time Logging

```bash
# Stream Worker logs
wrangler tail

# Filter for errors only
wrangler tail --format=json | jq 'select(.level == "error")'
```

### Apps Script Logging

1. Open Apps Script project
2. View → Logs (or Executions)
3. Check for errors and execution times

### Setting Up Alerts (Recommended)

**Cloudflare Workers:**
1. Go to Workers → Your Worker → Settings → Triggers
2. Set up email alerts for:
   - Error rate > 5%
   - Response time P95 > 3000ms

**Uptime Monitoring (Optional):**
Use services like UptimeRobot or Pingdom to monitor:
```
https://slack-quiz-bot.YOUR-SUBDOMAIN.workers.dev/health
```

### Key Metrics to Track

| Metric | Target | Alert Threshold |
|--------|--------|-----------------|
| Error Rate | < 1% | > 5% |
| P95 Latency | < 2s | > 3s |
| Success Rate | > 99% | < 95% |
| Daily Requests | varies | sudden drops |

---

## Troubleshooting Production Issues

### "Unauthorized" errors

```bash
# Check signing secret is set
wrangler secret list

# Verify secret value (re-enter if needed)
wrangler secret put SLACK_SIGNING_SECRET
```

### "Apps Script returned invalid response"

1. Check Apps Script logs for errors
2. Verify API key matches
3. Test Apps Script directly:
   ```bash
   curl "APPS_SCRIPT_URL?action=health&apiKey=YOUR_KEY"
   ```

### Slow response times

1. Check Apps Script execution logs
2. Look for slow Sheet operations
3. Consider caching frequently accessed data

### Commands not reaching Worker

1. Verify Slack URL configuration
2. Check Cloudflare dashboard for incoming requests
3. Test with curl directly to Worker URL

---

## Success Criteria

The deployment is successful when:

- [ ] All slash commands respond in < 3 seconds
- [ ] No 1-minute delays (old polling eliminated)
- [ ] Error rate < 1% for 24 hours
- [ ] All E2E tests passing
- [ ] Team confirms improved experience
- [ ] Monitoring in place and working
- [ ] Rollback procedure tested

---

## Post-Migration Cleanup

After 48 hours of stable operation:

1. [ ] Remove old Apps Script triggers permanently
2. [ ] Archive old doPost code (keep as reference)
3. [ ] Update all documentation
4. [ ] Close migration ticket/issue
5. [ ] Send success announcement to team

---

## Support & Escalation

| Issue Type | Contact | Response Time |
|------------|---------|---------------|
| Worker down | Check Cloudflare status | Immediate |
| API errors | Check Apps Script logs | < 1 hour |
| Slack issues | Check Slack status page | Immediate |
| Data issues | Review Sheet permissions | < 4 hours |
