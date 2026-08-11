# Apps Script Setup Guide

This guide walks you through setting up the Google Apps Script backend for the Slack Quiz Bot.

---

## Prerequisites

Before starting, you need:

- [ ] A Google account
- [ ] A Google Spreadsheet for storing quiz data
- [ ] Your Slack Bot Token (`xoxb-...`)
- [ ] Access to [script.google.com](https://script.google.com)

---

## Step 1: Create the Google Spreadsheet

### 1.1 Create a New Spreadsheet

1. Go to [sheets.google.com](https://sheets.google.com)
2. Click **+ Blank** to create a new spreadsheet
3. Name it something like "Quiz Bot Data"

### 1.2 Create the Required Sheets

Create these 4 sheets (tabs at the bottom):

#### Sheet 1: "Questions"
| Column A | Column B | Column C | Column D | Column E | Column F | Column G | Column H | Column I |
|----------|----------|----------|----------|----------|----------|----------|----------|----------|
| **ID** | **Question** | **Option A** | **Option B** | **Option C** | **Option D** | **Correct** | **Source** | **Explanation** |
| Q001 | What is 2+2? | 3 | 4 | 5 | 6 | B | Math 101 | Basic addition |
| Q002 | Capital of France? | London | Paris | Berlin | Rome | B | Geography | Paris since 987 AD |

#### Sheet 2: "Leaderboard"
| Column A | Column B | Column C | Column D | Column E | Column F | Column G | Column H |
|----------|----------|----------|----------|----------|----------|----------|----------|
| **User ID** | **Username** | **Real Name** | **Email** | **Total Correct** | **Total Wrong** | **Accuracy %** | **Last Updated** |

*(Leave this empty - it fills automatically)*

#### Sheet 3: "Response Log"
| Column A | Column B | Column C | Column D | Column E | Column F |
|----------|----------|----------|----------|----------|----------|
| **Timestamp** | **User ID** | **Username** | **Question ID** | **Answer** | **Correct** |

*(Leave this empty - it fills automatically)*

#### Sheet 4: "Channels"
| Column A | Column B | Column C | Column D | Column E |
|----------|----------|----------|----------|----------|
| **Active** | **Channel ID** | **Channel Name** | **Bot is Member?** | **Last Posted** |

*(This will be populated later using a function)*

### 1.3 Get Your Spreadsheet ID

1. Look at your browser's address bar
2. The URL looks like: `https://docs.google.com/spreadsheets/d/ABC123xyz.../edit`
3. Copy the part between `/d/` and `/edit` - that's your **Spreadsheet ID**

```
https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit
                                       └─────────────────────────────────────────┘
                                                    This is your ID
```

**Save this ID - you'll need it in Step 3.**

---

## Step 2: Set Up Apps Script

### 2.1 Open Apps Script

1. Go to [script.google.com](https://script.google.com)
2. Click **New project**
3. Click on "Untitled project" at the top and rename it to "Quiz Bot API"

### 2.2 Add the Code

1. You'll see a file called `Code.gs` with some default code
2. **Delete all the default code**
3. Copy the entire contents of the `Code.gs` file provided to you
4. Paste it into the editor
5. Press **Ctrl+S** (or **Cmd+S** on Mac) to save

```
┌─────────────────────────────────────────────────────────────────┐
│  Apps Script Editor                                             │
├─────────────────────────────────────────────────────────────────┤
│  Files           │  Code.gs                                     │
│  ─────           │  ────────────────────────────────────────    │
│  > Code.gs       │  /**                                         │
│                  │   * Slack Quiz Bot - Apps Script API         │
│                  │   * ...                                      │
│                  │   */                                         │
│                  │                                              │
│                  │  // Paste all code here                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## Step 3: Configure Script Properties

### 3.1 Open Project Settings

1. Click the **gear icon** (⚙️) on the left sidebar
2. Or go to **Project Settings** from the menu

### 3.2 Scroll to Script Properties

1. Scroll down to find **Script Properties**
2. Click **Add script property**

### 3.3 Add Required Properties

Add these properties one by one:

| Property | Value | Notes |
|----------|-------|-------|
| `SPREADSHEET_ID` | Your spreadsheet ID from Step 1.3 | Required |
| `SLACK_BOT_TOKEN` | Your Slack bot token (`xoxb-...`) | Required for scheduled posts |

**To add each property:**
1. Click **Add script property**
2. Enter the Property name (exactly as shown)
3. Enter the Value
4. Click **Save**

```
┌─────────────────────────────────────────────────────────────────┐
│  Script Properties                                              │
├─────────────────────────────────────────────────────────────────┤
│  Property              │  Value                                 │
│  ─────────────────────────────────────────────────────────────  │
│  SPREADSHEET_ID        │  1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs... │
│  SLACK_BOT_TOKEN       │  xoxb-1234567890-abcdefghij...        │
│                                                                 │
│  [+ Add script property]                                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## Step 4: Generate an API Key

The API key secures your Apps Script so only authorized systems can access it.

### 4.1 Run the Generator

1. Go back to the **Editor** (</> icon on left sidebar)
2. In the code editor, find the function dropdown at the top
3. Select **generateApiKey**
4. Click **Run** (▶️ button)

```
┌─────────────────────────────────────────────────────────────────┐
│  [generateApiKey        ▼]  [▶️ Run]  [🐛 Debug]                │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Authorize the Script

**First time only:** Google will ask for permissions.

1. Click **Review permissions**
2. Choose your Google account
3. Click **Advanced** → **Go to Quiz Bot API (unsafe)**
4. Click **Allow**

### 4.3 Copy the Generated Key

1. Click **Execution log** at the bottom of the screen
2. You'll see something like:
   ```
   Generated API Key: xK9mP2qR5tY8wZ3vN6bC1dF4gH7jL0aS
   Add this to Script Properties as API_KEYS
   ```
3. **Copy this key!**

### 4.4 Save the API Key

1. Go back to **Project Settings** (⚙️)
2. Add a new Script Property:
   - Property: `API_KEYS`
   - Value: (paste the key you copied)
3. Click **Save**

**Save this key somewhere safe - you'll need it for the Cloudflare Worker setup.**

---

## Step 5: Deploy as Web App

### 5.1 Create New Deployment

1. Click **Deploy** button (top right)
2. Select **New deployment**

### 5.2 Configure Deployment

1. Click the **gear icon** next to "Select type"
2. Choose **Web app**

3. Fill in:
   - **Description:** `Quiz Bot API v1` (or any description)
   - **Execute as:** `Me (your@email.com)`
   - **Who has access:** `Anyone`

```
┌─────────────────────────────────────────────────────────────────┐
│  New deployment                                                 │
├─────────────────────────────────────────────────────────────────┤
│  Select type: [Web app]                                         │
│                                                                 │
│  Configuration                                                  │
│  ─────────────                                                  │
│  Description:    [Quiz Bot API v1                    ]          │
│                                                                 │
│  Web app                                                        │
│  Execute as:     [Me (you@gmail.com)              ▼]            │
│  Who has access: [Anyone                          ▼]            │
│                                                                 │
│                                      [Cancel]  [Deploy]         │
└─────────────────────────────────────────────────────────────────┘
```

4. Click **Deploy**

### 5.3 Copy the Web App URL

After deployment, you'll see a success screen with your URL:

```
┌─────────────────────────────────────────────────────────────────┐
│  ✓ Deployment complete                                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Web app                                                        │
│  URL: https://script.google.com/macros/s/AKfycbx.../exec       │
│                                                    [📋 Copy]    │
│                                                                 │
│                                                      [Done]     │
└─────────────────────────────────────────────────────────────────┘
```

**Copy this URL - you'll need it for the Cloudflare Worker setup.**

---

## Step 6: Test the API

### 6.1 Quick Test

Open a new browser tab and paste this URL (replace with your values):

```
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?action=health&apiKey=YOUR_API_KEY
```

You should see a response like:
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "version": "3.0.0",
    "sheetsConnected": true
  }
}
```

### 6.2 Test Functions in Apps Script

You can also run test functions directly:

1. Go to the Editor
2. Select a test function from the dropdown:
   - `testApiConfig` - Check your configuration
   - `testHealth` - Test the health endpoint
   - `testGetQuestion` - Test question retrieval
3. Click **Run**
4. Check the **Execution log** for results

---

## Step 7: Discover Slack Channels

This populates the Channels sheet so the bot knows where to post.

### 7.1 Run discoverChannels

1. In the Apps Script editor
2. Select **discoverChannels** from the function dropdown
3. Click **Run**

### 7.2 Check Your Spreadsheet

1. Open your Google Spreadsheet
2. Go to the **Channels** sheet
3. You should see all your Slack channels listed

### 7.3 Activate Channels

1. In the **Active** column, check the box (✓) for channels where you want quizzes posted
2. Make sure those channels show "Yes ✓" in the "Bot is Member?" column
3. If a channel shows "No", invite the bot to that channel in Slack first

```
┌──────────┬────────────┬───────────────┬────────────────┬─────────────┐
│  Active  │ Channel ID │ Channel Name  │ Bot is Member? │ Last Posted │
├──────────┼────────────┼───────────────┼────────────────┼─────────────┤
│    ✓     │ C01234ABC  │ #general      │ Yes ✓          │             │
│    ✓     │ C05678DEF  │ #quiz-time    │ Yes ✓          │             │
│          │ C09012GHI  │ #random       │ No (invite bot)│             │
└──────────┴────────────┴───────────────┴────────────────┴─────────────┘
```

---

## Step 8: Set Up Quiz Schedule (Optional)

To have quizzes post automatically:

### 8.1 Run setupSchedule

1. In the Apps Script editor
2. Select **setupSchedule** from the function dropdown
3. Click **Run**

This creates triggers to post at **10:00 AM, Monday-Friday**.

### 8.2 View/Edit Triggers

1. Click the **clock icon** (⏰) on the left sidebar (Triggers)
2. You'll see your scheduled triggers listed
3. Click the **pencil icon** to edit the time
4. Click the **trash icon** to delete a trigger

```
┌─────────────────────────────────────────────────────────────────┐
│  Triggers                                              [+ Add]  │
├─────────────────────────────────────────────────────────────────┤
│  Function       │  Deployment  │  Event       │  Schedule       │
│  ─────────────────────────────────────────────────────────────  │
│  scheduledPost  │  Head        │  Time-driven │  Mon 10:00 AM   │
│  scheduledPost  │  Head        │  Time-driven │  Tue 10:00 AM   │
│  scheduledPost  │  Head        │  Time-driven │  Wed 10:00 AM   │
│  scheduledPost  │  Head        │  Time-driven │  Thu 10:00 AM   │
│  scheduledPost  │  Head        │  Time-driven │  Fri 10:00 AM   │
└─────────────────────────────────────────────────────────────────┘
```

### 8.3 Change Schedule Time

To change when quizzes post:

1. Delete the existing triggers (trash icon for each)
2. Click **+ Add Trigger**
3. Configure:
   - Choose function: `scheduledPost`
   - Event source: `Time-driven`
   - Type of time-based trigger: `Day timer`
   - Time of day: (choose your preferred time)
4. Click **Save**

---

## Step 9: Add Admin Users (Optional)

To allow specific users to post quizzes with `/quiz`:

### 9.1 Get Slack User IDs

1. In Slack, click on a user's profile
2. Click **More** (⋯)
3. Click **Copy member ID**

### 9.2 Add to Whitelist

1. In Apps Script, go to **Project Settings** (⚙️)
2. Add a new Script Property:
   - Property: `ADMIN_USER_IDS`
   - Value: `U01234ABC,U05678DEF` (comma-separated IDs)
3. Click **Save**

---

## Summary: What You Need for Cloudflare Worker

After completing this setup, you should have:

| Item | Where to Find It | Example |
|------|------------------|---------|
| **Apps Script URL** | Step 5.3 | `https://script.google.com/macros/s/AKfycbx.../exec` |
| **API Key** | Step 4.3 | `xK9mP2qR5tY8wZ3vN6bC1dF4gH7jL0aS` |

These will be used as secrets in the Cloudflare Worker:
- `APPS_SCRIPT_URL` = Your Web App URL
- `APPS_SCRIPT_API_KEY` = Your generated API key

---

## Updating the Code Later

If you need to update the Apps Script code:

1. Make your changes in the editor
2. Save (Ctrl+S)
3. Click **Deploy** → **Manage deployments**
4. Click the **pencil icon** next to your deployment
5. Under "Version", select **New version**
6. Click **Deploy**

**Important:** After updating, the URL stays the same - no need to update anything else!

---

## Troubleshooting

### "Script function not found"
- Make sure you saved the code (Ctrl+S)
- Check that all code was pasted correctly

### "Unauthorized" errors
- Verify `API_KEYS` is set in Script Properties
- Make sure you're using the correct API key

### "Spreadsheet not found"
- Check `SPREADSHEET_ID` in Script Properties
- Make sure the ID is correct (no extra spaces)

### Channels sheet is empty after discoverChannels
- Verify `SLACK_BOT_TOKEN` is set correctly
- Make sure the token starts with `xoxb-`

### Triggers not firing
- Check the Triggers page for any error notifications
- Verify the time zone is correct in Project Settings

### Changes not taking effect
- Create a new deployment version (see "Updating the Code Later")

---

## Quick Reference: Script Properties

| Property | Required | Description |
|----------|----------|-------------|
| `SPREADSHEET_ID` | ✅ | Google Sheets ID |
| `API_KEYS` | ✅ | Comma-separated API keys |
| `SLACK_BOT_TOKEN` | For schedules | Bot token for posting |
| `ADMIN_USER_IDS` | Optional | Comma-separated admin user IDs |
| `SLACK_CHANNEL_ID` | Optional | Fallback channel ID |

---

## Quick Reference: Functions

| Function | Purpose | When to Run |
|----------|---------|-------------|
| `generateApiKey()` | Create secure API key | Once during setup |
| `discoverChannels()` | Find all Slack channels | After setup, when channels change |
| `setupSchedule()` | Create 10 AM weekday triggers | Once for automatic posting |
| `setup()` | Remove old triggers | If migrating from old version |
| `testApiConfig()` | Check configuration | Anytime to verify setup |
| `testHealth()` | Test API health | To verify everything works |

---

*Setup complete! Your Apps Script is now ready to power the Quiz Bot.* 🎉
