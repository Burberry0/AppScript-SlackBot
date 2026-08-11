# Quiz Bot - Client Guide

Welcome! This guide covers everything you need to manage your Slack Quiz Bot.

---

## Quick Start

Your Quiz Bot is already set up! Here's what you can do:

| Task | Where |
|------|-------|
| Add/edit questions | Google Spreadsheet → "Questions" sheet |
| View scores | Google Spreadsheet → "Leaderboard" sheet |
| Change schedule | Apps Script → Triggers |
| Choose channels | Google Spreadsheet → "Channels" sheet |

---

## 📝 Adding Quiz Questions

### Open Your Spreadsheet

1. Open the Google Spreadsheet (link provided separately)
2. Go to the **"Questions"** sheet (tab at bottom)

### Add a New Question

Add a new row with these columns:

| Column | What to Enter | Example |
|--------|---------------|---------|
| **ID** | Unique identifier | Q001, Q002, Q003... |
| **Question** | The quiz question | What year was the company founded? |
| **Option A** | First answer choice | 2010 |
| **Option B** | Second answer choice | 2015 |
| **Option C** | Third answer choice | 2018 |
| **Option D** | Fourth answer choice | 2020 |
| **Correct** | The right answer (A, B, C, or D) | B |
| **Source** | Where this came from (optional) | Company History |
| **Explanation** | Why it's correct (shown to users) | Founded in 2015 by... |

### Example Questions Sheet

| ID | Question | Option A | Option B | Option C | Option D | Correct | Source | Explanation |
|----|----------|----------|----------|----------|----------|---------|--------|-------------|
| Q001 | What is 2+2? | 3 | 4 | 5 | 6 | B | Math | Basic addition |
| Q002 | Capital of France? | London | Paris | Berlin | Rome | B | Geography | Paris since 987 AD |
| Q003 | Year we were founded? | 2010 | 2015 | 2018 | 2020 | B | Company | Founded in 2015 |

### Tips for Good Questions

✅ **Do:**
- Keep questions clear and concise
- Make wrong answers plausible (not obviously wrong)
- Add explanations - users love learning why!
- Use a mix of difficulty levels

❌ **Don't:**
- Use trick questions
- Make all wrong answers silly
- Repeat questions (check existing ones first)

---

## 🏆 Viewing the Leaderboard

### In Slack
Anyone can type `/leaderboard` to see the top 10 scores.

### In the Spreadsheet
1. Open the Google Spreadsheet
2. Go to the **"Leaderboard"** sheet

You'll see:
| User ID | Username | Real Name | Total Correct | Total Wrong | Accuracy % | Last Updated |
|---------|----------|-----------|---------------|-------------|------------|--------------|
| U123... | john.doe | John Doe | 42 | 8 | 84% | 1/15/2024 |

**Note:** This updates automatically when users answer questions.

---

## ⏰ Changing the Quiz Schedule

### Current Schedule
By default, quizzes post at **10:00 AM, Monday-Friday**.

### To Change the Time

