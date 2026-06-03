/**
 * intent-overlay.js
 * Runs inside the intent overlay iframe.
 * Communicates with content.js via window.parent.postMessage().
 */

(function () {
  'use strict';

  const input = document.getElementById('intent-input');
  const saveBtn = document.getElementById('save-btn');
  const skipBtn = document.getElementById('skip-btn');

  function save() {
    const value = input.value.trim();
    if (!value) {
      input.focus();
      input.style.borderColor = '#EF4444';
      setTimeout(() => { input.style.borderColor = ''; }, 1000);
      return;
    }
    window.parent.postMessage({ type: 'INTENT_SAVED', intent: value }, '*');
  }

  function skip() {
    window.parent.postMessage({ type: 'INTENT_SKIPPED' }, '*');
  }

  saveBtn.addEventListener('click', save);
  skipBtn.addEventListener('click', skip);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') skip();
  });

  // Auto-focus
  input.focus();
})();
