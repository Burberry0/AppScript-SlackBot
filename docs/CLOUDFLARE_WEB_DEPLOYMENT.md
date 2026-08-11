# Deploying Cloudflare Worker via Web Dashboard

This guide shows you how to deploy the Quiz Bot Worker using **only the Cloudflare web dashboard** - no terminal or command line required!

**Time Required:** ~10 minutes

---

## Prerequisites

Before starting, make sure you have:
- ✅ A Cloudflare account ([Sign up free](https://dash.cloudflare.com/sign-up))
- ✅ Your `worker-bundle.js` file ready (contains all the code)
- ✅ Your credentials ready:
  - Slack Bot Token (`xoxb-...`)
  - Slack Signing Secret
  - Apps Script Web App URL
  - Apps Script API Key

---

## Step 1: Create a New Worker

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Log in to your account
3. In the left sidebar, click **Workers & Pages**
4. Click the **Create** button (top right)
5. Click **Create Worker**
6. You'll see a page with:
   - **Worker name** field
   - A code editor with sample code
   - A **Deploy** button

---

## Step 2: Name Your Worker

1. In the **Worker name** field, enter: `slack-quiz-bot`
   - (Or any name you prefer - this becomes part of your URL)
2. **Don't click Deploy yet!** We need to add the code first.

---

## Step 3: Replace the Default Code

1. In the code editor, you'll see default code like:
   ```javascript
   export default {
     async fetch(request, env, ctx) {
       return new Response("Hello World!");
     },
   };
   ```

2. **Select all the code** (Ctrl+A or Cmd+A)
3. **Delete it** (press Delete or Backspace)

4. Now open your `worker-bundle.js` file from the project
5. **Copy ALL the code** from `worker-bundle.js` (Ctrl+A, Ctrl+C)
6. **Paste it** into the Cloudflare editor (Ctrl+V)

7. The editor should now show the complete Quiz Bot code (over 1200 lines)

---

## Step 4: Save and Deploy (First Time)

1. Click the **Save and Deploy** button (top right)
2. Wait a few seconds - you'll see "Successfully deployed!"
3. Your Worker URL will appear at the top, something like:
   ```
   https://slack-quiz-bot.YOUR-ACCOUNT.workers.dev
   ```
4. **📝 Copy this URL** - you'll need it for Slack configuration!

---

## Step 5: Add Environment Variables (Secrets)

Your Worker needs these secrets to work. Cloudflare encrypts them for security.

1. In your Worker's page, click the **Settings** tab (top navigation)
2. Scroll down and click **Variables and Secrets**
3. You'll see two sections:
   - **Environment Variables** (for non-sensitive data)
   - **Secrets** (for sensitive data - **use this!**)

4. Under **Secrets**, click **Add secret**

5. Add each secret one at a time:

   **Secret 1: SLACK_BOT_TOKEN**
   - Name: `SLACK_BOT_TOKEN`
   - Value: Your Slack bot token (starts with `xoxb-...`)
   - Click **Encrypt** (important!)
   - Click **Save**

   **Secret 2: SLACK_SIGNING_SECRET**
   - Click **Add secret** again
   - Name: `SLACK_SIGNING_SECRET`
   - Value: Your Slack signing secret (from Slack app settings)
   - Click **Encrypt**
   - Click **Save**

   **Secret 3: APPS_SCRIPT_URL**
   - Click **Add secret** again
   - Name: `APPS_SCRIPT_URL`
   - Value: Your Apps Script web app URL (from Apps Script deployment)
   - Click **Encrypt**
   - Click **Save**

   **Secret 4: APPS_SCRIPT_API_KEY**
   - Click **Add secret** again
   - Name: `APPS_SCRIPT_API_KEY`
   - Value: Your API key (generated in Apps Script)
   - Click **Encrypt**
   - Click **Save**

6. After adding all 4 secrets, click **Save and Deploy** (if prompted)

---

## Step 6: Verify Deployment

1. Go back to the **Overview** tab
2. Your Worker should show:
   - ✅ Status: **Active**
   - 📍 URL: `https://slack-quiz-bot.YOUR-ACCOUNT.workers.dev`

3. **Test the Worker URL:**
   - Open a new browser tab
   - Visit your Worker URL
   - You should see: `{"error":"Method not allowed"}` or similar
   - This is **normal** - it means the Worker is running! (It only accepts POST requests from Slack)

---

## Step 7: Update Slack Configuration

Now you need to point your Slack app to this Worker URL.

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Select your Quiz Bot app
3. **Update Slash Commands:**
   - Click **Slash Commands** in the left menu
   - For **each command** (`/quiz`, `/leaderboard`, `/mystats`, `/quiz-help`, `/participation`):
     - Click **Edit**
     - Change **Request URL** to: `https://slack-quiz-bot.YOUR-ACCOUNT.workers.dev`
     - Click **Save**

4. **Update Interactivity:**
   - Click **Interactivity & Shortcuts** in the left menu
   - Change **Request URL** to: `https://slack-quiz-bot.YOUR-ACCOUNT.workers.dev`
   - Click **Save Changes**

---

## Step 8: Test It!

1. Go to your Slack workspace
2. Type: `/quiz-help`
3. You should see the help message with all available commands!

If it works, you're all set! 🎉

---

## Updating the Code Later

If you need to update the Worker code:

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Click **Workers & Pages** → Your Worker name
3. Click **Edit code** (or the code editor icon)
4. Make your changes
5. Click **Save and Deploy**

**Note:** Your secrets stay saved - you don't need to re-add them!

---

## Troubleshooting

### "Unauthorized" errors
- Check that all 4 secrets are added correctly
- Verify the values match exactly (no extra spaces)
- Make sure you clicked **Encrypt** for each secret

### Commands not working in Slack
- Verify the Request URL in Slack matches your Worker URL exactly
- Check that the Worker shows "Active" status
- Look at the Worker's **Logs** tab for error messages

### "Internal Server Error"
- Check the **Logs** tab in Cloudflare dashboard
- Verify your Apps Script URL and API key are correct
- Make sure Apps Script is deployed as a web app

### Can't find "Secrets" section
- Make sure you're in the **Settings** tab
- Scroll down - it's below "Environment Variables"
- If you don't see it, you may need to upgrade (free tier should have it)

---

## Your Worker URL

📝 **Write it down here:**
```
https://_________________________________________________.workers.dev
```

This is what you'll use in Slack configuration!

---

## Quick Reference: All Required Secrets

| Secret Name | Where to Find It |
|-------------|------------------|
| `SLACK_BOT_TOKEN` | Slack App → OAuth & Permissions → Bot User OAuth Token |
| `SLACK_SIGNING_SECRET` | Slack App → Basic Information → App Credentials → Signing Secret |
| `APPS_SCRIPT_URL` | Apps Script → Deploy → Web app → Current web app URL |
| `APPS_SCRIPT_API_KEY` | Generated in Apps Script using `generateApiKey()` function |

---

## Next Steps

After deploying the Worker:

1. ✅ Update Slack app URLs (Step 7)
2. ✅ Test commands in Slack (Step 8)
3. ✅ Set up scheduled quizzes in Apps Script (optional)
4. ✅ Discover channels using `discoverChannels()` in Apps Script

For more details, see the [Complete Setup Guide](./COMPLETE_SETUP_GUIDE.md).

