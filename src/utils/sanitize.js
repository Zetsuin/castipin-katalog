const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
}

export function safeImageUrl(url, fallback = 'https://placehold.co/400x300/FFF1E6/2F5FA7?text=CastipIn') {
  const s = String(url ?? '').trim();
  if (/^(https?:\/\/|\/|data:image\/)/i.test(s)) return escapeHtml(s);
  return fallback;
}
