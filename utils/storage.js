/**
 * utils/storage.js
 * Chrome storage helpers for TabSense.
 * All data lives in chrome.storage.local.
 */

/** Get a single active tab record by tabId */
async function getTab(tabId) {
  try {
    const result = await chrome.storage.local.get('tabs');
    const tabs = result.tabs || {};
    return tabs[tabId] || null;
  } catch (err) {
    console.error('[TabSense] getTab error:', err);
    return null;
  }
}

/** Set (create or update) an active tab record */
async function setTab(tabId, data) {
  try {
    const result = await chrome.storage.local.get('tabs');
    const tabs = result.tabs || {};
    tabs[tabId] = { ...tabs[tabId], ...data };
    await chrome.storage.local.set({ tabs });
  } catch (err) {
    console.error('[TabSense] setTab error:', err);
  }
}

/** Remove an active tab record */
async function removeTab(tabId) {
  try {
    const result = await chrome.storage.local.get('tabs');
    const tabs = result.tabs || {};
    delete tabs[tabId];
    await chrome.storage.local.set({ tabs });
  } catch (err) {
    console.error('[TabSense] removeTab error:', err);
  }
}

/** Get all active tab records */
async function getAllTabs() {
  try {
    const result = await chrome.storage.local.get('tabs');
    return result.tabs || {};
  } catch (err) {
    console.error('[TabSense] getAllTabs error:', err);
    return {};
  }
}

/** Add a closed tab to the archive */
async function addToArchive(tabData) {
  try {
    const result = await chrome.storage.local.get('archive');
    const archive = result.archive || [];
    archive.unshift(tabData); // newest first
    // Keep archive at max 200 entries to avoid quota
    if (archive.length > 200) archive.splice(200);
    await chrome.storage.local.set({ archive });
  } catch (err) {
    if (err && err.message && err.message.includes('QUOTA_BYTES')) {
      console.warn('[TabSense] Storage quota reached. Archive not updated.');
    } else {
      console.error('[TabSense] addToArchive error:', err);
    }
  }
}

/** Get the full archive array */
async function getArchive() {
  try {
    const result = await chrome.storage.local.get('archive');
    return result.archive || [];
  } catch (err) {
    console.error('[TabSense] getArchive error:', err);
    return [];
  }
}

/** Get settings object, with defaults applied */
async function getSettings() {
  try {
    const result = await chrome.storage.local.get('settings');
    return {
      apiKey: '',
      nudgeEnabled: true,
      nudgeDelayMinutes: 30,
      overlayEnabled: true,
      ...(result.settings || {})
    };
  } catch (err) {
    console.error('[TabSense] getSettings error:', err);
    return {
      apiKey: '',
      nudgeEnabled: true,
      nudgeDelayMinutes: 30,
      overlayEnabled: true
    };
  }
}

/** Merge partial settings into stored settings */
async function setSettings(partial) {
  try {
    const current = await getSettings();
    const updated = { ...current, ...partial };
    await chrome.storage.local.set({ settings: updated });
  } catch (err) {
    console.error('[TabSense] setSettings error:', err);
  }
}
