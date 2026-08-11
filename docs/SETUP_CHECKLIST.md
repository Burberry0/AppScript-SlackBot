# Quiz Bot Setup Checklist

Print this and check off each step as you complete it.

---

## 📊 Google Sheets

- [ ] Create new Google Spreadsheet
- [ ] Copy Spreadsheet ID from URL: `____________________________________________`
- [ ] Create **Questions** sheet with headers: ID, Question, Option A-D, Correct Answer, Source, Explanation
- [ ] Add at least 2-3 sample questions
- [ ] Create **Channels** sheet with headers: Active, Channel ID, Channel Name, Bot is Member?, Last Posted

---

## 📜 Google Apps Script

- [ ] Open Extensions → Apps Script
- [ ] Delete default code, paste `AppScript.js` contents
- [ ] Save and name project "Quiz Bot API"
- [ ] Run `generateApiKey()` and copy key: `____________________________________________`
- [ ] Add Script Properties:
  - [ ] `SPREADSHEET_ID` = (from above)
  - [ ] `API_KEYS` = (generated key)
  - [ ] `SLACK_BOT_TOKEN` = (leave empty for now)
- [ ] Deploy → New deployment → Web app
- [ ] Set "Who has access" to "Anyone"
- [ ] Authorize when prompted
- [ ] Copy Web App URL: `____________________________________________`
- [ ] Test in browser: `{URL}?action=health&apiKey={KEY}` - should show "success: true"

---

## 💬 Slack App

### Create App
- [ ] Go to api.slack.com/apps
- [ ] Create New App → From scratch
- [ ] Name: "Quiz Bot"
- [ ] Select workspace

### Add Scopes (OAuth & Permissions → Bot Token Scopes)
- [ ] `chat:write`
- [ ] `commands`
- [ ] `users:read`
- [ ] `users:read.email`
- [ ] `channels:read`
- [ ] `groups:read`
- [ ] `channels:join`

### Install & Get Tokens
- [ ] Install to Workspace
- [ ] Copy Bot Token (xoxb-...): `____________________________________________`
- [ ] Copy Signing Secret (Basic Information): `____________________________________________`

### Create Slash Commands (Request URL = placeholder for now)
- [ ] `/quiz` - Post a quiz question (admin)
- [ ] `/leaderboard` - View leaderboard
- [ ] `/mystats` - View personal stats
- [ ] `/quiz-help` - Show help
- [ ] `/participation` - See who's not completing quizzes (admin)

### Enable Interactivity
- [ ] Turn on Interactivity
- [ ] Set Request URL (placeholder for now)

---

## ☁️ Cloudflare Worker

### Prerequisites
- [ ] Node.js v20+ installed (`node --version`)
- [ ] Wrangler installed (`npm install -g wrangler`)
- [ ] Logged in (`wrangler login`)

### Deploy
```bash
cd slack-quiz-bot
npm install
```

- [ ] Set secrets:
```bash
wrangler secret put SLACK_BOT_TOKEN
wrangler secret put SLACK_SIGNING_SECRET
wrangler secret put APPS_SCRIPT_URL
wrangler secret put APPS_SCRIPT_API_KEY
```

- [ ] Deploy: `wrangler deploy`
- [ ] Copy Worker URL: `____________________________________________`

---

## 🔗 Connect Everything

### Update Slack App URLs
- [ ] Update ALL slash command Request URLs to Worker URL
- [ ] Update Interactivity Request URL to Worker URL
- [ ] Save all changes

### Update Apps Script
- [ ] Add `SLACK_BOT_TOKEN` to Script Properties
- [ ] Run `discoverChannels()`
- [ ] Check **Active** boxes for desired channels in Channels sheet
- [ ] (Optional) Run `discoverMembers()`

---

## ✅ Test

- [ ] Test `/quiz-help` in Slack → shows help
- [ ] Test `/leaderboard` → shows leaderboard or "no scores"
- [ ] Test `/mystats` → shows stats or "no stats"
- [ ] Test `/quiz` → posts question to channels
- [ ] Click answer button → get feedback
- [ ] Check Google Sheet → Response Log has entry
- [ ] Check Google Sheet → Leaderboard has entry

---

## ⏰ Set Up Scheduling (Optional)

- [ ] In Apps Script, go to Triggers (clock icon)
- [ ] Add Trigger:
  - Function: `scheduledPost`
  - Event source: Time-driven
  - Type: Day timer
  - Time: Your preferred time
- [ ] Test by running `scheduledPost` manually

---

## 📝 Credentials Summary

Fill in and store securely:

| Credential | Value |
|------------|-------|
| Spreadsheet ID | |
| Apps Script API Key | |
| Apps Script Web App URL | |
| Slack Bot Token (xoxb-) | |
| Slack Signing Secret | |
| Cloudflare Worker URL | |

---

## 🆘 If Something Goes Wrong

1. **Worker not responding**: Run `wrangler deploy` again
2. **"Unauthorized"**: Re-check SLACK_SIGNING_SECRET
3. **"Invalid API key"**: Re-check APPS_SCRIPT_API_KEY
4. **Quiz not posting**: Check Active checkbox + bot is channel member
5. **No email captured**: Add `users:read.email` scope and reinstall app


