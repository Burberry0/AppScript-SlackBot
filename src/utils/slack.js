/**
 * Slack Message Formatting Utilities
 * 
 * Builds Block Kit messages for quiz questions,
 * leaderboard displays, stats, and feedback.
 */

/**
 * Sanitizes input to prevent Slack markdown injection
 * @param {string} input - Raw input
 * @returns {string} Sanitized string
 */
export function sanitize(input) {
  if (!input || typeof input !== 'string') return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Builds Block Kit blocks for a quiz question
 * @param {Object} question - Question data from API
 * @param {string} question.id - Question ID
 * @param {string} question.question - Question text
 * @param {Object} question.options - Answer options {A, B, C, D}
 * @returns {Object} Slack message with blocks
 */
export function buildQuestionMessage(question) {
  const q = sanitize(question.question);
  const options = {
    A: sanitize(question.options.A),
    B: sanitize(question.options.B),
    C: sanitize(question.options.C),
    D: sanitize(question.options.D)
  };

  return {
    text: '🎯 Quiz Time!', // Fallback text
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: '🎯 Quiz Time!', emoji: true }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Q: ${q}*\n\nA: ${options.A}\nB: ${options.B}\nC: ${options.C}\nD: ${options.D}`
        }
      },
      {
        type: 'actions',
        elements: ['A', 'B', 'C', 'D'].map(letter => ({
          type: 'button',
          text: { type: 'plain_text', text: letter, emoji: true },
          value: JSON.stringify({ 
            question_id: question.id, 
            answer: letter 
          }),
          action_id: `answer_${letter.toLowerCase()}`,
          style: 'primary'
        }))
      }
    ]
  };
}

/**
 * Builds a leaderboard message
 * @param {Object} data - Leaderboard data from API
 * @param {Array} data.leaders - Array of leader objects
 * @param {number} data.totalPlayers - Total player count
 * @returns {Object} Slack message
 */
export function buildLeaderboardMessage(data) {
  if (!data.leaders || data.leaders.length === 0) {
    return {
      response_type: 'ephemeral',
      text: '📊 No scores yet! Be the first to answer a quiz question!'
    };
  }

  const medals = ['🥇', '🥈', '🥉'];
  const lines = data.leaders.map((player, index) => {
    const medal = index < 3 ? medals[index] : `${index + 1}.`;
    const name = sanitize(player.name || player.username || 'Unknown');
    return `${medal} *${name}* - ${player.correct} correct (${player.accuracy}%)`;
  });

  return {
    response_type: 'ephemeral',
    text: '*🏆 Top 10 Quiz Leaders*\n\n' + lines.join('\n') + 
          `\n\n_${data.totalPlayers} total players_`
  };
}

/**
 * Builds a user stats message
 * @param {Object} data - User stats from API
 * @returns {Object} Slack message
 */
export function buildStatsMessage(data) {
  if (!data.found) {
    return {
      response_type: 'ephemeral',
      text: '📊 No stats yet! Answer a quiz question to get started.'
    };
  }

  const name = sanitize(data.name || data.username || 'You');
  
  return {
    response_type: 'ephemeral',
    text: `*📊 ${name}'s Stats*\n\n` +
          `🏅 Rank: #${data.rank} of ${data.totalPlayers}\n` +
          `✅ Correct: ${data.correct}\n` +
          `❌ Wrong: ${data.wrong}\n` +
          `📈 Accuracy: ${data.accuracy}%`
  };
}

/**
 * Builds answer feedback message
 * @param {Object} result - Submit answer result from API
 * @param {string} userName - User's display name
 * @returns {Object} Slack message
 */
