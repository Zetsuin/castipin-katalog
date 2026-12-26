const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
}

export function safeImageUrl(url, fallback = '/placeholder.svg') {
  const s = String(url ?? '').trim();
  if (/^(https?:\/\/|\/|data:image\/)/i.test(s)) return escapeHtml(s);
  return fallback;
}

export function optimizeImageUrl(url, fallback = '/placeholder.svg') {
  const s = String(url ?? '').trim();
  if (!/^https?:\/\//i.test(s)) return safeImageUrl(s, fallback);
  if (s.includes('supabase.co/storage/') || s.includes('wsrv.nl/')) return escapeHtml(s);
  return escapeHtml(`https://wsrv.nl/?url=${encodeURIComponent(s)}&w=400&output=webp&q=80`);
}
