# Participation Tracking Enhancement Summary

## Overview
Enhanced the Apps Script participation tracking code to provide **clear daily, weekly, and monthly reports** focused on identifying who didn't respond to quiz questions.

## What Was Enhanced

### 1. ✅ Daily Participation (Today's Quiz)
**Function**: `getDailyQuizParticipation()`
**Location**: Code.gs lines 2072-2288

**Key Enhancements**:
- **Prioritizes today's quiz** (checks today first, then last 24 hours)
- **WHO DIDN'T ANSWER** - Primary focus with sorted list by name
  - Includes: userId, username, realName, email, channels
  - Perfect for follow-up and engagement efforts
- **WHO ANSWERED** - Enhanced with response details
  - Includes: answeredAt timestamp, isCorrect, answer, responseTimeMinutes
  - Sorted by response time (fastest first)
- **Response Analytics**:
  - correctCount, wrongCount, accuracy percentage
  - earliestResponse, latestResponse, responseWindowMinutes
  - Shows how long it took for all responses to come in

**API Response Structure**:
```json
{
  "dailyQuiz": {
    "hasRecentQuiz": true,
    "questionId": "Q123",
    "questionText": "What is the capital of France?",
    "postedDate": "2026-01-12T10:00:00Z",

    // Response window analytics
    "earliestResponse": "2026-01-12T10:02:00Z",
    "latestResponse": "2026-01-12T14:35:00Z",
    "responseWindowMinutes": 273,

    // Who answered (sorted by response time)
    "answered": [
      {
        "userId": "U123",
        "username": "john",
        "realName": "John Doe",
        "email": "john@company.com",
        "answeredAt": "2026-01-12T10:02:00Z",
        "isCorrect": true,
        "answer": "B",
        "responseTimeMinutes": 0  // Fastest responder
      }
    ],
    "answeredCount": 45,
    "correctCount": 38,
    "wrongCount": 7,
    "accuracy": 84,

    // WHO DIDN'T ANSWER - sorted alphabetically
    "notAnswered": [
      {
        "userId": "U456",
        "username": "jane",
        "realName": "Jane Smith",
        "email": "jane@company.com",
        "channels": "#general, #quiz-time"
      }
    ],
    "notAnsweredCount": 15,

    // Summary
    "participationRate": 75,
    "totalMembers": 60
  }
}
```

### 2. ✅ Weekly Participation (Last 7 Days)
**Function**: `getDailyParticipationTrends()`
**Location**: Code.gs lines 2290-2391

**Existing Features** (already good):
- Daily breakdown for last 7 days
- Who didn't answer each specific day
- Participation rate per day
- Average participation rate across the week

**API Response Structure**:
```json
{
  "dailyTrends": {
    "period": "Last 7 days",
    "days": [
      {
        "date": "2026-01-12",
        "displayDate": "Sun 1/12",
        "answeredCount": 45,
        "participationRate": 75,
        "notAnswered": [
          {
            "userId": "U456",
            "username": "jane",
            "realName": "Jane Smith",
            "email": "jane@company.com"
          }
        ]
      }
    ],
    "averageParticipationRate": 78,
    "totalMembers": 60
  }
}
```

### 3. ✅ Monthly Participation (Last 30 Days)
**Function**: `getMonthlyParticipation()`
**Location**: Code.gs lines 1870-2070

**Existing Features** (already good):
- Who participated vs didn't participate in last 30 days
- Who dropped off (was active early but stopped)
- Who is consistent (active throughout)
- Weekly breakdown (week 1, 2, 3, 4)
- Quiz count per user

**API Response Structure**:
```json
{
  "monthly": {
    "period": "Last 30 days",
    "totalMembers": 60,

    // Participated in last 30 days
    "participated": [
      {
        "userId": "U123",
        "username": "john",
        "realName": "John Doe",
        "email": "john@company.com",
        "quizCount": 15,
        "firstAnswer": "2025-12-15T10:05:00Z",
        "lastAnswer": "2026-01-12T10:02:00Z",
        "answersByWeek": {
          "week1": 3,
          "week2": 4,
          "week3": 5,
          "week4": 3
        }
      }
    ],
    "participatedCount": 50,

    // Didn't participate at all
    "notParticipated": [
      {
        "userId": "U789",
        "username": "bob",
        "realName": "Bob Wilson",
        "email": "bob@company.com"
      }
    ],
    "notParticipatedCount": 10,

    // Dropped off (was active early but stopped)
    "droppedOff": [
      {
        "userId": "U456",
        "username": "jane",
        "realName": "Jane Smith",
        "email": "jane@company.com",
        "quizCount": 8,
        "daysSinceLastAnswer": 12
      }
    ],
    "droppedOffCount": 5,

    // Consistent participants
    "consistent": [...],
    "consistentCount": 35,

    // Weekly breakdown
    "byWeek": {
      "week1": { "count": 45 },
      "week2": { "count": 48 },
      "week3": { "count": 42 },
      "week4": { "count": 40 }
    },

    "participationRate": 83
  }
}
```