export function buildAnswerFeedback(result, userName) {
  const name = sanitize(userName || 'there');

  // Handle duplicate answer
  if (result.duplicate) {
    const emoji = result.wasCorrect ? '✅' : '⚠️';
    return {
      response_type: 'ephemeral',
      replace_original: false,
      text: `${emoji} ${result.message}`
    };
  }

  // Build feedback message
  let text;
  if (result.isCorrect) {
    text = `🎉 *Correct*, ${name}! Great job!`;
  } else {
    text = `❌ Sorry ${name}, the correct answer was *${result.correctAnswer}*.`;
  }

  // Add explanation if available
  if (result.explanation) {
    text += `\n\n_${sanitize(result.explanation)}_`;
  }

  // Add source if available
  if (result.source) {
    text += `\n\n📚 Source: ${sanitize(result.source)}`;
  }

  // Add updated stats
  if (result.newStats) {
    text += `\n\n_Your stats: ${result.newStats.correct} correct, ${result.newStats.accuracy}% accuracy_`;
  }

  return {
    response_type: 'ephemeral',
    replace_original: false,
    text
  };
}

/**
 * Builds a help message
 * @returns {Object} Slack message
 */
export function buildHelpMessage() {
  return {
    response_type: 'ephemeral',
    text: '*Quiz Bot Commands*\n\n' +
          '*Everyone:*\n' +
          '`/leaderboard` - View top 10 scores\n' +
          '`/mystats` - View your personal stats\n' +
          '`/quiz-help` - Show this help message\n\n' +
          '*Admins Only:*\n' +
          '`/quiz` - Post a quiz question\n' +
          '`/participation` - See who\'s not completing quizzes'
  };
}

/**
 * Builds an error message
 * @param {string} message - Error message
 * @returns {Object} Slack message
 */
export function buildErrorMessage(message) {
  return {
    response_type: 'ephemeral',
    text: `⚠️ ${message}`
  };
}

/**
 * Builds a success message for quiz posting
 * @param {number} channelCount - Number of channels posted to
 * @returns {Object} Slack message
 */
export function buildQuizPostedMessage(successCount, totalCount, privateChannelErrors = null) {
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `✅ Quiz question posted to *${successCount}* of ${totalCount} channel${totalCount !== 1 ? 's' : ''}!`
      }
    }
  ];

  // Show warning if there were private channel errors
  if (privateChannelErrors && privateChannelErrors.length > 0) {
    const errorList = privateChannelErrors
      .slice(0, 5)
      .map(e => `• ${e.channel}`)
      .join('\n');
    
    const moreErrors = privateChannelErrors.length > 5 
      ? `\n_...and ${privateChannelErrors.length - 5} more_` 
      : '';

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `⚠️ *Could not post to ${privateChannelErrors.length} private channel${privateChannelErrors.length !== 1 ? 's' : ''}:*\n${errorList}${moreErrors}\n\n_Invite the bot to these private channels to post quizzes._`
      }
    });
  }

  return {
    response_type: 'ephemeral',
    blocks: blocks
  };
}

/**
 * Builds unauthorized message
 * @returns {Object} Slack message
 */
export function buildUnauthorizedMessage() {
  return {
    response_type: 'ephemeral',
    text: '🚫 Sorry, only workspace admins can use this command.\n\nContact your workspace admin for access.'
  };
}

/**
 * Builds a participation report message
 * @param {Object} report - Participation report data
 * @returns {Object} Slack message with blocks
 */
