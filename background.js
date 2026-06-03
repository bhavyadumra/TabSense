/**
 * background.js
 * TabSense background service worker.
 * Handles all tab lifecycle events, alarms, notifications, and API calls.
 */

importScripts('utils/storage.js', 'utils/api.js');

// ─── Helpers ────────────────────────────────────────────────────────────────

function extractDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function isSkippableUrl(url) {
  if (!url) return true;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('about:') ||
    url.startsWith('edge://') ||
    url.startsWith('data:')
  );
}

async function updateBadge() {
  try {
    const tabs = await getAllTabs();
    const idleCount = Object.values(tabs).filter(t => t.nudgeSent).length;
    if (idleCount > 0) {
      chrome.action.setBadgeText({ text: String(idleCount) });
      chrome.action.setBadgeBackgroundColor({ color: '#F59E0B' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (err) {
    console.error('[TabSense] updateBadge error:', err);
  }
}

// ─── Tab Created ─────────────────────────────────────────────────────────────

chrome.tabs.onCreated.addListener(async (tab) => {
  try {
    const now = Date.now();
    await setTab(tab.id, {
      id: tab.id,
      url: tab.url || '',
      title: tab.title || 'New Tab',
      intent: null,
      summary: null,
      openedAt: now,
      lastVisited: now,
      nudgeSent: false,
      domain: extractDomain(tab.url || '')
    });
  } catch (err) {
    console.error('[TabSense] onCreated error:', err);
  }
});

// ─── Tab Updated ─────────────────────────────────────────────────────────────

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  try {
    if (changeInfo.status !== 'complete') return;
    if (isSkippableUrl(tab.url)) return;

    const now = Date.now();
    const domain = extractDomain(tab.url);

    // Update URL, title, domain in storage
    await setTab(tabId, {
      id: tabId,
      url: tab.url,
      title: tab.title || '',
      domain
    });

    // Get the existing tab record to check if we need a new summary / overlay
    const existing = await getTab(tabId);

    // Fetch meta description from the page via scripting
    let metaDescription = '';
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          return document.querySelector('meta[name="description"]')?.content ||
                 document.querySelector('meta[property="og:description"]')?.content || '';
        }
      });
      metaDescription = results?.[0]?.result || '';
    } catch (scriptErr) {
      console.warn('[TabSense] Could not read meta description:', scriptErr);
    }

    // Only fetch a new summary if URL changed or no summary exists
    const urlChanged = !existing || existing.url !== tab.url;
    if (urlChanged || !existing?.summary) {
      const summary = await summarizePage(tab.title || '', metaDescription, tab.url);
      await setTab(tabId, { summary, openedAt: existing?.openedAt || now });
    }

    // Show intent overlay if enabled and intent not yet captured for this URL
    const settings = await getSettings();
    const intentNeeded = !existing?.intent || existing.url !== tab.url;
    if (settings.overlayEnabled && intentNeeded) {
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'SHOW_INTENT_OVERLAY' });
      } catch (msgErr) {
        // Content script may not be ready — ignore
      }
    }
  } catch (err) {
    console.error('[TabSense] onUpdated error:', err);
  }
});

// ─── Tab Activated ───────────────────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    await setTab(tabId, { lastVisited: Date.now() });
  } catch (err) {
    console.error('[TabSense] onActivated error:', err);
  }
});

// ─── Tab Removed ─────────────────────────────────────────────────────────────

chrome.tabs.onRemoved.addListener(async (tabId) => {
  try {
    const tabData = await getTab(tabId);
    if (tabData) {
      await addToArchive({
        url: tabData.url,
        title: tabData.title,
        intent: tabData.intent,
        summary: tabData.summary,
        openedAt: tabData.openedAt,
        closedAt: Date.now(),
        domain: tabData.domain
      });
      await removeTab(tabId);
    }
    await updateBadge();
  } catch (err) {
    console.error('[TabSense] onRemoved error:', err);
  }
});

// ─── Message Handling ─────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === 'INTENT_SAVED') {
        const tabId = sender.tab?.id;
        if (tabId) {
          await setTab(tabId, { intent: message.intent });
        }
        sendResponse({ ok: true });
      } else if (message.type === 'INTENT_SKIPPED') {
        // Nothing to do, just acknowledge
        sendResponse({ ok: true });
      } else if (message.type === 'GET_TAB_DATA') {
        const tabId = message.tabId;
        const data = await getTab(tabId);
        sendResponse({ data });
      }
    } catch (err) {
      console.error('[TabSense] onMessage error:', err);
      sendResponse({ ok: false, error: err.message });
    }
  })();
  return true; // Keep channel open for async response
});

// ─── Alarms ──────────────────────────────────────────────────────────────────

// Create the repeating nudge alarm on install/startup
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('tabsense-nudge-check', { periodInMinutes: 5 });
  console.log('[TabSense] Extension installed. Nudge alarm set.');
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.get('tabsense-nudge-check', (alarm) => {
    if (!alarm) {
      chrome.alarms.create('tabsense-nudge-check', { periodInMinutes: 5 });
    }
  });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'tabsense-nudge-check') return;
  try {
    const settings = await getSettings();
    if (!settings.nudgeEnabled) return;

    const tabs = await getAllTabs();
    const now = Date.now();
    const delayMs = (settings.nudgeDelayMinutes || 30) * 60 * 1000;

    for (const [tabId, tab] of Object.entries(tabs)) {
      if (tab.nudgeSent) continue;
      if (!tab.lastVisited) continue;
      if (now - tab.lastVisited < delayMs) continue;
      if (!tab.url || isSkippableUrl(tab.url)) continue;

      const idleMinutes = Math.round((now - tab.lastVisited) / 60000);
      const intentText = tab.intent || tab.summary || 'no intent captured';
      const shortTitle = (tab.title || tab.url).substring(0, 40);

      chrome.notifications.create(`tabsense-nudge-${tabId}-${now}`, {
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'TabSense — still needed?',
        message: `"${shortTitle}" open ${idleMinutes} min. Intent: "${intentText}"`
      });

      await setTab(Number(tabId), { nudgeSent: true });
    }

    await updateBadge();
  } catch (err) {
    console.error('[TabSense] alarm handler error:', err);
  }
});
