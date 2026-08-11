# Slack Quiz Bot - Cutover Checklist

## Migration Cutover Checklist

Print this checklist and mark items as you complete them.

---

## Pre-Cutover (1 Day Before)

### Code Readiness
- [ ] All tests passing (`npm test`)
- [ ] Code reviewed and merged to main branch
- [ ] No pending critical issues
- [ ] Version number updated

### Apps Script Readiness
- [ ] Apps Script deployed as web app
- [ ] API key set in Script Properties
- [ ] Admin users configured
- [ ] All API endpoints tested
- [ ] Response times acceptable (< 2 seconds)

### Cloudflare Worker Readiness
- [ ] Worker deployed to Cloudflare
- [ ] All secrets configured:
  - [ ] `APPS_SCRIPT_URL`
  - [ ] `APPS_SCRIPT_API_KEY`
  - [ ] `SLACK_BOT_TOKEN`
  - [ ] `SLACK_SIGNING_SECRET`
- [ ] Health endpoint returns "ok"
- [ ] API health endpoint confirms connectivity

### Data Readiness
- [ ] Questions sheet has data
- [ ] At least one active channel configured
- [ ] Leaderboard sheet exists
- [ ] Responses sheet exists
- [ ] Backup of Google Sheet taken

### Communication
- [ ] Team notified of maintenance window
- [ ] Rollback procedure documented and tested
- [ ] Support contacts identified

---

## Day of Cutover

### T-60 Minutes: Final Verification

| Check | Status | Notes |
|-------|--------|-------|
| Worker `/health` returns ok | ⬜ | |
| Worker `/api-health` returns ok | ⬜ | |
| Apps Script API responding | ⬜ | |
| Slack app accessible | ⬜ | |
| Team on standby | ⬜ | |

### T-0: Begin Cutover

**Document current state:**
```
Date/Time: _______________
Performed by: _______________

Current Slash Commands URL: _______________________________
Current Interactivity URL: ________________________________
```

### Step 1: Disable Old Triggers (if applicable)

- [ ] Open Apps Script project
- [ ] Go to Triggers (clock icon)
- [ ] Document existing triggers:
  - Trigger 1: _______________
  - Trigger 2: _______________
- [ ] Delete/disable polling triggers
- [ ] Confirm triggers removed

### Step 2: Update Slack Slash Commands

Go to: https://api.slack.com/apps → Your App → Slash Commands

| Command | Old URL | New URL | Updated |
|---------|---------|---------|---------|
| `/quiz` | _______ | `https://slack-quiz-bot.xxx.workers.dev` | ⬜ |
| `/leaderboard` | _______ | `https://slack-quiz-bot.xxx.workers.dev` | ⬜ |
| `/mystats` | _______ | `https://slack-quiz-bot.xxx.workers.dev` | ⬜ |
| `/quiz-help` | _______ | `https://slack-quiz-bot.xxx.workers.dev` | ⬜ |

### Step 3: Update Interactivity URL

Go to: Interactivity & Shortcuts

- [ ] Interactivity is ON
- [ ] Request URL updated to: `https://slack-quiz-bot.xxx.workers.dev`
- [ ] Changes saved

### Step 4: Verify Commands (T+5 Minutes)

Test in Slack:

| Command | Expected Result | Actual Result | Pass |
|---------|-----------------|---------------|------|
| `/quiz-help` | Shows help text | | ⬜ |
| `/leaderboard` | Shows scores or "no scores" | | ⬜ |
| `/mystats` | Shows stats or "no stats" | | ⬜ |
| `/quiz` (as admin) | Posts question | | ⬜ |
| `/quiz` (as non-admin) | Shows unauthorized | | ⬜ |

### Step 5: Verify Button Interactions (T+10 Minutes)

- [ ] Question posted to channel
- [ ] Answer button A clicked → Feedback received
- [ ] Answer button B clicked → Feedback received
- [ ] Duplicate answer handled correctly
- [ ] Leaderboard updated after answering

### Step 6: Performance Check (T+15 Minutes)

| Metric | Target | Actual | Pass |
|--------|--------|--------|------|
| `/leaderboard` response time | < 3s | _____ | ⬜ |
| `/mystats` response time | < 3s | _____ | ⬜ |
| Button click response time | < 3s | _____ | ⬜ |

### Step 7: Monitor (T+15 to T+30 Minutes)

```bash
# Run in terminal
wrangler tail
```

- [ ] No errors in Worker logs
- [ ] No errors in Apps Script logs
- [ ] Multiple users tested successfully

---

## Post-Cutover (T+30 Minutes)

### Immediate Verification

- [ ] All commands responding
- [ ] Response times acceptable
- [ ] No user complaints
- [ ] Logs clean

### Monitoring Confirmation

- [ ] Cloudflare dashboard accessible
- [ ] Request count visible
- [ ] Error rate < 1%

### Documentation

- [ ] Cutover completion time recorded: _______________
- [ ] Any issues noted: _______________
- [ ] Team notified of successful cutover

---

## 24-Hour Verification

### Day 1 Checks

| Check | Status | Notes |
|-------|--------|-------|
| Commands still working | ⬜ | |
| No error spikes | ⬜ | |
| Response times stable | ⬜ | |
| Leaderboard accurate | ⬜ | |
| Responses logged correctly | ⬜ | |

### Cleanup Tasks

- [ ] Remove old polling triggers permanently
- [ ] Archive old code (if applicable)
- [ ] Update project documentation
- [ ] Close migration ticket

---

## Rollback Procedure

### Decision Criteria

Rollback if:
- [ ] Commands fail for > 5 minutes
- [ ] Error rate > 10%
- [ ] Data corruption detected
- [ ] Security issue identified

### Rollback Steps

**Time Required: ~5 minutes**

1. **Revert Slash Command URLs**
   - Go to api.slack.com/apps
   - Update each command URL to old endpoint
   - Save changes

2. **Revert Interactivity URL**
   - Update Request URL to old endpoint
   - Save changes

3. **Re-enable Old Triggers (if applicable)**
   - Open Apps Script
   - Go to Triggers
   - Recreate time-based triggers:
     - Function: _______________
     - Frequency: _______________

4. **Verify Old System**
   - Test `/quiz-help` command
   - Confirm old system responding

5. **Document Rollback**
   - Time: _______________
   - Reason: _______________
   - Issues found: _______________

### Post-Rollback

- [ ] Team notified
- [ ] Issues documented
- [ ] Root cause analysis scheduled
- [ ] New cutover date TBD

---

## Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| Project Lead | | |
| DevOps | | |
| Slack Admin | | |

---

## Sign-Off

**Cutover Completed Successfully:**

Signature: _______________

Date: _______________

Time: _______________

Notes:
_________________________________________________________________
_________________________________________________________________
_________________________________________________________________
