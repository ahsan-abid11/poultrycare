// Same-origin /api (works with Vite dev proxy, unified port 5000, and Vercel).
export const API_BASE = import.meta.env.VITE_API_URL || '';

/** Parse JSON from fetch; surface HTML/404 proxy mistakes as readable errors. */
export async function fetchJson(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const looksLikeHtml = /^\s*</.test(text);
      throw new Error(
        looksLikeHtml
          ? 'Could not load report: the API returned a web page instead of JSON. Restart the backend from the backend folder (port 5000).'
          : `Could not load report: unexpected server response (${res.status}).`
      );
    }
  }
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}
