# Quiz Bot - Easy Setup Guide (No Coding Required)

This guide uses **only web browsers** - no terminal or command line needed!

**Time Required:** ~45 minutes

---

## What You'll Need

- A Google Account
- A Slack Workspace (where you're an admin)
- A Cloudflare Account (free) - [Sign up here](https://dash.cloudflare.com/sign-up)

---

## Part 1: Google Spreadsheet (10 minutes)

### Step 1.1: Create the Spreadsheet

1. Go to [sheets.google.com](https://sheets.google.com)
2. Click the **+ Blank** button to create a new spreadsheet
3. Name it **"Quiz Bot Data"** (click "Untitled spreadsheet" at top left)

### Step 1.2: Get the Spreadsheet ID

Look at your browser's address bar. The URL looks like:
```
https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit
```

The part between `/d/` and `/edit` is your **Spreadsheet ID**.

📝 **Write it down:** `_________________________________________________`

### Step 1.3: Create the Questions Sheet

1. At the bottom, rename "Sheet1" to **Questions** (right-click the tab → Rename)
2. In row 1, type these headers (one per column A-I):

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| ID | Question | Option A | Option B | Option C | Option D | Correct Answer | Source | Explanation |

3. Add a sample question in row 2:

| ID | Question | Option A | Option B | Option C | Option D | Correct Answer | Source | Explanation |
|----|----------|----------|----------|----------|----------|----------------|--------|-------------|
| Q001 | What color is the sky on a clear day? | Red | Blue | Green | Yellow | B | General Knowledge | The sky appears blue due to light scattering |

### Step 1.4: Create the Channels Sheet

1. Click the **+** button at the bottom to add a new sheet
2. Name it **Channels**
3. Add these headers in row 1:

| A | B | C | D | E |
|---|---|---|---|---|
| Active | Channel ID | Channel Name | Bot is Member? | Last Posted |

✅ **Google Sheet is ready!**

---

## Part 2: Google Apps Script (15 minutes)

### Step 2.1: Open Apps Script

1. In your Google Sheet, click **Extensions** → **Apps Script**
2. A new tab opens with the Apps Script editor

### Step 2.2: Add the Code

1. **Delete** everything in the code editor (select all → delete)
2. Open this file: `AppScript.js` from the project files
3. **Copy everything** from that file
4. **Paste** it into the Apps Script editor
5. Click the **💾 Save** button (or press Ctrl+S)
6. When asked, name it **"Quiz Bot API"**

### Step 2.3: Generate Your API Key

1. In the toolbar, find the dropdown that says "Select function"
2. Select **generateApiKey**
3. Click the **▶ Run** button
4. If asked to authorize, click **Review Permissions** → select your Google account → **Allow**
5. Click **View** → **Execution log** (or Ctrl+Enter)
6. You'll see something like: `Generated API Key: AbCdEfGh12345678...`

📝 **Copy this 32-character key:** `_________________________________________________`

### Step 2.4: Add Settings

1. Click the **⚙️ gear icon** (Project Settings) in the left sidebar
2. Scroll down to **Script Properties**
3. Click **Add script property** and add these one at a time:

| Property | Value |
|----------|-------|
| `SPREADSHEET_ID` | (paste your spreadsheet ID from Step 1.2) |
| `API_KEYS` | (paste the API key from Step 2.3) |

4. Click **Save script properties**

### Step 2.5: Deploy as Web App

1. Click the blue **Deploy** button (top right) → **New deployment**
2. Click the **⚙️ gear icon** next to "Select type" → choose **Web app**
3. Fill in:
   - **Description:** `Quiz Bot API v1`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Click **Deploy**
5. Click **Authorize access** → select your account → **Allow**
6. You'll see a **Web app URL** - copy it!

📝 **Copy the Web App URL:** `_________________________________________________`

### Step 2.6: Test It

Open a new browser tab and paste this URL (replace the parts in CAPS):
```
YOUR_WEB_APP_URL?action=health&apiKey=YOUR_API_KEY
```

You should see: `{"success":true,"data":{"status":"ok"...`

✅ **Apps Script is ready!**

---

## Part 3: Slack App (15 minutes)

### Step 3.1: Create the App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Click **Create New App**
3. Choose **From scratch**
4. Enter:
   - **App Name:** `Quiz Bot`
   - **Pick a workspace:** (select yours)
5. Click **Create App**

### Step 3.2: Add Permissions

1. In the left menu, click **OAuth & Permissions**
2. Scroll down to **Scopes** → **Bot Token Scopes**
3. Click **Add an OAuth Scope** and add each of these:
   - `chat:write`
   - `commands`
   - `users:read`
   - `users:read.email`
   - `channels:read`
   - `groups:read`
   - `channels:join`

### Step 3.3: Install to Workspace

1. Scroll up and click **Install to Workspace**
2. Click **Allow**
3. Copy the **Bot User OAuth Token** (starts with `xoxb-`)

📝 **Copy Bot Token:** `_________________________________________________`

### Step 3.4: Get Signing Secret

1. In left menu, click **Basic Information**
2. Under **App Credentials**, find **Signing Secret**
3. Click **Show** and copy it

📝 **Copy Signing Secret:** `_________________________________________________`

### Step 3.5: Create Slash Commands

1. In left menu, click **Slash Commands**
2. Click **Create New Command**
3. Create these 5 commands (use `https://placeholder.com` for now - we'll update later):

**Command 1:**
- Command: `/quiz`
- Request URL: `https://placeholder.com`
- Description: `Post a quiz question`

**Command 2:**
- Command: `/leaderboard`
- Request URL: `https://placeholder.com`
- Description: `View quiz leaderboard`

**Command 3:**
- Command: `/mystats`
- Request URL: `https://placeholder.com`
- Description: `View your quiz stats`

**Command 4:**
- Command: `/quiz-help`
- Request URL: `https://placeholder.com`
- Description: `Get help with quiz commands`

**Command 5:**
- Command: `/participation`
- Request URL: `https://placeholder.com`
- Description: `See who's not completing quizzes`

### Step 3.6: Enable Interactivity

1. In left menu, click **Interactivity & Shortcuts**
2. Turn the toggle **On**
3. For Request URL, enter: `https://placeholder.com`
4. Click **Save Changes**

✅ **Slack App is ready!** (we'll update the URLs soon)

---

## Part 4: Cloudflare Worker (10 minutes)

**📖 For detailed step-by-step instructions, see: [Cloudflare Web Deployment Guide](./CLOUDFLARE_WEB_DEPLOYMENT.md)**

### Quick Summary:

1. **Create Worker:**
   - Go to [dash.cloudflare.com](https://dash.cloudflare.com)
   - Click **Workers & Pages** → **Create** → **Create Worker**
   - Name it: `slack-quiz-bot`

2. **Add Code:**
   - Delete the default code in the editor
   - Copy **ALL** code from `worker-bundle.js` file
   - Paste into the editor
   - Click **Save and Deploy**

3. **Add Secrets:**
   - Go to **Settings** → **Variables and Secrets**
   - Under **Secrets**, add these 4 (click **Encrypt** for each):
     - `SLACK_BOT_TOKEN` (from Step 3.3)
     - `SLACK_SIGNING_SECRET` (from Step 3.4)
     - `APPS_SCRIPT_URL` (from Step 2.5)
     - `APPS_SCRIPT_API_KEY` (from Step 2.3)

4. **Get Worker URL:**
   - Your URL appears at the top: `https://slack-quiz-bot.YOUR-ACCOUNT.workers.dev`
   - 📝 **Copy this URL:** `_________________________________________________`

✅ **Cloudflare Worker is ready!**

**💡 Tip:** See [CLOUDFLARE_WEB_DEPLOYMENT.md](./CLOUDFLARE_WEB_DEPLOYMENT.md) for screenshots and troubleshooting!

---

## Part 5: Connect Everything (5 minutes)

### Step 5.1: Update Slack URLs

1. Go back to [api.slack.com/apps](https://api.slack.com/apps)
2. Select your Quiz Bot app

**Update Slash Commands:**
1. Click **Slash Commands**
2. For EACH command, click **Edit** and change the Request URL to your Worker URL
3. Save each one

**Update Interactivity:**
1. Click **Interactivity & Shortcuts**
2. Change the Request URL to your Worker URL
3. Click **Save Changes**

### Step 5.2: Add Bot Token to Apps Script

1. Go back to your Apps Script project
2. Click **⚙️ Project Settings**
3. Under Script Properties, click **Add script property**
4. Add:
   - Property: `SLACK_BOT_TOKEN`
   - Value: (your bot token from Step 3.3)
5. Click **Save script properties**

### Step 5.3: Discover Channels

1. In Apps Script, select function **discoverChannels**
2. Click **▶ Run**
3. Check your Google Sheet - the **Channels** tab should now have channels listed!

### Step 5.4: Activate Channels

1. In your Google Sheet, go to the **Channels** tab
2. In column A (Active), check the box for channels where you want quizzes posted
3. Make sure the bot is a member of those channels in Slack (invite it if needed)

---

## Part 6: Test It! (5 minutes)

### Test 1: Help Command
In Slack, type: `/quiz-help`

You should see a list of commands!

### Test 2: Leaderboard
Type: `/leaderboard`

You should see "No scores yet!" or the leaderboard.

### Test 3: Post a Quiz
Type: `/quiz`

A quiz should appear in your active channels. Click an answer!

### Test 4: Check Your Stats
Type: `/mystats`

You should see your quiz statistics.

---

## 🎉 You're Done!

Your Quiz Bot is now set up and running!

### Optional: Set Up Daily Quizzes

1. In Apps Script, click the **⏰ clock icon** (Triggers) in left sidebar
2. Click **+ Add Trigger**
3. Choose:
   - Function: `scheduledPost`
   - Event source: `Time-driven`
   - Type: `Day timer`
   - Time: Pick your preferred time
4. Click **Save**

---

## Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| Commands don't work | Check all URLs in Slack point to your Worker URL |
| "Unauthorized" error | Verify SLACK_SIGNING_SECRET is correct in Cloudflare |
| Quiz not posting | Check Active box in Channels sheet + bot is in channel |
| No user data | Make sure users:read.email scope is added, reinstall app |

---

## Your Credentials (Keep Safe!)

| Item | Your Value |
|------|------------|
| Spreadsheet ID | |
| Apps Script API Key | |
| Apps Script Web App URL | |
| Slack Bot Token | |
| Slack Signing Secret | |
| Cloudflare Worker URL | |


