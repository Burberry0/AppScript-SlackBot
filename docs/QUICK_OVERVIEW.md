# Slack Quiz Bot - Quick Overview

## What It Does

Automatically posts trivia questions to your Slack workspace and tracks scores on a leaderboard.

---

## How Users Interact

| Action | What Happens |
|--------|--------------|
| **See a quiz** | Questions appear in designated Slack channels with A/B/C/D buttons |
| **Click to answer** | Get instant private feedback (correct/wrong + explanation) |
| **Type `/leaderboard`** | See the top 10 scorers |
| **Type `/mystats`** | See your personal stats and ranking |
| **Type `/quiz`** | Post a new question (admins only) |

---

## Where Data Lives

Everything is stored in a **Google Spreadsheet** you control:

- **Questions** - Add/edit quiz questions anytime
- **Leaderboard** - Auto-updated user scores
- **Response Log** - Full history of all answers
- **Channels** - Which Slack channels get quizzes

---

## Key Features

✅ **Instant responses** - No lag, answers register immediately  
✅ **Fair play** - One attempt per question, no retries  
✅ **Private feedback** - Only you see if you got it right  
✅ **Automatic scheduling** - Posts at 10 AM weekdays (adjustable via Apps Script)  
✅ **Easy management** - Add questions via Google Sheets  
✅ **Free to run** - Uses free tiers of all services  

---

## Architecture (Simple View)

```
Slack  →  Cloudflare Worker  →  Google Apps Script  →  Google Sheets
(Users)    (Fast responses)      (Data handling)       (Database)
```

---

## Adding Questions

1. Open the Google Spreadsheet
2. Go to "Questions" sheet  
3. Add a row: ID, Question, Options A-D, Correct Answer, Source, Explanation

Done! New questions automatically join the rotation.

---

## Managing Channels

1. In Google Sheets, go to "Channels" sheet
2. Check the "Active" box for channels that should receive quizzes
3. Make sure the bot is invited to those channels

---

## Admin Access

Two ways to be an admin (able to post quizzes):
1. Be a Slack workspace admin
2. Be added to the whitelist in the system

---

## Changing the Quiz Schedule

1. Open [script.google.com](https://script.google.com)
2. Open the Quiz Bot project
3. Click the **clock icon** (Triggers) on the left
4. Edit existing triggers or add new ones - no code needed!

---

## Documentation

| Guide | Description |
|-------|-------------|
| [HOW_IT_WORKS.md](./HOW_IT_WORKS.md) | Full system documentation |
| [APPS_SCRIPT_SETUP.md](./APPS_SCRIPT_SETUP.md) | Step-by-step setup guide |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Technical deployment |
