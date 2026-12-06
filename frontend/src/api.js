// Dev: same-origin /api via Vite proxy (works on localhost and LAN --host).
// Prod: explicit API host unless VITE_API_URL is set.
export const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? ''
    : `${window.location.protocol}//${window.location.hostname}:5000`);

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
