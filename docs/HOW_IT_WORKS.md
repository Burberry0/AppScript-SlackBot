# Slack Quiz Bot - How It Works

## Overview

The Slack Quiz Bot is an automated quiz system that posts trivia questions to your Slack workspace and tracks user scores on a leaderboard. It's designed for team engagement, training, or just fun!

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              YOUR SLACK WORKSPACE                           │
│                                                                             │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐  │
│  │  /quiz      │    │/leaderboard │    │  /mystats   │    │ Quiz Button │  │
│  │  Command    │    │  Command    │    │  Command    │    │   Click     │  │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘    └──────┬──────┘  │
└─────────┼──────────────────┼──────────────────┼──────────────────┼─────────┘
          │                  │                  │                  │
          ▼                  ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CLOUDFLARE WORKER (Edge Server)                      │
│                                                                             │
│   ⚡ Instant response to all Slack interactions (< 100ms)                   │
│   🔒 Verifies all requests are actually from Slack                          │
│   📋 Routes commands to the right handler                                   │
│                                                                             │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       GOOGLE APPS SCRIPT (Backend API)                      │
│                                                                             │
│   📊 All data operations (questions, scores, answers)                       │
│   💾 Direct connection to Google Sheets                                     │
│   🔐 API key authentication                                                 │
│                                                                             │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        GOOGLE SHEETS (Database)                             │
│                                                                             │
│   📝 Questions     - All quiz questions with answers                        │
│   🏆 Leaderboard   - User scores and rankings                               │
│   📋 Response Log  - History of all answers                                 │
│   📺 Channels      - Where quizzes get posted                               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## User Experience

### 1. Quiz Questions Appear in Slack

When a quiz is posted (either manually by an admin or automatically on a schedule), users see:

```
┌─────────────────────────────────────────────────────────┐
│  🎯 Quiz Time!                                          │
│                                                         │
│  Q: What is the capital of France?                      │
│                                                         │
│  A: London                                              │
│  B: Paris                                               │
│  C: Berlin                                              │
│  D: Madrid                                              │
│                                                         │
│  ┌───┐  ┌───┐  ┌───┐  ┌───┐                            │
│  │ A │  │ B │  │ C │  │ D │    ← Click to answer       │
│  └───┘  └───┘  └───┘  └───┘                            │
└─────────────────────────────────────────────────────────┘
```

### 2. Users Click to Answer

- Users click one of the A/B/C/D buttons to submit their answer
- **One attempt per question** - no retries allowed to keep it fair
- Instant feedback shows if they were right or wrong

### 3. Feedback is Private

After answering, only the user who clicked sees:

**If Correct:**
```
✅ Correct! Well done, @username!

The answer is B: Paris

📚 Source: Geography 101
💡 Paris has been the capital of France since...

Your stats: 43 correct | 8 wrong | 84% accuracy
```

**If Wrong:**
```
❌ Sorry, that's not right.

You answered: A
Correct answer: B (Paris)

📚 Source: Geography 101
💡 Paris has been the capital of France since...

Your stats: 42 correct | 9 wrong | 82% accuracy
```

---

## Slash Commands

Users can type these commands in any channel:

| Command | What It Does | Who Can Use |
|---------|--------------|-------------|
| `/quiz` | Posts a new quiz question to all active channels | **Admins only** |
| `/leaderboard` | Shows the top 10 scorers | Everyone |
| `/mystats` | Shows your personal stats and ranking | Everyone |
| `/quiz-help` | Shows help information | Everyone |

### Leaderboard Example

```
🏆 Quiz Leaderboard

 #  Name           Score   Accuracy
 1  🥇 John Doe      42      84%
 2  🥈 Jane Smith    38      76%
 3  🥉 Bob Wilson    35      70%
 4  Alice Brown      33      82%
 5  Charlie Lee      31      68%
 ...

Total Players: 150
```

### My Stats Example

```
📊 Your Quiz Stats

Name: John Doe
Rank: #5 of 150 players

✅ Correct: 42
❌ Wrong: 8
📈 Accuracy: 84%

Keep it up! 🎯
```

---

## Data Storage (Google Sheets)

