# Apps Script API Specification

## Overview

This document defines the REST API contract between the Cloudflare Worker and the Google Apps Script backend.

**Base URL:** `https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec`

**Authentication:** API key passed as query parameter `apiKey` or `key`

---

## Endpoints

### 1. Health Check

**Purpose:** Verify API is working and sheets are connected.

```
GET ?action=health&apiKey={key}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "version": "3.0.0",
    "architecture": "hybrid",
    "sheetsConnected": true,
    "timestamp": "2024-01-15T10:30:00.000Z"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 2. Get Random Question

**Purpose:** Retrieve a random question that hasn't been asked recently (24 hours).

```
GET ?action=getQuestion&apiKey={key}&markAsAsked=true
```

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `markAsAsked` | string | No | If "true", updates the Last Asked timestamp |

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "Q001",
    "question": "What is the capital of France?",
    "options": {
      "A": "London",
      "B": "Paris",
      "C": "Berlin",
      "D": "Madrid"
    },
    "correctAnswer": "B",
    "source": "Geography 101",
    "explanation": "Paris has been the capital of France since..."
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Error Response (404):**
```json
{
  "success": false,
  "error": "No questions available",
  "code": 404,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 3. Get Leaderboard

**Purpose:** Retrieve the top N users by correct answers.

```
GET ?action=getLeaderboard&apiKey={key}&limit=10
```

**Parameters:**
| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `limit` | number | No | 10 | Number of results to return |

**Response:**
```json
{
  "success": true,
  "data": {
    "leaders": [
      {
        "rank": 1,
        "userId": "U123ABC",
        "username": "john.doe",
        "name": "John Doe",
        "correct": 42,
        "wrong": 8,
        "accuracy": 84
      },
      {
        "rank": 2,
        "userId": "U456DEF",
        "username": "jane.smith",
        "name": "Jane Smith",
        "correct": 38,
        "wrong": 12,
        "accuracy": 76
      }
    ],
    "totalPlayers": 150
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Empty Leaderboard Response:**
```json
{
  "success": true,
  "data": {
    "leaders": [],
    "totalPlayers": 0,
    "message": "No scores yet!"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 4. Get User Stats

**Purpose:** Retrieve statistics for a specific user.

```
GET ?action=getUserStats&apiKey={key}&userId=U123ABC
```

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `userId` | string | Yes | Slack user ID |

**Response (User Found):**
```json
{
  "success": true,
  "data": {
    "userId": "U123ABC",
    "username": "john.doe",
    "name": "John Doe",
    "found": true,
    "rank": 5,
    "totalPlayers": 150,
    "correct": 42,
    "wrong": 8,
    "accuracy": 84,
    "lastUpdated": "2024-01-15T10:30:00.000Z"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (User Not Found):**
```json
{
  "success": true,
  "data": {
    "userId": "U123ABC",
    "found": false,
    "message": "No stats yet! Answer a quiz to get started."
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 5. Submit Answer

**Purpose:** Submit an answer, verify it, update leaderboard, and log the response.

```
GET ?action=submitAnswer&apiKey={key}&userId=U123&questionId=Q001&answer=B&username=john
```

Or via POST:
```
POST ?action=submitAnswer&apiKey={key}
Content-Type: application/json

{
  "userId": "U123ABC",
  "questionId": "Q001",
  "answer": "B",
  "username": "john.doe"
}
```

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `userId` | string | Yes | Slack user ID |
| `questionId` | string | Yes | Question ID being answered |
| `answer` | string | Yes | User's answer (A, B, C, or D) |
| `username` | string | No | Slack username (for logging) |

**Response (Answer Accepted):**
```json
{
  "success": true,
  "data": {
    "accepted": true,
    "isCorrect": true,
    "userAnswer": "B",
    "correctAnswer": "B",
    "explanation": "Paris has been the capital since...",
    "source": "Geography 101",
    "newStats": {
      "correct": 43,
      "wrong": 8,
      "accuracy": 84
    }
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (Duplicate Answer):**
```json
{
  "success": true,
  "data": {
    "accepted": false,
    "duplicate": true,
    "previousAnswer": "A",
    "wasCorrect": false,
    "message": "You already answered this question. No retries allowed."
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (Wrong Answer):**
```json
{
  "success": true,
  "data": {
    "accepted": true,
    "isCorrect": false,
    "userAnswer": "A",
    "correctAnswer": "B",
    "explanation": "Paris has been the capital since...",
    "source": "Geography 101",
    "newStats": {
      "correct": 42,
      "wrong": 9,
      "accuracy": 82
    }
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 6. Get Active Channels

**Purpose:** Retrieve list of active channels where the bot should post.

```
GET ?action=getActiveChannels&apiKey={key}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "channels": [
      { "id": "C123ABC", "name": "#general" },
      { "id": "C456DEF", "name": "#quiz-channel" }
    ],
    "count": 2
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (Using Fallback):**
```json
{
  "success": true,
  "data": {
    "channels": [
      { "id": "C123ABC", "name": "Fallback Channel" }
    ],
    "count": 1,
    "fallback": true
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (No Channels):**
```json
{
  "success": true,
  "data": {
    "channels": [],
    "count": 0,
    "message": "No channels configured. Run discoverChannels() first."
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 7. Check Admin

**Purpose:** Check if a user is in the admin whitelist.

```
GET ?action=checkAdmin&apiKey={key}&userId=U123ABC
```

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `userId` | string | Yes | Slack user ID to check |

**Response:**
```json
{
  "success": true,
  "data": {
    "userId": "U123ABC",
    "isWhitelistedAdmin": true
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### 8. Mark Question As Asked (POST only)

**Purpose:** Mark a specific question as asked (separate from getQuestion for atomicity).

```
POST ?action=markQuestionAsked&apiKey={key}
Content-Type: application/json

{
  "questionId": "Q001"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "marked": true,
    "questionId": "Q001"
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Error Responses

All endpoints return consistent error responses:

### 401 Unauthorized
```json
{
  "success": false,
  "error": "Unauthorized: Invalid API key",
  "code": 401,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### 400 Bad Request
```json
{
  "success": false,
  "error": "Missing required parameter: userId",
  "code": 400,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### 404 Not Found
```json
{
  "success": false,
  "error": "Question not found: Q999",
  "code": 404,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "error": "Internal server error: [error message]",
  "code": 500,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Deployment Instructions

### 1. Set Up Script Properties

In the Apps Script editor, go to **Project Settings → Script Properties** and add:

| Property | Value | Description |
|----------|-------|-------------|
| `SPREADSHEET_ID` | Your sheet ID | ID from the Google Sheets URL |
| `API_KEYS` | `your-secret-key` | Comma-separated list of valid API keys |
| `SLACK_BOT_TOKEN` | `xoxb-...` | Slack bot token (for scheduled posts) |
| `ADMIN_USER_IDS` | `U123,U456` | Comma-separated admin user IDs |

### 2. Generate API Key

Run `generateApiKey()` in the Apps Script editor to create a secure key.

### 3. Deploy as Web App

1. Click **Deploy → New deployment**
2. Type: **Web app**
3. Execute as: **Me**
4. Who has access: **Anyone**
5. Click **Deploy**
6. Copy the Web App URL

### 4. Test Deployment

```bash
# Test health endpoint
curl "https://script.google.com/macros/s/{ID}/exec?action=health&apiKey=YOUR_KEY"

# Test getQuestion
curl "https://script.google.com/macros/s/{ID}/exec?action=getQuestion&apiKey=YOUR_KEY"
```

---

## Usage from Cloudflare Worker

```javascript
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/{ID}/exec';
const API_KEY = 'your-api-key';

async function getQuestion() {
  const url = `${APPS_SCRIPT_URL}?action=getQuestion&apiKey=${API_KEY}&markAsAsked=true`;
  const response = await fetch(url);
  const data = await response.json();
  
  if (!data.success) {
    throw new Error(data.error);
  }
  
  return data.data;
}

async function submitAnswer(userId, questionId, answer, username) {
  const url = `${APPS_SCRIPT_URL}?action=submitAnswer&apiKey=${API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, questionId, answer, username })
  });
  const data = await response.json();
  
  if (!data.success) {
    throw new Error(data.error);
  }
  
  return data.data;
}
```
