/**
 * utils/api.js
 * Anthropic API integration for TabSense.
 * MUST be called only from the background service worker.
 */

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const MODEL = 'claude-sonnet-4-6';

/**
 * Summarize a web page in one sentence using the Anthropic API.
 * @param {string} title - Page title
 * @param {string} metaDescription - Page meta description
 * @param {string} url - Full page URL
 * @returns {Promise<string|null>} A single summary sentence, or null on failure
 */
async function summarizePage(title, metaDescription, url) {
  try {
    // Retrieve the API key from storage
    const result = await chrome.storage.local.get('settings');
    const settings = result.settings || {};
    const apiKey = settings.apiKey || '';

    if (!apiKey || apiKey.trim() === '') {
      console.warn('[TabSense] No API key set — skipping summary.');
      return null;
    }

    const prompt = `You are a tab summarizer. Given a page title, meta description, and URL, write exactly ONE sentence (max 15 words) describing what this page is about. Be specific and factual. No filler words like "This page is about...". Just the fact.

Title: ${title}
Meta description: ${metaDescription}
URL: ${url}

Respond with only the one sentence. Nothing else.`;

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': ANTHROPIC_VERSION
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 60,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`[TabSense] API error ${response.status}:`, errorBody);
      return null;
    }

    const data = await response.json();
    const summary = data?.content?.[0]?.text?.trim();

    if (!summary) {
      console.warn('[TabSense] API returned empty content.');
      return null;
    }

    return summary;
  } catch (err) {
    console.error('[TabSense] summarizePage exception:', err);
    return null;
  }
}