All data is stored in a Google Spreadsheet with four sheets:

### 1. Questions Sheet
| ID | Question | Option A | Option B | Option C | Option D | Correct | Source | Explanation | Last Asked |
|----|----------|----------|----------|----------|----------|---------|--------|-------------|------------|
| Q001 | What is the capital of France? | London | Paris | Berlin | Madrid | B | Geography 101 | Paris has been... | 1/15/2024 |

**Key Points:**
- Add new questions by adding rows
- "Correct" column = the right answer (A, B, C, or D)
- "Last Asked" is auto-updated to avoid repeating questions within 24 hours

### 2. Leaderboard Sheet
| User ID | Username | Real Name | Email | Total Correct | Total Wrong | Accuracy % | Last Updated |
|---------|----------|-----------|-------|---------------|-------------|------------|--------------|
| U123ABC | john.doe | John Doe | john@co.com | 42 | 8 | 84% | 1/15/2024 |

**Key Points:**
- Automatically updated when users answer questions
- Sorted by "Total Correct" for rankings

### 3. Response Log Sheet
| Timestamp | User ID | Username | Question ID | Answer | Correct |
|-----------|---------|----------|-------------|--------|---------|
| 1/15/2024 10:30 | U123ABC | john.doe | Q001 | B | Yes |

**Key Points:**
- Complete audit trail of all answers
- Prevents duplicate answers (one try per question per user)

### 4. Channels Sheet
| Active | Channel ID | Channel Name | Bot is Member? | Last Posted |
|--------|------------|--------------|----------------|-------------|
| ✓ | C123ABC | #general | Yes ✓ | 1/15/2024 |
| | C456DEF | #random | Yes ✓ | |

**Key Points:**
- Check the "Active" box for channels where you want quizzes posted
- Bot must be a member of the channel to post

---

## Automatic Quiz Scheduling

Quizzes post automatically using **Apps Script Triggers** - managed through a simple UI.

### Default Schedule
- **10:00 AM, Monday-Friday** (your local timezone)
- Posts to all channels marked "Active" in the Channels sheet

### How to Change the Schedule

