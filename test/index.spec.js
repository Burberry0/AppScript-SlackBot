/**
 * Slack Quiz Bot Worker Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock environment
const mockEnv = {
  SLACK_BOT_TOKEN: 'xoxb-test-token',
  SLACK_SIGNING_SECRET: 'test-signing-secret',
  APPS_SCRIPT_URL: 'https://script.google.com/test',
  APPS_SCRIPT_API_KEY: 'test-api-key'
};

describe('Slack Quiz Bot Worker', () => {
  describe('Health Check', () => {
    it('should return health status', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/health', {
        method: 'GET'
      });

      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('ok');
      expect(data.version).toBe('3.0.0');
      expect(data.architecture).toBe('hybrid');
    });

    it('should show configuration status', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/health', {
        method: 'GET'
      });

      const response = await worker.fetch(request, mockEnv, {});
      const data = await response.json();

      expect(data.config.appsScriptUrl).toBe('configured');
      expect(data.config.slackBotToken).toBe('configured');
    });

    it('should show missing config', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/health', {
        method: 'GET'
      });

      const response = await worker.fetch(request, {}, {});
      const data = await response.json();

      expect(data.config.appsScriptUrl).toBe('missing');
    });
  });

  describe('Request Handling', () => {
    it('should reject non-POST requests to root', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/', {
        method: 'GET'
      });

      const response = await worker.fetch(request, mockEnv, {});
      expect(response.status).toBe(405);
    });

    it('should handle CORS preflight', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/', {
        method: 'OPTIONS'
      });

      const response = await worker.fetch(request, mockEnv, {});
      expect(response.status).toBe(204);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should handle URL verification challenge', async () => {
      const { default: worker } = await import('../src/index.js');
      
      const request = new Request('http://localhost/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'url_verification',
          challenge: 'test-challenge-123'
        })
      });

      const response = await worker.fetch(request, {}, {}); // No signing secret = skip verification
      const text = await response.text();

      expect(response.status).toBe(200);
      expect(text).toBe('test-challenge-123');
    });
  });

  describe('Message Formatting', () => {
    it('should build question message with buttons', async () => {
      const { buildQuestionMessage } = await import('../src/utils/slack.js');
      
      const question = {
        id: 'Q001',
        question: 'What is 2+2?',
        options: {
          A: '3',
          B: '4',
          C: '5',
          D: '6'
        }
      };

      const message = buildQuestionMessage(question);

      expect(message.text).toBe('🎯 Quiz Time!');
      expect(message.blocks).toHaveLength(3);
      expect(message.blocks[0].type).toBe('header');
      expect(message.blocks[2].type).toBe('actions');
      expect(message.blocks[2].elements).toHaveLength(4);
    });

    it('should sanitize user input', async () => {
      const { sanitize } = await import('../src/utils/slack.js');
      
      expect(sanitize('<script>alert("xss")</script>')).toBe('&lt;script&gt;alert("xss")&lt;/script&gt;');
      expect(sanitize('Normal text')).toBe('Normal text');
      expect(sanitize(null)).toBe('');
    });

    it('should build leaderboard message', async () => {
      const { buildLeaderboardMessage } = await import('../src/utils/slack.js');
      
      const data = {
        leaders: [
          { rank: 1, name: 'Alice', correct: 10, accuracy: 100 },
          { rank: 2, name: 'Bob', correct: 8, accuracy: 80 }
        ],
        totalPlayers: 50
      };

      const message = buildLeaderboardMessage(data);

      expect(message.response_type).toBe('ephemeral');
      expect(message.text).toContain('🥇');
      expect(message.text).toContain('Alice');
      expect(message.text).toContain('50 total players');
    });

    it('should build empty leaderboard message', async () => {
      const { buildLeaderboardMessage } = await import('../src/utils/slack.js');
      
      const message = buildLeaderboardMessage({ leaders: [], totalPlayers: 0 });

      expect(message.text).toContain('No scores yet');
    });

    it('should build correct answer feedback', async () => {
      const { buildAnswerFeedback } = await import('../src/utils/slack.js');
      
      const result = {
        isCorrect: true,
        correctAnswer: 'B',
        explanation: 'This is why',
        newStats: { correct: 10, accuracy: 85 }
      };

      const message = buildAnswerFeedback(result, 'Alice');

      expect(message.text).toContain('Correct');
      expect(message.text).toContain('Alice');
      expect(message.text).toContain('This is why');
    });

    it('should build incorrect answer feedback', async () => {
      const { buildAnswerFeedback } = await import('../src/utils/slack.js');
      
      const result = {
        isCorrect: false,
        correctAnswer: 'B',
        explanation: 'The correct answer was B'
      };

      const message = buildAnswerFeedback(result, 'Bob');

      expect(message.text).toContain('Sorry');
      expect(message.text).toContain('Bob');
      expect(message.text).toContain('*B*');
    });

    it('should build duplicate answer feedback', async () => {
      const { buildAnswerFeedback } = await import('../src/utils/slack.js');
      
      const result = {
        duplicate: true,
        wasCorrect: true,
        message: 'You already answered correctly!'
      };

      const message = buildAnswerFeedback(result, 'Charlie');

      expect(message.text).toContain('already answered');
    });
  });

  describe('Apps Script Client', () => {
    it('should create client from env', async () => {
      const { createAppsScriptClient } = await import('../src/services/appsScript.js');
      
      const client = createAppsScriptClient(mockEnv);
      
      expect(client.baseUrl).toBe(mockEnv.APPS_SCRIPT_URL);
      expect(client.apiKey).toBe(mockEnv.APPS_SCRIPT_API_KEY);
    });

    it('should throw if env missing', async () => {
      const { createAppsScriptClient } = await import('../src/services/appsScript.js');
      
      expect(() => createAppsScriptClient({})).toThrow('APPS_SCRIPT_URL');
    });
  });

  describe('Security', () => {
    it('should validate Slack response URLs', async () => {
      const { isValidResponseUrl } = await import('../src/services/slack.js');
      
      expect(isValidResponseUrl('https://hooks.slack.com/commands/T123/456/abc')).toBe(true);
      expect(isValidResponseUrl('https://slack.com/api/response')).toBe(true);
      expect(isValidResponseUrl('https://evil.com/fake')).toBe(false);
      expect(isValidResponseUrl(null)).toBe(false);
      expect(isValidResponseUrl('')).toBe(false);
    });
  });

  describe('Button Value Parsing', () => {
    it('should parse valid button value', async () => {
      const { parseButtonValue } = await import('../src/handlers/interactivity.js');
      
      const value = JSON.stringify({ question_id: 'Q001', answer: 'B' });
      const result = parseButtonValue(value);

      expect(result.questionId).toBe('Q001');
      expect(result.answer).toBe('B');
    });

    it('should return null for invalid JSON', async () => {
      const { parseButtonValue } = await import('../src/handlers/interactivity.js');
      
      expect(parseButtonValue('not-json')).toBeNull();
    });

    it('should return null for missing fields', async () => {
      const { parseButtonValue } = await import('../src/handlers/interactivity.js');
      
      expect(parseButtonValue(JSON.stringify({ question_id: 'Q001' }))).toBeNull();
      expect(parseButtonValue(JSON.stringify({ answer: 'B' }))).toBeNull();
    });
  });
});
