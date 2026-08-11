# 🎯 Quiz Bot - Quick Start Card

*Print this single page for easy reference*

---

## Slack Commands

| Command | Who | What |
|---------|-----|------|
| `/quiz` | Admin | Post a quiz question |
| `/leaderboard` | All | View top 10 scores |
| `/mystats` | All | View your stats |
| `/participation` | Admin | See who's not participating |
| `/quiz-help` | All | Show all commands |

---

## Google Sheet Tabs

| Tab | Purpose | Edit? |
|-----|---------|-------|
| **Questions** | Quiz questions & answers | ✅ Yes |
| **Channels** | Where quizzes post | ✅ Check Active box |
| **Leaderboard** | User scores | ❌ Auto-managed |
| **Response Log** | All answers | ❌ Auto-managed |
| **Members** | User list | ❌ Auto-managed |

---

## Common Tasks

### Add a Question
1. Open Questions tab
2. Add new row: ID, Question, Options A-D, Correct (A/B/C/D), Source, Explanation

### Enable a Channel
1. Open Channels tab
2. ☑️ Check the **Active** box
3. Verify "Bot is Member?" = Yes ✓

### Refresh Members List
1. Extensions → Apps Script
2. Select: `discoverMembers`
3. Click ▶ Run

### Set Up Daily Quizzes
1. Extensions → Apps Script
2. Click ⏰ Triggers
3. Add: `scheduledPost` → Time-driven → Day timer

---

## Quick Troubleshooting

| Problem | Fix |
|---------|-----|
| Quiz won't post | Check Active ✓ in Channels sheet |
| Bot not in channel | In Slack: `/invite @Quiz Bot` |
| No names in report | Run `discoverMembers()` |
| "Already posted today" | Delete LAST_POST_DATE in Script Properties |

---

## Important URLs

| What | Location |
|------|----------|
| Google Sheet | (Your spreadsheet URL) |
| Apps Script | Extensions → Apps Script |
| Cloudflare | dash.cloudflare.com |
| Slack App | api.slack.com/apps |

---

## Health Check

Visit: `https://your-worker.workers.dev/health`

Should show: `"status": "ok"`

---

## Emergency Contacts

| Issue | Who to Contact |
|-------|----------------|
| Questions/Content | (Your team) |
| Technical Issues | (Developer) |

---

*Quiz Bot v3.0.0*