1. Open **Apps Script** at [script.google.com](https://script.google.com)
2. Open your Quiz Bot project
3. Click the **clock icon** (⏰) on the left sidebar → "Triggers"
4. You'll see triggers listed for each day:

```
┌─────────────────────────────────────────────────────────────────┐
│  Triggers                                                       │
├─────────────────────────────────────────────────────────────────┤
│  scheduledPost  │  Time-driven  │  Monday    │  10:00 AM  [✏️]  │
│  scheduledPost  │  Time-driven  │  Tuesday   │  10:00 AM  [✏️]  │
│  scheduledPost  │  Time-driven  │  Wednesday │  10:00 AM  [✏️]  │
│  scheduledPost  │  Time-driven  │  Thursday  │  10:00 AM  [✏️]  │
│  scheduledPost  │  Time-driven  │  Friday    │  10:00 AM  [✏️]  │
└─────────────────────────────────────────────────────────────────┘
```

5. **To change time:** Click the pencil icon (✏️) → adjust time → Save
6. **To delete a day:** Click the trash icon (🗑️)
7. **To add a new trigger:** Click "+ Add Trigger" button

### Adding a New Trigger

1. Click **+ Add Trigger**
2. Configure:
   - **Function:** `scheduledPost`
   - **Event source:** `Time-driven`
   - **Type:** `Day timer` (for daily) or `Week timer` (for specific days)
   - **Time:** Choose your preferred time
3. Click **Save**

No code changes needed! Everything is managed through this UI.

---

## Admin Controls

### Who is an Admin?

Admins can post quizzes using `/quiz`. There are two ways to be an admin:

1. **Slack Workspace Admin** - Anyone with admin privileges in Slack
2. **Whitelist** - Specific user IDs added to the Apps Script configuration

### Managing Questions

1. Open the Google Spreadsheet
2. Go to the "Questions" sheet
3. Add/edit/delete rows as needed
4. Changes take effect immediately

### Managing Channels

1. Run `discoverChannels()` in Apps Script to find all channels
2. Open the "Channels" sheet
3. Check the "Active" box for channels where quizzes should appear
4. Make sure the bot is a member of those channels

---

## Security Features

| Feature | Description |
|---------|-------------|
| **Request Verification** | Every request from Slack is cryptographically verified using Slack's signing secret |
| **API Key Authentication** | The Worker authenticates with Apps Script using a secret API key |
| **Admin Restrictions** | Only authorized admins can post quizzes |
| **Duplicate Prevention** | Users can only answer each question once |
| **No Data Exposure** | Quiz answers are never sent to channels - only shown privately to the user who answered |

---

## Performance

| Metric | Value |
|--------|-------|
| Response Time | < 100ms (instant feel for users) |
| Uptime | 99.9%+ (Cloudflare's global edge network) |
| Scalability | Handles thousands of simultaneous users |
| Cost | Free tier covers typical usage |

### Why It's Fast

The **hybrid architecture** ensures instant responses:

1. **Cloudflare Worker** handles all Slack communication instantly from edge servers worldwide
2. **Apps Script** handles data operations in the background
3. Users never have to wait for the database

---

## System Components Summary

| Component | Purpose | Technology |
|-----------|---------|------------|
| **Slack App** | User interface, commands, buttons | Slack Platform |
| **Cloudflare Worker** | Fast request handling, routing | JavaScript on Edge |
| **Google Apps Script** | Data operations, business logic | JavaScript |
| **Google Sheets** | Data storage, easy editing | Spreadsheet |

---

## Typical User Flow

```
1. Admin runs /quiz or scheduled cron fires
          │
          ▼
2. System picks a random question (not asked in 24h)
          │
          ▼
3. Question posted to all active Slack channels
          │
          ▼
4. Users see question with A/B/C/D buttons
          │
          ▼
5. User clicks an answer button
          │
          ▼
6. System checks if already answered (prevents cheating)
          │
          ▼
7. Answer verified against correct answer
          │
          ▼
8. User's score updated on leaderboard
          │
          ▼
9. Private feedback sent to user only
          │
          ▼
10. Answer logged for audit trail
```

---

## Adding New Questions

To add questions to your quiz:

1. Open the Google Spreadsheet
2. Go to the **Questions** sheet
3. Add a new row with:
   - **ID**: Unique identifier (e.g., Q001, Q002)
   - **Question**: The quiz question
   - **Option A-D**: Four possible answers
   - **Correct**: Which option is correct (A, B, C, or D)
   - **Source**: Where the question came from (optional)
   - **Explanation**: Why the answer is correct (optional, shown to users)

That's it! The new question will automatically be included in the rotation.

---

## Support & Maintenance

### Health Checks

- Visit `https://your-worker.workers.dev/health` - Worker status
- Visit `https://your-worker.workers.dev/api-health` - Full system status

### Logs

- **Cloudflare Dashboard**: Real-time Worker logs
- **Apps Script**: Execution logs in the editor
- **Google Sheets**: Response Log sheet for answer history

### Common Issues

| Issue | Solution |
|-------|----------|
| Bot not responding | Check Worker health endpoint |
| Questions not posting | Verify channels have "Active" checked and bot is a member |
| Users can't answer | Check if they already answered (Response Log) |
| Slow responses | This shouldn't happen with the hybrid architecture |

---

## Cost

Both Cloudflare Workers and Google Apps Script offer generous free tiers:

| Service | Free Tier |
|---------|-----------|
| Cloudflare Workers | 100,000 requests/day |
| Google Apps Script | 6 minutes execution/day, 20,000 URL calls/day |
| Google Sheets | 5 million cells |

**Typical quiz bot usage stays well within free tiers.**

---

## Related Documentation

| Document | Description |
|----------|-------------|
| [APPS_SCRIPT_SETUP.md](./APPS_SCRIPT_SETUP.md) | Step-by-step Apps Script setup guide |
| [QUICK_OVERVIEW.md](./QUICK_OVERVIEW.md) | One-page system overview |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Technical deployment details |

---

*Need help? Check the Apps Script execution logs or Cloudflare Worker logs for errors.*
