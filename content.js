/**
 * content.js
 * TabSense content script — injected into every page.
 * Manages the intent overlay iframe and meta-data bridging.
 */

(function () {
  'use strict';

  let overlayFrame = null;
  let autoDismissTimer = null;
  let overlayShown = false;

  // ─── Create & Show Overlay ────────────────────────────────────────────────

  function showOverlay() {
    if (overlayShown) return;
    overlayShown = true;

    overlayFrame = document.createElement('iframe');
    overlayFrame.id = '__tabsense-overlay__';
    overlayFrame.src = chrome.runtime.getURL('intent-overlay.html');
    overlayFrame.style.cssText = [
      'position: fixed',
      'bottom: 20px',
      'right: 20px',
      'width: 340px',
      'height: 130px',
      'border: none',
      'border-radius: 12px',
      'z-index: 2147483647',
      'box-shadow: 0 4px 24px rgba(0,0,0,0.15)',
      'background: transparent',
      'transition: opacity 0.2s ease-out, transform 0.2s ease-out',
      'opacity: 0',
      'transform: translateY(10px)'
    ].join(';');

    document.body.appendChild(overlayFrame);

    // Animate in
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlayFrame.style.opacity = '1';
        overlayFrame.style.transform = 'translateY(0)';
      });
    });

    // Auto-dismiss after 15 seconds
    autoDismissTimer = setTimeout(() => {
      hideOverlay();
    }, 15000);
  }

  function hideOverlay() {
    if (!overlayFrame) return;
    clearTimeout(autoDismissTimer);

    overlayFrame.style.opacity = '0';
    overlayFrame.style.transform = 'translateY(10px)';

    setTimeout(() => {
      if (overlayFrame && overlayFrame.parentNode) {
        overlayFrame.parentNode.removeChild(overlayFrame);
      }
      overlayFrame = null;
      overlayShown = false;
    }, 220);
  }

  // ─── Listen for messages from background worker ───────────────────────────

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'SHOW_INTENT_OVERLAY') {
      showOverlay();
      sendResponse({ ok: true });
    } else if (message.type === 'HIDE_OVERLAY') {
      hideOverlay();
      sendResponse({ ok: true });
    } else if (message.type === 'GET_META') {
      const meta =
        document.querySelector('meta[name="description"]')?.content ||
        document.querySelector('meta[property="og:description"]')?.content || '';
      sendResponse({ metaDescription: meta });
    }
    return false;
  });

  // ─── Listen for postMessage from the iframe ───────────────────────────────

  window.addEventListener('message', (event) => {
    if (!event.data || typeof event.data !== 'object') return;

    if (event.data.type === 'INTENT_SAVED') {
      clearTimeout(autoDismissTimer);
      hideOverlay();
      chrome.runtime.sendMessage({
        type: 'INTENT_SAVED',
        intent: event.data.intent
      });
    } else if (event.data.type === 'INTENT_SKIPPED') {
      clearTimeout(autoDismissTimer);
      hideOverlay();
      chrome.runtime.sendMessage({ type: 'INTENT_SKIPPED' });
    }
  });
})();