## How to Use

### 1. From Slack (via /participation command)
```
/participation
```
This returns a comprehensive report with:
- Today's quiz non-responders (immediate action)
- Last 7 days daily breakdown
- Last 30 days aggregate analysis

### 2. From Apps Script (manual testing)
```javascript
// Run in Apps Script editor
var report = generateParticipationReport();
Logger.log(JSON.stringify(report, null, 2));
```

### 3. Via API (from Worker)
```bash
GET https://script.google.com/...?action=getParticipationReport&days=7
```

## Report Structure

The `generateParticipationReport()` function returns an object with these main properties:

```javascript
{
  // DAILY: Today's specific quiz
  dailyQuiz: {
    notAnswered: [...],  // WHO TO FOLLOW UP WITH TODAY
    answered: [...],
    questionId: "Q123",
    questionText: "...",
    participationRate: 75
  },

  // WEEKLY: Last 7 days trends
  dailyTrends: {
    days: [
      {
        displayDate: "Sun 1/12",
        notAnswered: [...],  // WHO DIDN'T ANSWER THIS DAY
        participationRate: 75
      }
    ],
    averageParticipationRate: 78
  },

  // MONTHLY: Last 30 days aggregate
  monthly: {
    notParticipated: [...],  // NEVER ANSWERED IN 30 DAYS
    droppedOff: [...],       // WAS ACTIVE BUT STOPPED
    participated: [...],
    participationRate: 83
  },

  // Legacy fields (still included)
  totalMembers: 60,
  neverParticipated: [...],
  inactive: [...],
  active: [...]
}
```

## Key Benefits

### For Daily Follow-Up
- **Clear list** of who didn't answer today's quiz
- **Contact info** (email, channels) for immediate outreach
- **Response analytics** (who answered fast, accuracy rate)

### For Weekly Analysis
- **Day-by-day breakdown** showing participation trends
- **Identify patterns** (e.g., "participation drops on Fridays")
- **Track improvement** over the week

### For Monthly Strategy
- **Long-term engagement** tracking
- **Identify drop-offs** (users who stopped participating)
- **Find consistent participants** for recognition
- **Weekly aggregate** data for trend analysis

## Testing

1. **Run `discoverMembers()`** first to populate the Members sheet
2. **Run `/participation`** in Slack to see the enhanced report
3. **Check the `notAnswered` arrays** in each section (daily, weekly, monthly)

## Example Output in Slack

The `/participation` command now shows:

```
📊 Enhanced Participation Report

📅 Today's Quiz Participation
Question: What is the capital of France?
ID: Q123
Participation Rate: 75% (45/60)

✅ Answered (45):
• John Doe
• Sarah Johnson
...and 43 more

❌ Didn't Answer (15):
• Jane Smith - jane@company.com
• Bob Wilson - bob@company.com
• Alice Brown - alice@company.com
...and 12 more

📊 Daily Participation Trends (Last 7 Days)
Average: 78%

Sun 1/12: 75% (45/60) 📈
❌ Didn't Answer (15):
• Jane Smith - jane@company.com
• Bob Wilson - bob@company.com
...
```

## Changes Made to Code.gs

### Lines 2072-2288: `getDailyQuizParticipation()`
- Added `todayStart` to prioritize today's quiz
- Track `isCorrect`, `answer`, and response timestamps
- Calculate `responseTimeMinutes` for each responder
- Sort `notAnswered` alphabetically by name
- Sort `answered` by response time (fastest first)
- Include `channels` in notAnswered for outreach
- Added response window analytics

### Lines 2393-2418: `generateParticipationReport()` documentation
- Enhanced JSDoc with clear structure explanation
- Documents the three-level analysis (daily, weekly, monthly)
- Clarifies what each level provides

## No Breaking Changes

All existing functionality remains intact. The enhancements:
- ✅ Add new fields (backward compatible)
- ✅ Sort existing arrays for better readability
- ✅ Include more details in existing objects
- ✅ Maintain all existing API contracts

## Next Steps

To use the enhanced participation tracking:

1. **Deploy the updated Code.gs** to Apps Script
2. **Test with `/participation`** command in Slack
3. **Review non-responder lists** for follow-up
4. **Track trends** over days and weeks
5. **Identify engagement patterns** in your team
