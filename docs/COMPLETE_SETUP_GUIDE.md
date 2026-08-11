# Slack Quiz Bot - Complete Setup Guide

This guide walks through setting up the Quiz Bot from scratch, including Slack, Google Sheets, Apps Script, and Cloudflare Worker.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Step 1: Create Google Spreadsheet](#step-1-create-google-spreadsheet)
3. [Step 2: Set Up Google Apps Script](#step-2-set-up-google-apps-script)
4. [Step 3: Create Slack App](#step-3-create-slack-app)
5. [Step 4: Deploy Cloudflare Worker](#step-4-deploy-cloudflare-worker)
6. [Step 5: Connect Slack to Worker](#step-5-connect-slack-to-worker)
7. [Step 6: Configure Apps Script](#step-6-configure-apps-script)
8. [Step 7: Test Everything](#step-7-test-everything)
9. [Step 8: Set Up Scheduled Quizzes](#step-8-set-up-scheduled-quizzes)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- Google Account (for Sheets and Apps Script)
- Slack Workspace (with admin access to create apps)
- Cloudflare Account (free tier works)
- Node.js v20+ installed locally
- Terminal/command line access

---

## Step 1: Create Google Spreadsheet

### 1.1 Create a new Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new blank spreadsheet
3. Name it "Quiz Bot Data" (or similar)
4. Copy the **Spreadsheet ID** from the URL:
   ```
   https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID_HERE/edit
   ```
   Save this ID - you'll need it later.

### 1.2 Create the Questions sheet

1. Rename "Sheet1" to `Questions`
2. Add these headers in Row 1:

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| ID | Question | Option A | Option B | Option C | Option D | Correct Answer | Source | Explanation |

3. Add some sample questions:

| ID | Question | Option A | Option B | Option C | Option D | Correct Answer | Source | Explanation |
|----|----------|----------|----------|----------|----------|----------------|--------|-------------|
| Q001 | What does HTML stand for? | Hyper Text Markup Language | High Tech Modern Language | Home Tool Markup Language | Hyperlinks Text Mark Language | A | Web Basics | HTML is the standard markup language for web pages |
| Q002 | Which planet is known as the Red Planet? | Venus | Mars | Jupiter | Saturn | B | Astronomy | Mars appears red due to iron oxide on its surface |

### 1.3 Create the Channels sheet

1. Add a new sheet tab named `Channels`
2. Add these headers:

| A | B | C | D | E |
|---|---|---|---|---|
| Active | Channel ID | Channel Name | Bot is Member? | Last Posted |

(This will be populated automatically later)

### 1.4 Create the Leaderboard sheet (optional)

The bot creates this automatically, but you can pre-create it:

1. Add a new sheet tab named `Leaderboard`
2. Add these headers:

| A | B | C | D | E | F | G | H | I | J |
|---|---|---|---|---|---|---|---|---|---|
| User ID | Username | Real Name | Email | Total Correct | Total Wrong | Accuracy % | Last Updated | First Answer | Quizzes Answered |

### 1.5 Create the Response Log sheet (optional)

1. Add a new sheet tab named `Response Log`
2. Add these headers:

| A | B | C | D | E | F |
|---|---|---|---|---|---|
| Timestamp | User ID | Username | Question ID | Selected Answer | Is Correct |

---

## Step 2: Set Up Google Apps Script

### 2.1 Open Apps Script

1. In your Google Sheet, go to **Extensions → Apps Script**
2. This opens the Apps Script editor

### 2.2 Add the Code

1. Delete any default code in `Code.gs`
2. Copy the entire contents of `AppScript.js` (or `apps-script/Code.gs`) and paste it
3. Click **Save** (💾 icon or Ctrl+S)
4. Name the project "Quiz Bot API"

### 2.3 Generate an API Key

1. In the Apps Script editor, click **Run** → **Run function** → **generateApiKey**
2. Click **View** → **Logs** to see the generated key
3. Copy the API key (32 characters) and save it securely

### 2.4 Configure Script Properties

1. Click the **gear icon** (Project Settings) in the left sidebar
2. Scroll down to **Script Properties**
3. Click **Add script property** for each:

| Property | Value |
|----------|-------|
| `SPREADSHEET_ID` | Your spreadsheet ID from Step 1.1 |
| `API_KEYS` | The API key from Step 2.3 |
| `SLACK_BOT_TOKEN` | (Leave empty for now - add in Step 3) |
| `ADMIN_USER_IDS` | (Optional - Slack user IDs who can post quizzes) |

### 2.5 Deploy as Web App

1. Click **Deploy** → **New deployment**
2. Click the gear icon → **Web app**
3. Configure:
   - **Description**: "Quiz Bot API v1"
   - **Execute as**: "Me"
   - **Who has access**: "Anyone"
4. Click **Deploy**
5. **Authorize** when prompted (review permissions and allow)
6. Copy the **Web app URL** - save this! It looks like:
   ```
   https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
   ```

### 2.6 Test the API

Open this URL in your browser (replace with your values):
```
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?action=health&apiKey=YOUR_API_KEY
```

You should see:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "version": "3.0.0",
    "architecture": "hybrid",
    "sheetsConnected": true
  }
}
```

---

## Step 3: Create Slack App

### 3.1 Create the App

1. Go to [Slack API Apps](https://api.slack.com/apps)
2. Click **Create New App**
3. Choose **From scratch**
4. Enter:
   - **App Name**: "Quiz Bot"
   - **Workspace**: Select your workspace
5. Click **Create App**

### 3.2 Configure Bot Token Scopes

1. In the left sidebar, go to **OAuth & Permissions**
2. Scroll to **Scopes** → **Bot Token Scopes**
3. Click **Add an OAuth Scope** for each:

| Scope | Purpose |
|-------|---------|
| `chat:write` | Post quiz messages |
| `commands` | Handle slash commands |
| `users:read` | Get user info (name) |
| `users:read.email` | Get user email |
| `channels:read` | List public channels |
| `groups:read` | List private channels |
| `channels:join` | Join public channels |

### 3.3 Install to Workspace

1. Scroll up to **OAuth Tokens for Your Workspace**
2. Click **Install to Workspace**
3. Click **Allow**
4. Copy the **Bot User OAuth Token** (starts with `xoxb-`)
5. Save this token securely!

### 3.4 Get Signing Secret

1. Go to **Basic Information** in the left sidebar
2. Under **App Credentials**, find **Signing Secret**
3. Click **Show** and copy it
4. Save this secret securely!

### 3.5 Create Slash Commands

1. Go to **Slash Commands** in the left sidebar
2. Click **Create New Command** for each:

**Command 1: /quiz**
| Field | Value |
|-------|-------|
| Command | `/quiz` |
| Request URL | `https://YOUR_WORKER.workers.dev` (placeholder - update after Step 4) |
| Short Description | Post a quiz question |
| Usage Hint | (leave empty) |

**Command 2: /leaderboard**
| Field | Value |
|-------|-------|
| Command | `/leaderboard` |
| Request URL | `https://YOUR_WORKER.workers.dev` |
| Short Description | View quiz leaderboard |

**Command 3: /mystats**
| Field | Value |
|-------|-------|
| Command | `/mystats` |
| Request URL | `https://YOUR_WORKER.workers.dev` |
| Short Description | View your quiz stats |

**Command 4: /quiz-help**
| Field | Value |
|-------|-------|
| Command | `/quiz-help` |
| Request URL | `https://YOUR_WORKER.workers.dev` |
| Short Description | Get help with quiz commands |

**Command 5: /participation** (Admin Only)
| Field | Value |
|-------|-------|
| Command | `/participation` |
| Request URL | `https://YOUR_WORKER.workers.dev` |
| Short Description | See who's not completing quizzes |

### 3.6 Enable Interactivity

1. Go to **Interactivity & Shortcuts** in the left sidebar
2. Toggle **Interactivity** to **On**
3. Set **Request URL** to: `https://YOUR_WORKER.workers.dev` (placeholder)
4. Click **Save Changes**

---

## Step 4: Deploy Cloudflare Worker

### 4.1 Install Prerequisites

```bash
# Check Node.js version (must be 20+)
node --version

# If needed, install/switch to Node 20
nvm install 20
nvm use 20

# Install Wrangler globally
npm install -g wrangler
```

### 4.2 Authenticate with Cloudflare

```bash
wrangler login
```

This opens a browser to authenticate. Click **Allow**.

### 4.3 Navigate to Project

```bash
cd /path/to/slack-quiz-bot
```

### 4.4 Install Dependencies

```bash
npm install
```

### 4.5 Configure Secrets

Set each secret (you'll be prompted to enter the value):

```bash
# Slack Bot Token (from Step 3.3)
wrangler secret put SLACK_BOT_TOKEN
# Paste: xoxb-your-token-here

# Slack Signing Secret (from Step 3.4)
wrangler secret put SLACK_SIGNING_SECRET
# Paste: your-signing-secret

# Apps Script URL (from Step 2.5)
wrangler secret put APPS_SCRIPT_URL
# Paste: https://script.google.com/macros/s/YOUR_ID/exec

# Apps Script API Key (from Step 2.3)
wrangler secret put APPS_SCRIPT_API_KEY
# Paste: your-32-character-api-key
```

### 4.6 Deploy

```bash
wrangler deploy
```

You'll see output like:
```
Uploaded slack-quiz-bot (3.14 sec)
Deployed slack-quiz-bot triggers (1.10 sec)
  https://slack-quiz-bot.YOUR_SUBDOMAIN.workers.dev
```

**Copy this URL** - this is your Worker URL!

---

## Step 5: Connect Slack to Worker

### 5.1 Update Slash Commands

1. Go back to your [Slack App](https://api.slack.com/apps)
2. Go to **Slash Commands**
3. Edit each command and update the **Request URL** to your Worker URL:
   ```
   https://slack-quiz-bot.YOUR_SUBDOMAIN.workers.dev
   ```
4. Save each command

### 5.2 Update Interactivity URL

1. Go to **Interactivity & Shortcuts**
2. Update the **Request URL** to your Worker URL
3. Click **Save Changes**

### 5.3 Reinstall App (if needed)

If you made scope changes:
1. Go to **OAuth & Permissions**
2. Click **Reinstall to Workspace**

---

## Step 6: Configure Apps Script

### 6.1 Add Slack Bot Token

1. Go back to your Apps Script project
2. Click **Project Settings** (gear icon)
3. Update the `SLACK_BOT_TOKEN` property with your bot token from Step 3.3

### 6.2 Discover Channels

1. In Apps Script editor, click **Run** → **Run function** → **discoverChannels**
2. This populates the Channels sheet with all workspace channels

### 6.3 Activate Channels

1. Go to your Google Sheet
2. Open the **Channels** tab
3. Check the **Active** checkbox for channels where you want quizzes posted
4. Make sure the bot is a member of those channels (invite if needed)

### 6.4 Discover Members (optional)

To track participation:
1. Run **discoverMembers** in Apps Script
2. This creates a Members sheet with all users in active channels

---

## Step 7: Test Everything

### 7.1 Test Worker Health

Open in browser:
```
https://slack-quiz-bot.YOUR_SUBDOMAIN.workers.dev/health
```

Should show:
```json
{
  "status": "ok",
  "version": "3.0.0",
  "architecture": "hybrid"
}
```

### 7.2 Test Slash Commands

In Slack:

1. Type `/quiz-help` - Should show help message
2. Type `/leaderboard` - Should show "No scores yet!" or the leaderboard
3. Type `/mystats` - Should show your stats or "No stats yet!"

### 7.3 Test Quiz Posting

1. Type `/quiz` (must be admin or whitelisted)
2. A quiz question should appear in active channels
3. Click an answer button
4. You should get feedback (correct/incorrect)

### 7.4 Check Data in Sheet

1. Open your Google Sheet
2. Check **Response Log** - your answer should be logged
3. Check **Leaderboard** - your stats should appear

---

## Step 8: Set Up Scheduled Quizzes

### 8.1 Create Time-Based Trigger

1. In Apps Script, click **Triggers** (clock icon) in left sidebar
2. Click **+ Add Trigger**
3. Configure:
   - **Function**: `scheduledPost`
   - **Event source**: Time-driven
   - **Type**: Day timer
   - **Time of day**: Select your preferred time (e.g., 9am-10am)
4. Click **Save**

### 8.2 Alternative: Use setupSchedule()

Run the `setupSchedule()` function to create weekday triggers automatically:
1. **Run** → **Run function** → **setupSchedule**
2. This creates triggers for 10 AM Mon-Fri

### 8.3 Test Scheduled Post

Run `scheduledPost` manually to test:
1. **Run** → **Run function** → **scheduledPost**
2. Check your active Slack channels for the quiz

---

## Troubleshooting

### "Unauthorized" errors

- Verify `SLACK_SIGNING_SECRET` is correct
- Make sure secrets are set in Cloudflare (run `wrangler secret put` again)

### "Invalid API key" from Apps Script

- Check `API_KEYS` in Script Properties matches what's in Wrangler secrets
- Make sure Apps Script is deployed after changing properties

### Slash commands not working

- Verify Request URLs point to your Worker
- Check Worker is deployed: `wrangler deploy`
- Test `/health` endpoint

### Quiz not posting to channels

- Check **Active** checkbox is ticked in Channels sheet
- Verify bot is a member of the channel
- Check bot has `chat:write` scope

### No email/real name captured

- Verify `users:read.email` scope is added
- Reinstall app to workspace after adding scopes

### "Already posted today" message

- The bot prevents duplicate daily posts
- Clear `LAST_POST_DATE` in Script Properties to reset

---

## Quick Reference

### URLs to Save

| Item | URL |
|------|-----|
| Google Sheet | `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID` |
| Apps Script | `https://script.google.com/...` |
| Apps Script Web App | `https://script.google.com/macros/s/.../exec` |
| Cloudflare Worker | `https://slack-quiz-bot.SUBDOMAIN.workers.dev` |
| Slack App | `https://api.slack.com/apps/APP_ID` |

### Credentials to Store Securely

| Item | Format | Where Used |
|------|--------|------------|
| Spreadsheet ID | `1abc...xyz` | Apps Script Properties |
| Apps Script API Key | 32 characters | Both |
| Slack Bot Token | `xoxb-...` | Both |
| Slack Signing Secret | 32 characters | Cloudflare Worker |

### Common Commands

```bash
# Deploy worker
cd slack-quiz-bot && wrangler deploy

# View worker logs
wrangler tail

# Update a secret
wrangler secret put SECRET_NAME

# Check Node version
node --version

# Switch Node version
nvm use 20
```

### Apps Script Functions

| Function | Purpose |
|----------|---------|
| `discoverChannels()` | Fetch all Slack channels |
| `discoverMembers()` | Fetch all channel members |
| `scheduledPost()` | Post a quiz manually |
| `setupSchedule()` | Create weekday 10 AM triggers |
| `generateParticipationReport()` | See who's not participating |
| `generateApiKey()` | Create new API key |
| `testHealth()` | Test API connection |

---

## Support

For issues:
1. Check the Troubleshooting section above
2. Review Cloudflare Worker logs: `wrangler tail`
3. Check Apps Script execution logs: View → Executions
4. Verify all URLs and credentials are correct


