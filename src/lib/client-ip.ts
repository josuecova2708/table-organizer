/**
 * Best-effort client IP for rate limiting. On Vercel, `x-real-ip` is set by the
 * platform; `x-forwarded-for` is a comma-separated chain whose first entry is
 * the original client.
 */
export function getClientIp(headers: Headers): string {
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  if (first) return first;

  return 'unknown';
}