1. Go to [script.google.com](https://script.google.com)
2. Open your Quiz Bot project
3. Click the **clock icon** (⏰) on the left sidebar
4. You'll see a trigger for each day:

```
scheduledPost | Time-driven | Monday    | 10:00 AM
scheduledPost | Time-driven | Tuesday   | 10:00 AM
scheduledPost | Time-driven | Wednesday | 10:00 AM
scheduledPost | Time-driven | Thursday  | 10:00 AM
scheduledPost | Time-driven | Friday    | 10:00 AM
```

5. Click the **pencil icon** (✏️) next to any trigger
6. Change the time
7. Click **Save**

### To Add or Remove Days

**Remove a day:** Click the trash icon (🗑️) next to that trigger

**Add a day (e.g., Saturday):**
1. Click **+ Add Trigger**
2. Set:
   - Function: `scheduledPost`
   - Event source: `Time-driven`
   - Type: `Week timer`
   - Day: `Saturday`
   - Time: `10am to 11am` (or your preferred time)
3. Click **Save**

---

## 📺 Managing Quiz Channels

### Which Channels Get Quizzes?

Quizzes only post to channels marked as "Active" in your spreadsheet.

### To Change Active Channels

1. Open the Google Spreadsheet
2. Go to the **"Channels"** sheet
3. Check (✓) or uncheck the **Active** column

| Active | Channel ID | Channel Name | Bot is Member? |
|--------|------------|--------------|----------------|
| ✓ | C01234ABC | #general | Yes ✓ |
| ✓ | C05678DEF | #quiz-channel | Yes ✓ |
|   | C09012GHI | #random | Yes ✓ |

### Adding the Bot to a New Channel

If you want quizzes in a channel that's not listed:

1. In Slack, go to that channel
2. Type: `/invite @Quiz Bot`
3. In Apps Script, run **discoverChannels** to refresh the list
4. Check the "Active" box for that channel

---

## 🎯 Posting a Quiz Manually

Admins can post a quiz anytime (doesn't wait for schedule):

1. In any Slack channel, type: `/quiz`
2. The bot posts a question to all active channels

**Note:** Only admins can use `/quiz`. Regular users will see an error.

---

## 📊 Viewing Answer History

To see who answered what:

1. Open the Google Spreadsheet
2. Go to the **"Response Log"** sheet

| Timestamp | User ID | Username | Question ID | Answer | Correct |
|-----------|---------|----------|-------------|--------|---------|
| 1/15/24 10:32 | U123... | john.doe | Q001 | B | Yes |
| 1/15/24 10:33 | U456... | jane.smith | Q001 | A | No |

This is useful for:
- Seeing which questions are too easy/hard
- Checking if someone answered a specific question
- Auditing the quiz system

---

## 🔧 Common Tasks

### "I want to post a quiz right now"
→ Type `/quiz` in Slack (admin only)

### "I want to see who's winning"
→ Type `/leaderboard` in Slack, or check the Leaderboard sheet

### "I want to add more questions"
→ Add rows to the Questions sheet in Google Spreadsheet

### "I want quizzes at a different time"
→ Edit triggers in Apps Script (see "Changing the Quiz Schedule")

### "I want quizzes in a new channel"
→ Invite the bot to that channel, then check "Active" in Channels sheet

### "I want to stop quizzes temporarily"
→ Uncheck all channels in the Channels sheet, or delete the triggers

### "Someone answered already but says they didn't"
→ Check the Response Log sheet for their answer

---

## ❓ Troubleshooting

### Quiz didn't post at scheduled time
1. Check Apps Script → Triggers → make sure triggers exist
2. Check Apps Script → Executions → look for errors
3. Verify at least one channel is marked "Active"

### Bot says "not a member" for a channel
1. In Slack, go to that channel
2. Type `/invite @Quiz Bot`
3. Try again

### User says they can't answer
- They may have already answered that question (one try only!)
- Check Response Log to see if they already submitted

### "/quiz" says unauthorized
- That user isn't an admin
- Only workspace admins or whitelisted users can post quizzes

### Questions are repeating
- Questions won't repeat within 24 hours
- If you have few questions, add more!
- Check the "Last Asked" column in Questions sheet

---

## 📞 Getting Help

If something isn't working:

1. **Check Apps Script logs:**
   - Go to [script.google.com](https://script.google.com)
   - Open your project
   - Click **Executions** (left sidebar)
   - Look for red error messages

2. **Check the spreadsheet:**
   - Make sure sheets have correct names: Questions, Leaderboard, Response Log, Channels
   - Make sure Questions have all required columns filled

3. **Contact support** with:
   - What you were trying to do
   - What happened instead
   - Any error messages you saw

---

## 📋 Quick Reference

### Slack Commands

| Command | Who Can Use | What It Does |
|---------|-------------|--------------|
| `/quiz` | Admins only | Post a quiz to all active channels |
| `/leaderboard` | Everyone | See top 10 scores |
| `/mystats` | Everyone | See your personal stats |
| `/quiz-help` | Everyone | Show help message |

### Spreadsheet Sheets

| Sheet | Purpose | You Edit? |
|-------|---------|-----------|
| Questions | Quiz questions and answers | ✅ Yes |
| Leaderboard | User scores | ❌ Auto-updated |
| Response Log | Answer history | ❌ Auto-updated |
| Channels | Where quizzes post | ✅ Yes (Active column) |

### Key Links

| What | Link |
|------|------|
| Google Spreadsheet | *(provided separately)* |
| Apps Script | [script.google.com](https://script.google.com) |
| Slack App Settings | [api.slack.com/apps](https://api.slack.com/apps) |

---

*Questions? Contact your administrator.*


