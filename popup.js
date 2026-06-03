/**
 * popup.js
 * TabSense popup dashboard logic.
 * Three panels: Open Tabs, Archive, Settings.
 */

'use strict';

// ─── Constants ───────────────────────────────────────────────────────────────

const ARCHIVE_PAGE_SIZE = 50;

// ─── State ────────────────────────────────────────────────────────────────────

let archiveOffset = 0;
let fullArchive = [];
let openTabsData = {};  // { [tabId]: tabRecord }
let currentPanel = 'open';

// ─── Utilities ────────────────────────────────────────────────────────────────

function $(id) { return document.getElementById(id); }

function faviconUrl(domain) {
  if (!domain) return '';
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=16`;
}

function relativeTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hrs  = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (diff < 60000) return 'just now';
  if (mins < 60)    return `${mins} min ago`;
  if (hrs < 24)     return `${hrs} hr ago`;
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

function absoluteDate(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Tab Navigation ───────────────────────────────────────────────────────────

function switchPanel(name) {
  currentPanel = name;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `nav-${name}`);
    btn.setAttribute('aria-selected', btn.id === `nav-${name}`);
  });
  document.querySelectorAll('.panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `panel-${name}`);
  });
}

$('nav-open').addEventListener('click', () => switchPanel('open'));
$('nav-archive').addEventListener('click', () => {
  switchPanel('archive');
  renderArchive();
});
$('nav-settings').addEventListener('click', () => switchPanel('settings'));

$('banner-settings-btn').addEventListener('click', () => switchPanel('settings'));

// ─── Open Tabs Rendering ─────────────────────────────────────────────────────

function buildTabCard(tab, { showJump = true } = {}) {
  const isIdle = tab.nudgeSent;
  const card = document.createElement('div');
  card.className = `tab-card${isIdle ? ' is-idle' : ''}`;
  card.dataset.tabId = tab.id;

  const intentHtml = tab.intent
    ? `<span class="card-label">Intent:</span> ${escapeHtml(tab.intent)}`
    : `<span class="card-label">Intent:</span> <span class="card-empty">—</span>`;

  const summaryHtml = tab.summary
    ? `<span class="card-label">Summary:</span> ${escapeHtml(tab.summary)}`
    : (tab.summary === null
        ? `<span class="card-label">Summary:</span> <span class="card-empty">unavailable</span>`
        : `<span class="card-label">Summary:</span> <span class="card-empty">loading…</span>`);

  card.innerHTML = `
    <div class="card-top">
      <img class="card-favicon" src="${faviconUrl(tab.domain)}" alt="" onerror="this.style.display='none'" />
      <div class="card-title-wrap">
        ${isIdle ? '<span class="idle-dot" title="Idle tab"></span>' : ''}
        <span class="card-title" title="${escapeHtml(tab.title)}">${escapeHtml(tab.title || tab.url)}</span>
      </div>
      ${showJump ? `<button class="card-jump-btn" data-tab-id="${tab.id}" title="Switch to tab">↗</button>` : ''}
    </div>
    <div class="card-meta">${escapeHtml(tab.domain || '')} · ${relativeTime(tab.lastVisited)}</div>
    <div class="card-divider"></div>
    <div class="card-field">${intentHtml}</div>
    <div class="card-field">${summaryHtml}</div>
  `;

  if (showJump) {
    card.querySelector('.card-jump-btn').addEventListener('click', () => {
      chrome.tabs.update(tab.id, { active: true });
      window.close();
    });
  }

  return card;
}

function renderOpenTabs(filter = '') {
  const list = $('open-tab-list');
  const empty = $('open-empty');
  const q = filter.toLowerCase();

  const sorted = Object.values(openTabsData).sort(
    (a, b) => (b.lastVisited || 0) - (a.lastVisited || 0)
  );

  const filtered = sorted.filter(tab => {
    if (!q) return true;
    return (
      (tab.title  || '').toLowerCase().includes(q) ||
      (tab.intent || '').toLowerCase().includes(q) ||
      (tab.domain || '').toLowerCase().includes(q) ||
      (tab.summary || '').toLowerCase().includes(q)
    );
  });

  // Remove old cards (keep empty-state node)
  [...list.children].forEach(child => {
    if (child.id !== 'open-empty') child.remove();
  });

  if (filtered.length === 0) {
    empty.style.display = 'flex';
    $('open-count').textContent = '0';
    return;
  }

  empty.style.display = 'none';
  $('open-count').textContent = Object.keys(openTabsData).length;

  filtered.forEach(tab => {
    list.appendChild(buildTabCard(tab, { showJump: true }));
  });
}

// ─── Archive Rendering ────────────────────────────────────────────────────────

function buildArchiveCard(entry) {
  const card = document.createElement('div');
  card.className = 'tab-card';

  const intentHtml = entry.intent
    ? `<span class="card-label">Intent:</span> ${escapeHtml(entry.intent)}`
    : `<span class="card-label">Intent:</span> <span class="card-empty">—</span>`;

  const summaryHtml = entry.summary
    ? `<span class="card-label">Summary:</span> ${escapeHtml(entry.summary)}`
    : `<span class="card-label">Summary:</span> <span class="card-empty">unavailable</span>`;

  card.innerHTML = `
    <div class="card-top">
      <img class="card-favicon" src="${faviconUrl(entry.domain)}" alt="" onerror="this.style.display='none'" />
      <div class="card-title-wrap">
        <span class="card-title" title="${escapeHtml(entry.title)}">${escapeHtml(entry.title || entry.url)}</span>
      </div>
    </div>
    <div class="card-meta">${escapeHtml(entry.domain || '')} · Closed ${absoluteDate(entry.closedAt)}</div>
    <a class="archive-url-link" href="${escapeHtml(entry.url)}" target="_blank" title="${escapeHtml(entry.url)}">${escapeHtml(entry.url)}</a>
    <div class="card-divider" style="margin-top:6px;"></div>
    <div class="card-field">${intentHtml}</div>
    <div class="card-field">${summaryHtml}</div>
  `;

  return card;
}

function renderArchive(filter = '') {
  const list = $('archive-tab-list');
  const empty = $('archive-empty');
  const q = filter.toLowerCase();

  const filtered = fullArchive.filter(entry => {
    if (!q) return true;
    return (
      (entry.title  || '').toLowerCase().includes(q) ||
      (entry.intent || '').toLowerCase().includes(q) ||
      (entry.domain || '').toLowerCase().includes(q) ||
      (entry.summary || '').toLowerCase().includes(q)
    );
  });

  [...list.children].forEach(child => {
    if (child.id !== 'archive-empty') child.remove();
  });

  if (filtered.length === 0) {
    empty.style.display = 'flex';
    $('load-more-btn').style.display = 'none';
    return;
  }

  empty.style.display = 'none';

  const page = filtered.slice(0, archiveOffset + ARCHIVE_PAGE_SIZE);
  page.forEach(entry => list.appendChild(buildArchiveCard(entry)));

  const hasMore = filtered.length > archiveOffset + ARCHIVE_PAGE_SIZE;
  $('load-more-btn').style.display = hasMore ? 'block' : 'none';
}

$('load-more-btn').addEventListener('click', () => {
  archiveOffset += ARCHIVE_PAGE_SIZE;
  renderArchive($('archive-search').value);
});

// ─── Search ───────────────────────────────────────────────────────────────────

$('open-search').addEventListener('input', e => renderOpenTabs(e.target.value));
$('archive-search').addEventListener('input', e => {
  archiveOffset = 0;
  renderArchive(e.target.value);
});

// ─── Settings ─────────────────────────────────────────────────────────────────

async function loadSettings() {
  const result = await chrome.storage.local.get('settings');
  const settings = {
    apiKey: '',
    nudgeEnabled: true,
    nudgeDelayMinutes: 30,
    overlayEnabled: true,
    ...(result.settings || {})
  };

  $('api-key-input').value = settings.apiKey || '';
  $('overlay-toggle').checked = !!settings.overlayEnabled;
  $('nudge-toggle').checked   = !!settings.nudgeEnabled;
  $('nudge-delay-input').value = settings.nudgeDelayMinutes || 30;
  $('nudge-delay-row').style.opacity = settings.nudgeEnabled ? '1' : '0.4';

  // Show API key banner if key missing
  const banner = $('api-key-banner');
  banner.style.display = (!settings.apiKey || settings.apiKey.trim() === '') ? 'flex' : 'none';
}

async function saveSettingsField(patch) {
  const result = await chrome.storage.local.get('settings');
  const current = {
    apiKey: '',
    nudgeEnabled: true,
    nudgeDelayMinutes: 30,
    overlayEnabled: true,
    ...(result.settings || {})
  };
  await chrome.storage.local.set({ settings: { ...current, ...patch } });
}

$('save-key-btn').addEventListener('click', async () => {
  const key = $('api-key-input').value.trim();
  await saveSettingsField({ apiKey: key });
  $('api-key-banner').style.display = (!key) ? 'flex' : 'none';
  // Visual feedback
  const btn = $('save-key-btn');
  btn.textContent = '✓ Saved';
  btn.style.background = '#10b981';
  setTimeout(() => {
    btn.textContent = 'Save Key';
    btn.style.background = '';
  }, 1500);
});

$('eye-btn').addEventListener('click', () => {
  const input = $('api-key-input');
  input.type = input.type === 'password' ? 'text' : 'password';
});

$('overlay-toggle').addEventListener('change', async (e) => {
  await saveSettingsField({ overlayEnabled: e.target.checked });
});

$('nudge-toggle').addEventListener('change', async (e) => {
  await saveSettingsField({ nudgeEnabled: e.target.checked });
  $('nudge-delay-row').style.opacity = e.target.checked ? '1' : '0.4';
});

$('nudge-delay-input').addEventListener('change', async (e) => {
  const val = Math.min(120, Math.max(5, parseInt(e.target.value, 10) || 30));
  e.target.value = val;
  await saveSettingsField({ nudgeDelayMinutes: val });
});

// Clear data
$('clear-data-btn').addEventListener('click', () => {
  $('clear-data-normal').style.display = 'none';
  $('clear-data-confirm').style.display = 'block';
});

$('cancel-clear-btn').addEventListener('click', () => {
  $('clear-data-normal').style.display = 'block';
  $('clear-data-confirm').style.display = 'none';
});

$('confirm-clear-btn').addEventListener('click', async () => {
  await chrome.storage.local.clear();
  // Reload popup to reset state
  window.location.reload();
});

// ─── Storage Quota Check ──────────────────────────────────────────────────────

async function checkStorageQuota() {
  try {
    const used = await new Promise(resolve => chrome.storage.local.getBytesInUse(null, resolve));
    const quota = chrome.storage.local.QUOTA_BYTES || 5242880;
    if (used > quota * 0.9) {
      $('storage-warning').style.display = 'flex';
    }
  } catch (err) {
    // Non-critical
  }
}

// ─── Live Timestamp Updates ───────────────────────────────────────────────────

function updateRelativeTimestamps() {
  document.querySelectorAll('.tab-card[data-tab-id]').forEach(card => {
    const tabId = parseInt(card.dataset.tabId, 10);
    const tab = openTabsData[tabId];
    if (tab) {
      const metaEl = card.querySelector('.card-meta');
      if (metaEl) {
        metaEl.textContent = `${tab.domain || ''} · ${relativeTime(tab.lastVisited)}`;
      }
    }
  });
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

async function init() {
  try {
    // Load open tabs from storage
    const result = await chrome.storage.local.get(['tabs', 'archive', 'settings']);
    openTabsData = result.tabs || {};
    fullArchive  = result.archive || [];

    renderOpenTabs();
    await loadSettings();
    await checkStorageQuota();

    // Live relative time refresh
    setInterval(updateRelativeTimestamps, 30000);
  } catch (err) {
    console.error('[TabSense] Popup init error:', err);
  }
}

// Listen for storage changes while popup is open
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.tabs) {
    openTabsData = changes.tabs.newValue || {};
    if (currentPanel === 'open') renderOpenTabs($('open-search').value);
  }
  if (changes.archive) {
    fullArchive = changes.archive.newValue || [];
    if (currentPanel === 'archive') renderArchive($('archive-search').value);
  }
  if (changes.settings) {
    loadSettings();
  }
});

init();
