export function normalizeInstagramUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    if (!/(^|\.)instagram\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}