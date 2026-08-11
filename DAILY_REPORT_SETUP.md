# Daily Participation Report - Automated Setup

## Overview
Added an automated daily participation report that sends a private DM to the admin every weekday at **6:00 PM CST** with detailed information about who participated in today's quiz.

## What Was Added

### 1. New Function: `sendDailyParticipationToAdmin()`
**Location**: Code.gs lines 1489-1607

**What it does**:
- Runs automatically Monday-Friday at 6 PM CST
- Gets today's quiz participation data
- Formats a detailed report
- Sends it as a private DM to the admin (only the admin can see it)

### 2. Updated Function: `setupSchedule()`
**Location**: Code.gs lines 1315-1359

**Now sets up TWO triggers**:
- **10 AM CST**: Posts quiz question to channels
- **6 PM CST**: Sends participation report to admin

### 3. Helper Functions Added:
- `sendSlackDM()` - Sends private direct messages (lines 1609-1660)
- `formatTime()` - Formats timestamps nicely (lines 1662-1678)

## Report Format

The admin receives a DM with this format:

```
📊 Daily Participation Report

Question ID: Q123
Question: What is the capital of France?
Posted: 10:05 AM

📈 Summary
• Participation Rate: 75% (45/60)
• Correct: 38 | Wrong: 7 | Accuracy: 84%
• Response Window: 273 minutes

✅ Answered (45):
✓ John Doe (+2m)
✓ Sarah Johnson (+5m)
✗ Bob Wilson (+12m)
✓ Alice Brown (+15m)
...and 41 more

❌ Didn't Answer (15):
• Jane Smith (jane@company.com)
• Mike Davis (mike@company.com)
• Lisa Garcia (lisa@company.com)
• Tom Anderson (tom@company.com)
...and 11 more
```

## Key Features

### Privacy
- ✅ **Only the workspace admin sees this** - sent as a private DM
- ✅ Not visible in any channels
- ✅ Hardcoded to user: **adminuser** (U0123456789)

### Data Included
1. **Question Details**
   - Question ID
   - Question text
   - Time posted

2. **Summary Statistics**
   - Participation rate (%)
   - Who answered (correct/wrong)
   - Accuracy rate
   - Response time window

3. **Who Answered** (up to 10 shown)
   - Name
   - Correctness (✓ or ✗)
   - Response time (how many minutes after first response)
   - Sorted by fastest first

4. **Who Didn't Answer** (up to 15 shown)
   - Name
   - Email (for easy follow-up)
   - Sorted alphabetically

## Setup Instructions

### 1. Admin User ID (Already Configured)
✅ **Hardcoded to the workspace admin**
- Username: adminuser
- Email: admin@example.com
- User ID: U0123456789

No configuration needed - the report will automatically go to admin's DMs.

### 2. Ensure Timezone is CST
Apps Script Editor → Project Settings (gear icon):
- Set "Time zone" to **(GMT-06:00) Central Time - Chicago**

### 3. Run Setup
In Apps Script Editor, run:
```javascript
setupSchedule()
```

This creates triggers for:
- ✅ Quiz posting at 10 AM CST (Mon-Fri)
- ✅ Daily report at 6 PM CST (Mon-Fri)

### 4. Verify Triggers
Apps Script Editor → Triggers (clock icon on left sidebar)

You should see:
- `scheduledPost` - Runs Mon-Fri at 10 AM
- `sendDailyParticipationToAdmin` - Runs Mon-Fri at 6 PM

## Required Slack Permissions

The bot needs these scopes (should already be configured):
- `chat:write` - To send messages
- `users:read` - To get user info
- `im:write` - To send DMs

## Testing

### Manual Test (Before 6 PM)
Run this in Apps Script Editor:
```javascript
sendDailyParticipationToAdmin()
```

This will:
- Get today's quiz data
- Send report to admin
- Show logs with success/failure

### What Happens If...

**No quiz posted today?**
→ Admin receives: "⚠️ No quiz was posted today."

**No members discovered?**
→ Admin receives: "⚠️ Cannot generate daily participation report: No member data. Run `discoverMembers()` in Apps Script."

**Everyone answered?**
→ Report shows: "🎉 Everyone answered!"

**No one answered?**
→ Report shows all members in "Didn't Answer" section

## Schedule Summary

| Time | Action | Trigger Function |
|------|--------|------------------|
| 10:00 AM CST | Post quiz to channels | `scheduledPost()` |
| 6:00 PM CST | Send participation report to admin | `sendDailyParticipationToAdmin()` |

Both run **Monday-Friday only**.

## Customization Options

### Change Report Time
Edit `setupSchedule()` line 1352:
```javascript
.atHour(18)  // Change 18 to different hour (0-23)
```

Common options:
- `17` = 5 PM
- `18` = 6 PM (current)
- `19` = 7 PM
- `20` = 8 PM

### Change Number of People Shown
Edit `sendDailyParticipationToAdmin()`:
```javascript
// Line 1563: Change who answered limit
var showCount = Math.min(10, dailyData.answered.length);  // Change 10

// Line 1582: Change who didn't answer limit
var showNotAnswered = Math.min(15, dailyData.notAnswered.length);  // Change 15
```

### Send to Different User
The function is currently **hardcoded to the workspace admin** (U0123456789).

To send to a different user, modify line 1506 in Code.gs:
```javascript
// Current: Hardcoded to admin
var adminUserId = 'U0123456789';

// Change to different user ID:
var adminUserId = 'U_NEW_USER_ID';
```

## Troubleshooting

### Report not received?
1. Check Apps Script execution logs (View → Logs)
2. Verify trigger exists (Triggers icon on left)
3. Verify timezone is America/Chicago (CST)
4. Check bot has `im:write` permission
5. Confirm the workspace admin (U0123456789) is in the workspace

### Wrong time?
- Verify timezone in Project Settings
- Triggers use script timezone, not your local timezone

### Shows "No members data"?
Run in Apps Script:
```javascript
discoverMembers()
```

### Report shows yesterday's quiz?
- The report looks for quizzes posted in last 24 hours
- If run before quiz posts (e.g., 6 AM), it shows previous day
- Normal behavior: 6 PM report shows quiz from 10 AM same day

## Example Log Output

When the report is sent successfully:
```
📧 Sending daily participation report to the workspace admin: U0123456789
✅ Daily participation report sent to admin
```

When there's an issue:
```
❌ Failed to send daily participation report
```

## Next Steps

1. **Run `setupSchedule()`** to activate both triggers
2. **Wait for 6 PM** or manually test with `sendDailyParticipationToAdmin()`
3. **Check your Slack DMs** for the report
4. **Use the non-responder list** for follow-up with team members

The admin now gets automatic daily insights into team participation! 📊
