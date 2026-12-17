// Shared by the server routes and the uploader (which spots pasted or dropped links).

/** Accepts a full URL (watch, youtu.be, shorts, embed, live) or a bare 11-character id. */
export function videoId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1, 12).match(/^[\w-]{11}$/)?.[0] ?? null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);
      return m?.[1] ?? null;
    }
  } catch { /* not a URL */ }
  return null;
}

/** The first YouTube link in a piece of pasted or dropped text, if any. */
export function findYouTube(text: string): string | null {
  for (const word of text.split(/\s+/)) if (word && videoId(word) && /youtu/i.test(word)) return word;
  return null;
}
