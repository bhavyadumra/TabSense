# TabSense Chrome Extension

> **Open with purpose. Close with confidence.**

TabSense solves the "too many tabs" problem by capturing *why* you opened a tab, summarizing the page content with AI, and gently nudging you when a tab has been idle too long.

---

## Features

- 🔖 **Intent Capture** — A small overlay asks why you opened each tab
- 🤖 **AI Summaries** — Anthropic Claude generates a one-sentence page summary
- ⏰ **Idle Nudges** — Browser notifications when tabs sit unused too long
- 📊 **Dashboard** — See all open tabs with intent + summary at a glance
- 🗂️ **Archive** — Search your closed-tab history
- 🔒 **Privacy-first** — Everything stays on your machine in `chrome.storage.local`

---

## How to Load the Extension in Chrome

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer Mode** (toggle in the top-right corner)
3. Click **"Load unpacked"**
4. Select the `TabSense/` folder (the one containing `manifest.json`)
5. The TabSense icon will appear in your Chrome toolbar

> No build step required. No `npm install`. Just load and go.

---

## How to Get an Anthropic API Key

1. Go to [https://console.anthropic.com](https://console.anthropic.com)
2. Sign in or create a free account
3. Navigate to **API Keys** in the left sidebar
4. Click **"Create Key"** and give it a name (e.g. "TabSense")
5. Copy the key — it starts with `sk-ant-`

> Keep your API key private. Never share it or commit it to version control.

---

## How to Set Your API Key in TabSense

1. Click the **TabSense icon** in the Chrome toolbar to open the popup
2. Click the **Settings** tab (third tab)
3. Paste your API key into the **"Anthropic API Key"** field
4. Click **"Save Key"**

AI summaries will now be generated automatically for every page you visit.

---

## File Structure

```
tabsense/
├── manifest.json          # Chrome Extension Manifest V3
├── background.js          # Service worker — tab events, alarms, notifications
├── content.js             # Content script — overlay injection and messaging
├── popup.html             # Dashboard popup HTML
├── popup.js               # Dashboard popup logic
├── popup.css              # Dashboard styles
├── intent-overlay.html    # Intent capture card (loaded in iframe)
├── intent-overlay.js      # Overlay interaction logic
├── intent-overlay.css     # Overlay styles
├── make-icons.js          # Icon generator (optional, needs npm canvas)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── utils/
    ├── api.js             # Anthropic API integration
    └── storage.js         # chrome.storage.local helpers
```

---

## Settings Reference

| Setting | Default | Description |
|---|---|---|
| API Key | — | Your Anthropic API key for AI summaries |
| Intent Overlay | ON | Show the "why did you open this?" prompt |
| Idle Nudge | ON | Send notification when a tab is idle |
| Nudge Delay | 30 min | How long before a tab is considered idle |

---

## Permissions Explained

| Permission | Why it's needed |
|---|---|
| `tabs` | Read tab titles, URLs, lifecycle events |
| `storage` | Store all data locally on your machine |
| `notifications` | Send idle nudge alerts |
| `alarms` | Schedule periodic nudge checks |
| `activeTab` | Detect which tab is currently active |
| `scripting` | Read page meta descriptions for AI summaries |
| `<all_urls>` | Inject the intent overlay on any page |

---

## Privacy

- **No data leaves your browser** except requests to `api.anthropic.com` (which only receives the page title, URL, and meta description).
- No user accounts, no telemetry, no tracking.
- All data is stored in `chrome.storage.local` (max ~5MB).
- You can wipe everything from **Settings → Clear All Data**.

---

## Troubleshooting

**The intent overlay doesn't appear**
- Make sure the extension is enabled in `chrome://extensions`
- Check that "Intent Overlay" is ON in Settings
- The overlay only appears on real web pages (not `chrome://` pages)

**AI summaries show "unavailable"**
- Verify your API key is correct in Settings
- Check the Chrome DevTools console (background service worker) for errors
- Make sure you have credits in your Anthropic account

**Notifications don't fire**
- Ensure Chrome has notification permission (System Preferences → Notifications → Chrome)
- Make sure "Idle Nudge" is ON in Settings

---

## License

MIT — free to use, modify, and distribute.
