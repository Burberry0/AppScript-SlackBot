/**
 * Integration Tests for Slack Quiz Bot Worker
 * 
 * These tests verify the complete request/response flow including:
 * - Slash command handling
 * - Button interaction handling
 * - Error scenarios
 * - Edge cases
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Import test payloads
import {
  quizCommand,
  leaderboardCommand,
  myStatsCommand,
  helpCommand,
  unknownCommand,
  answerButtonA,
  answerButtonB,
  invalidButtonPayload,
  missingQuestionIdPayload,
  unknownActionPayload,
  emptyActionsPayload,
  urlVerification,
  viewSubmission,
  mockQuestion,
  mockLeaderboard,
  mockEmptyLeaderboard,
  mockUserStats,
  mockNewUserStats,
  mockActiveChannels,
  mockNoActiveChannels,
  mockCorrectAnswer,
  mockIncorrectAnswer,
  mockDuplicateAnswer,
  mockIsAdmin,
  mockNotAdmin,
  mockHealthCheck,
  mockApiError,
  createSlashCommandRequest,
  createInteractionRequest,
  encodeFormData
} from './fixtures/payloads.js';

// Mock environment
const mockEnv = {
  SLACK_BOT_TOKEN: 'xoxb-test-token',
  SLACK_SIGNING_SECRET: '', // Empty to skip verification in tests
  APPS_SCRIPT_URL: 'https://script.google.com/test',
  APPS_SCRIPT_API_KEY: 'test-api-key',
  API_TIMEOUT: '5000',
  API_RETRIES: '1'
};

// Global fetch mock
let fetchMock;

beforeEach(() => {
  // Reset fetch mock before each test
  fetchMock = vi.fn();
  global.fetch = fetchMock;
});

afterEach(() => {
  vi.restoreAllMocks();
});

// Helper to mock Apps Script API responses
function mockAppsScriptResponse(response) {
  fetchMock.mockResolvedValueOnce({
    ok: true,
    text: async () => JSON.stringify(response)
  });
}

// Helper to mock Slack API responses (for users.info calls)
function mockSlackApiResponse(response = { ok: true }) {
  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => response,
    text: async () => JSON.stringify(response)
  });
}

describe('Integration Tests: Slash Commands', () => {
  
  describe('/quiz Command', () => {
    it('should post quiz to channels for admin user', async () => {
      const { default: worker } = await import('../src/index.js');
      
      // Mock API calls in order: isSlackAdmin (Slack API), checkAdmin (Apps Script), getQuestion, getActiveChannels, postToChannels
      mockSlackApiResponse({ ok: true, user: { is_admin: true } }); // Slack API admin check
      mockAppsScriptResponse(mockQuestion);
      mockAppsScriptResponse(mockActiveChannels);
      mockSlackApiResponse(); // For channel post 1
      mockSlackApiResponse(); // For channel post 2

      const request = createSlashCommandRequest(quizCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('Posted question');
    });

    it('should reject non-admin users', async () => {
      const { default: worker } = await import('../src/index.js');
      
      // Mock admin check - not admin via Slack, then not admin via Apps Script whitelist
      mockSlackApiResponse({ ok: true, user: { is_admin: false } }); // Slack API check - not admin
      mockAppsScriptResponse(mockNotAdmin); // Apps Script whitelist check - not admin

      const request = createSlashCommandRequest(quizCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('only workspace admins');
    });

    it('should handle no active channels gracefully', async () => {
      const { default: worker } = await import('../src/index.js');
      
      // Mock admin check success, then getQuestion, then no active channels
      mockSlackApiResponse({ ok: true, user: { is_admin: true } }); // Admin check passes
      mockAppsScriptResponse(mockQuestion);
      mockAppsScriptResponse(mockNoActiveChannels);

      const request = createSlashCommandRequest(quizCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('No active channels');
    });

    it('should handle Apps Script API errors', async () => {
      const { default: worker } = await import('../src/index.js');
      
      // Mock admin check success, then API error on getQuestion
      mockSlackApiResponse({ ok: true, user: { is_admin: true } }); // Admin check passes
      mockAppsScriptResponse(mockApiError); // getQuestion fails

      const request = createSlashCommandRequest(quizCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Failed to post question');
    });
  });

  describe('/leaderboard Command', () => {
    it('should return leaderboard with leaders', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockLeaderboard);

      const request = createSlashCommandRequest(leaderboardCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('🥇');
      expect(data.text).toContain('Alice');
      expect(data.text).toContain('25 total players');
    });

    it('should handle empty leaderboard', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockEmptyLeaderboard);

      const request = createSlashCommandRequest(leaderboardCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('No scores yet');
    });

    it('should handle API errors gracefully', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockApiError);

      const request = createSlashCommandRequest(leaderboardCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Failed to load leaderboard');
    });
  });

  describe('/mystats Command', () => {
    it('should return user stats for existing user', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockUserStats);

      const request = createSlashCommandRequest(myStatsCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('Stats');
      expect(data.text).toContain('Rank');
      expect(data.text).toContain('Correct');
    });

    it('should handle new user with no stats', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockNewUserStats);

      const request = createSlashCommandRequest(myStatsCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('No stats yet');
    });
  });

  describe('/quiz-help Command', () => {
    it('should return help message', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createSlashCommandRequest(helpCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('/quiz');
      expect(data.text).toContain('/leaderboard');
      expect(data.text).toContain('/mystats');
    });
  });

  describe('Unknown Command', () => {
    it('should return error for unknown commands', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createSlashCommandRequest(unknownCommand);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Unknown command');
    });
  });
});

describe('Integration Tests: Button Interactions', () => {
  
  describe('Answer Submission', () => {
    it('should handle correct answer', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockCorrectAnswer);
      mockSlackApiResponse(); // For response_url post

      const request = createInteractionRequest(answerButtonA);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_type).toBe('ephemeral');
      expect(data.text).toContain('Correct');
    });

    it('should handle incorrect answer', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockIncorrectAnswer);
      mockSlackApiResponse();

      const request = createInteractionRequest(answerButtonB);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Sorry');
      expect(data.text).toContain('correct answer was');
    });

    it('should handle duplicate answer', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockDuplicateAnswer);
      mockSlackApiResponse();

      const request = createInteractionRequest(answerButtonA);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('already answered');
    });
  });

  describe('Error Scenarios', () => {
    it('should handle invalid button value JSON', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createInteractionRequest(invalidButtonPayload);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Invalid button data');
    });

    it('should handle missing question_id', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createInteractionRequest(missingQuestionIdPayload);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Missing question ID');
    });

    it('should handle unknown action type', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createInteractionRequest(unknownActionPayload);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Unknown action');
    });

    it('should handle empty actions array', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createInteractionRequest(emptyActionsPayload);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('No action provided');
    });

    it('should handle Apps Script API errors on answer submission', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockApiError);

      const request = createInteractionRequest(answerButtonA);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.text).toContain('Failed to submit answer');
    });
  });

  describe('View Submission', () => {
    it('should handle view submission (clear response)', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = createInteractionRequest(viewSubmission);
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.response_action).toBe('clear');
    });
  });
});

describe('Integration Tests: URL Verification', () => {
  it('should respond to URL verification challenge', async () => {
    const { default: worker } = await import('../src/index.js');

    const request = new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(urlVerification)
    });

    const response = await worker.fetch(request, mockEnv, {});
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).toBe(urlVerification.challenge);
  });
});

describe('Integration Tests: Request Validation', () => {
  it('should reject GET requests to root', async () => {
    const { default: worker } = await import('../src/index.js');

    const request = new Request('http://localhost/', { method: 'GET' });
    const response = await worker.fetch(request, mockEnv, {});

    expect(response.status).toBe(405);
  });

  it('should handle CORS preflight', async () => {
    const { default: worker } = await import('../src/index.js');

    const request = new Request('http://localhost/', { method: 'OPTIONS' });
    const response = await worker.fetch(request, mockEnv, {});

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  it('should reject unsupported content types', async () => {
    const { default: worker } = await import('../src/index.js');

    const request = new Request('http://localhost/', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'invalid'
    });

    const response = await worker.fetch(request, mockEnv, {});
    expect(response.status).toBe(400);
  });
});

describe('Integration Tests: Health Endpoints', () => {
  describe('GET /health', () => {
    it('should return worker health status', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = new Request('http://localhost/health', { method: 'GET' });
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('ok');
      expect(data.version).toBe('3.0.0');
      expect(data.architecture).toBe('hybrid');
      expect(data.config.appsScriptUrl).toBe('configured');
      expect(data.config.slackBotToken).toBe('configured');
    });

    it('should show missing config when env vars not set', async () => {
      const { default: worker } = await import('../src/index.js');

      const request = new Request('http://localhost/health', { method: 'GET' });
      const response = await worker.fetch(request, {}, {});
      const data = await response.json();

      expect(data.config.appsScriptUrl).toBe('missing');
      expect(data.config.slackBotToken).toBe('missing');
    });
  });

  describe('GET /api-health', () => {
    it('should test Apps Script API connectivity', async () => {
      const { default: worker } = await import('../src/index.js');
      
      mockAppsScriptResponse(mockHealthCheck);

      const request = new Request('http://localhost/api-health', { method: 'GET' });
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.worker).toBe('ok');
      expect(data.appsScript.status).toBe('ok');
    });

    it('should report API errors', async () => {
      const { default: worker } = await import('../src/index.js');
      
      fetchMock.mockRejectedValueOnce(new Error('Connection refused'));

      const request = new Request('http://localhost/api-health', { method: 'GET' });
      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(503);
      expect(data.appsScript.status).toBe('error');
    });
  });
});

describe('Integration Tests: Performance', () => {
  it('should respond within 3 seconds for slash commands', async () => {
    const { default: worker } = await import('../src/index.js');
    
    mockAppsScriptResponse(mockLeaderboard);

    const start = Date.now();
    const request = createSlashCommandRequest(leaderboardCommand);
    await worker.fetch(request, mockEnv, {});
    const duration = Date.now() - start;

    // Should be well under 3 seconds (Slack timeout)
    expect(duration).toBeLessThan(3000);
  });

  it('should respond within 3 seconds for button clicks', async () => {
    const { default: worker } = await import('../src/index.js');
    
    mockAppsScriptResponse(mockCorrectAnswer);
    mockSlackApiResponse();

    const start = Date.now();
    const request = createInteractionRequest(answerButtonA);
    await worker.fetch(request, mockEnv, {});
    const duration = Date.now() - start;

    expect(duration).toBeLessThan(3000);
  });
});

describe('Integration Tests: Edge Cases', () => {
  it('should handle special characters in question text', async () => {
    const { buildQuestionMessage } = await import('../src/utils/slack.js');
    
    const questionWithSpecialChars = {
      id: 'Q001',
      question: 'What does <script>alert("XSS")</script> do?',
      options: {
        A: 'Option with & ampersand',
        B: 'Option with < less than',
        C: 'Option with > greater than',
        D: 'Normal option'
      }
    };

    const message = buildQuestionMessage(questionWithSpecialChars);
    
    // Should be sanitized
    expect(message.blocks[1].text.text).not.toContain('<script>');
    expect(message.blocks[1].text.text).toContain('&lt;script&gt;');
  });

  it('should handle empty user name gracefully', async () => {
    const { buildAnswerFeedback } = await import('../src/utils/slack.js');
    
    const result = { isCorrect: true, correctAnswer: 'B' };
    const message = buildAnswerFeedback(result, null);

    expect(message.text).toContain('Correct');
    expect(message.text).toContain('there'); // Default fallback
  });

  it('should handle network timeouts', async () => {
    const { default: worker } = await import('../src/index.js');
    
    // Simulate timeout
    fetchMock.mockImplementationOnce(() => 
      new Promise((_, reject) => {
        const error = new Error('Timeout');
        error.name = 'AbortError';
        reject(error);
      })
    );

    const request = createSlashCommandRequest(leaderboardCommand);
    const response = await worker.fetch(request, mockEnv, {});
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toContain('Failed');
  });

  it('should handle malformed JSON from Apps Script', async () => {
    const { default: worker } = await import('../src/index.js');
    
    fetchMock.mockResolvedValueOnce({
      ok: true,
      text: async () => 'not valid json'
    });

    const request = createSlashCommandRequest(leaderboardCommand);
    const response = await worker.fetch(request, mockEnv, {});
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toContain('Failed');
  });

  it('should handle unknown payload types gracefully', async () => {
    const { default: worker } = await import('../src/index.js');

    const unknownPayload = {
      type: 'unknown_type',
      data: 'some data'
    };

    const request = new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(unknownPayload)
    });

    const response = await worker.fetch(request, mockEnv, {});
    expect(response.status).toBe(200);
  });
});
