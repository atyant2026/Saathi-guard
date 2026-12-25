/**
 * Hash a family member PIN using SHA-256 so raw PINs are never stored directly.
 */
export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`saathi-guard-v1:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback for non-secure contexts
  let hash = 5381;
  const input = `saathi-guard-v1:${normalized}`;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function detectCurrentDeviceType(): 'mobile' | 'tablet' | 'laptop' | 'tv' {
  if (typeof navigator === 'undefined') return 'laptop';
  const ua = navigator.userAgent.toLowerCase();
  if (/(smart-tv|smarttv|googletv|appletv|hbbtv|tizen|webos|roku|aft[a-z]+)/.test(ua)) {
    return 'tv';
  }
  if (/(ipad|tablet|(android(?!.*mobile)))/.test(ua)) {
    return 'tablet';
  }
  if (/(iphone|ipod|android.*mobile|windows phone|mobile)/.test(ua)) {
    return 'mobile';
  }
  return 'laptop';
}