export function buildParticipationReportMessage(report) {
  if (!report) {
    return {
      response_type: 'ephemeral',
      text: '⚠️ No participation data available. Run `discoverMembers()` in Apps Script first.'
    };
  }

  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: '📊 Enhanced Participation Report', emoji: true }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*📈 Summary*\n` +
              `• Total Members: *${report.uniqueMembers || 0}*\n` +
              `• Participants: *${report.totalParticipants || 0}*\n` +
              `• Participation Rate: *${report.participationRate || 0}%*\n` +
              `• Questions Asked: ${report.questionsAsked || 0}\n` +
              (report.averageAccuracy ? `• Average Accuracy: *${report.averageAccuracy}%*` : '')
      }
    }
  ];

  // Weekly trends
  if (report.weeklyStats) {
    const thisWeek = report.weeklyStats.thisWeek || 0;
    const lastWeek = report.weeklyStats.lastWeek || 0;
    const trend = thisWeek > lastWeek ? '📈' : thisWeek < lastWeek ? '📉' : '➡️';
    const trendText = thisWeek > lastWeek 
      ? `Up ${thisWeek - lastWeek} from last week` 
      : thisWeek < lastWeek 
        ? `Down ${lastWeek - thisWeek} from last week`
        : 'Same as last week';
    
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*📅 Weekly Trends* ${trend}\n` +
              `• This Week: *${thisWeek}* answers\n` +
              `• Last Week: ${lastWeek} answers\n` +
              `• Two Weeks Ago: ${report.weeklyStats.twoWeeksAgo || 0} answers\n` +
              `_${trendText}_`
      }
    });
  }

  blocks.push({ type: 'divider' });

  // Daily Participation Trends (Last 7 Days)
  if (report.dailyTrends && report.dailyTrends.days && report.dailyTrends.days.length > 0) {
    const trends = report.dailyTrends;
    
    // Build daily breakdown
    const dailyBreakdown = trends.days
      .slice(0, 7) // Last 7 days
      .map(day => {
        const trend = day.participationRate >= (trends.averageParticipationRate || 0) ? '📈' : '📉';
        return `${day.displayDate}: *${day.participationRate}%* (${day.answeredCount}/${trends.totalMembers}) ${trend}`;
      })
      .join('\n');
    
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*📊 Daily Participation Trends (Last 7 Days)*\n` +
              `*Average:* ${trends.averageParticipationRate}%\n\n` +
              `${dailyBreakdown}`
      }
    });

    // Show who didn't participate on specific days (focus on recent days)
    const recentDays = trends.days.slice(0, 3); // Last 3 days
    recentDays.forEach(day => {
      if (day.notAnswered && day.notAnswered.length > 0) {
        const notAnsweredList = day.notAnswered
          .slice(0, 8)
          .map(m => {
            const email = m.email ? ` - ${m.email}` : '';
            return `• ${sanitize(m.realName || m.username)}${email}`;
          })
          .join('\n');
        
        const moreNotAnswered = day.notAnswered.length > 8 
          ? `\n_...and ${day.notAnswered.length - 8} more_` 
          : '';

        blocks.push({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${day.displayDate} - Didn't Answer (${day.notAnswered.length}):*\n${notAnsweredList}${moreNotAnswered}`
          }
        });
      }
    });

    blocks.push({ type: 'divider' });
  }

  // Daily Quiz Participation Section (NEW - shows who answered today's quiz)
  if (report.dailyQuiz && report.dailyQuiz.hasRecentQuiz) {
    const daily = report.dailyQuiz;
    const questionPreview = daily.questionText.length > 60 
      ? daily.questionText.substring(0, 60) + '...' 
      : daily.questionText;
    
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*📅 Today's Quiz Participation*\n` +
              `*Question:* ${sanitize(questionPreview)}\n` +
              `*ID:* ${daily.questionId}\n` +
              `*Participation Rate:* *${daily.participationRate}%* (${daily.answeredCount}/${daily.totalMembers})`
      }
    });

    // Who answered
    if (daily.answered && daily.answered.length > 0) {
      const answeredList = daily.answered
        .slice(0, 10)
        .map(m => `• ${sanitize(m.realName || m.username)}`)
        .join('\n');
      
      const moreAnswered = daily.answered.length > 10 
        ? `\n_...and ${daily.answered.length - 10} more_` 
        : '';

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*✅ Answered (${daily.answered.length}):*\n${answeredList}${moreAnswered}`
        }
      });
    }

    // Who didn't answer (with emails for easy contact)
    if (daily.notAnswered && daily.notAnswered.length > 0) {
      const notAnsweredList = daily.notAnswered
        .slice(0, 15)
        .map(m => {
          const email = m.email ? ` - ${m.email}` : '';
          return `• ${sanitize(m.realName || m.username)}${email}`;
        })
        .join('\n');
      
      const moreNotAnswered = daily.notAnswered.length > 15 
        ? `\n_...and ${daily.notAnswered.length - 15} more_` 
        : '';

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*❌ Didn't Answer (${daily.notAnswered.length}):*\n${notAnsweredList}${moreNotAnswered}`
        }
      });
    }

    blocks.push({ type: 'divider' });
  }

  // Monthly Participation Section (Last 30 days)
  if (report.monthly && report.monthly.totalMembers > 0) {
    const monthly = report.monthly;
    
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*📆 Monthly Participation (Last 30 Days)*\n` +
              `*Participation Rate:* *${monthly.participationRate}%* (${monthly.participatedCount}/${monthly.totalMembers})\n` +
              `• Participated: *${monthly.participatedCount}*\n` +
              `• Consistent: *${monthly.consistentCount || 0}*\n` +
              `• Dropped Off: *${monthly.droppedOffCount || 0}*\n` +
              `• Never Participated: *${monthly.notParticipatedCount}*`
      }
    });

    // Weekly breakdown
    if (monthly.byWeek) {
      const week1 = monthly.byWeek.week1?.count || 0;
      const week2 = monthly.byWeek.week2?.count || 0;
      const week3 = monthly.byWeek.week3?.count || 0;
      const week4 = monthly.byWeek.week4?.count || 0;
      
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Weekly Breakdown:*\n` +
                `• This Week: ${week1} users\n` +
                `• Last Week: ${week2} users\n` +
                `• 2 Weeks Ago: ${week3} users\n` +
                `• 3 Weeks Ago: ${week4} users`
        }
      });
    }

    // Who dropped off (was active early but stopped) - HIGH PRIORITY
    if (monthly.droppedOff && monthly.droppedOff.length > 0) {
      const droppedOffList = monthly.droppedOff
        .slice(0, 15)
        .map(m => {
          const email = m.email ? ` - ${m.email}` : '';
          const daysAgo = m.daysSinceLastAnswer || 0;
          const quizCount = m.quizCount || 0;
          return `• ${sanitize(m.realName || m.username)}${email} (${daysAgo}d ago, ${quizCount} quizzes)`;
        })
        .join('\n');
      
      const moreDroppedOff = monthly.droppedOff.length > 15 
        ? `\n_...and ${monthly.droppedOff.length - 15} more_` 
        : '';

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*⚠️ Dropped Off - Was Active But Stopped (${monthly.droppedOff.length}):*\n` +
                `_These users participated early in the month but haven't answered recently_\n` +
                `${droppedOffList}${moreDroppedOff}`
        }
      });
    }

    // Who didn't participate in last 30 days (with emails for outreach)
    if (monthly.notParticipated && monthly.notParticipated.length > 0) {
      const notParticipatedList = monthly.notParticipated
        .slice(0, 20)
        .map(m => {
          const email = m.email ? ` - ${m.email}` : '';
          return `• ${sanitize(m.realName || m.username)}${email}`;
        })
        .join('\n');
      
      const moreNotParticipated = monthly.notParticipated.length > 20 
        ? `\n_...and ${monthly.notParticipated.length - 20} more_` 
        : '';

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*❌ No Participation in Last 30 Days (${monthly.notParticipated.length}):*\n${notParticipatedList}${moreNotParticipated}`
        }
      });
    }

    // Who did participate (top participants)
    if (monthly.participated && monthly.participated.length > 0) {
      // Sort by quiz count (most active first)
      const sorted = [...monthly.participated].sort((a, b) => (b.quizCount || 0) - (a.quizCount || 0));
      const topParticipants = sorted
        .slice(0, 10)
        .map(m => {
          const count = m.quizCount ? ` (${m.quizCount} quizzes)` : '';
          return `• ${sanitize(m.realName || m.username)}${count}`;
        })
        .join('\n');
      
      const moreParticipants = monthly.participated.length > 10 
        ? `\n_...and ${monthly.participated.length - 10} more_` 
        : '';

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*✅ Participated in Last 30 Days (${monthly.participated.length}):*\n${topParticipants}${moreParticipants}`
        }
      });
    }

    blocks.push({ type: 'divider' });
  }

  // Never participated section
  if (report.neverParticipated && report.neverParticipated.length > 0) {
    const neverList = report.neverParticipated
      .slice(0, 8)
      .map(m => `• ${sanitize(m.realName || m.username)}${m.email ? ` (${m.email})` : ''}`)
      .join('\n');
    
    const moreCount = report.neverParticipated.length > 8 
      ? `\n_...and ${report.neverParticipated.length - 8} more_` 
      : '';

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*🚫 Never Participated (${report.neverParticipated.length})*\n${neverList}${moreCount}`
      }
    });
  } else {
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: '*🚫 Never Participated*\nEveryone has participated! 🎉' }
    });
  }

  // Enhanced inactive section with tiers
  if (report.inactiveByTier) {
    const tiers = [
      { name: 'Recent (1-3 days)', data: report.inactiveByTier.recent, emoji: '🟡', showEmail: false },
      { name: 'Short (4-7 days)', data: report.inactiveByTier.short, emoji: '🟠', showEmail: true },
      { name: 'Medium (8-14 days)', data: report.inactiveByTier.medium, emoji: '🔴', showEmail: true },
      { name: 'Long (15-30 days)', data: report.inactiveByTier.long, emoji: '🔴', showEmail: true },
      { name: 'Very Long (30+ days)', data: report.inactiveByTier.veryLong, emoji: '⚫', showEmail: true }
    ];

    tiers.forEach(tier => {
      if (tier.data && tier.data.length > 0) {
        const tierList = tier.data
          .slice(0, 5)
          .map(m => {
            const accuracy = m.accuracy ? ` (${m.accuracy}% acc)` : '';
            const email = tier.showEmail && m.email ? ` - ${m.email}` : '';
            return `• ${sanitize(m.realName || m.username)} - ${m.daysSinceAnswer}d ago${email}${accuracy}`;
          })
          .join('\n');
        
        const moreCount = tier.data.length > 5 
          ? `\n_...and ${tier.data.length - 5} more_` 
          : '';

        blocks.push({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${tier.emoji} *${tier.name}: ${tier.data.length}*\n${tierList}${moreCount}`
          }
        });
      }
    });
  } else if (report.inactive && report.inactive.length > 0) {
    // Fallback to old format if new data not available
    const inactiveList = report.inactive
      .slice(0, 10)
      .map(m => {
        const accuracy = m.accuracy ? ` (${m.accuracy}% acc)` : '';
        return `• ${sanitize(m.realName || m.username)} - ${m.daysSinceAnswer}d ago${accuracy}`;
      })
      .join('\n');
    
    const moreCount = report.inactive.length > 10 
      ? `\n_...and ${report.inactive.length - 10} more_` 
      : '';

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*😴 Inactive (7+ days): ${report.inactive.length}*\n${inactiveList}${moreCount}`
      }
    });
  }

  // Active participants with accuracy
  if (report.active && report.active.length > 0) {
    const activeList = report.active
      .slice(0, 5)
      .map(m => {
        const accuracy = m.accuracy ? ` (${m.accuracy}% acc)` : '';
        return `• ${sanitize(m.realName || m.username)}${accuracy}`;
      })
      .join('\n');
    
    const moreCount = report.active.length > 5 
      ? `\n_...and ${report.active.length - 5} more_` 
      : '';

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*✅ Active Participants: ${report.active.length}*\n${activeList}${moreCount}`
      }
    });
  }

  // Footer
  blocks.push({
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: `Report generated at ${new Date().toLocaleString()}`
      }
    ]
  });

  return {
    response_type: 'ephemeral',
    blocks
  };
}
