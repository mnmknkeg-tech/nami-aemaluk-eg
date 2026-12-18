/**
 * Only same-site relative paths may serve as a post-login redirect target.
 * Anything else — external URLs, protocol-relative "//host", backslashes
 * (browsers treat "\" as "/"), or embedded control characters — would turn
 * ?returnTo= into an open redirect that hands a phishing page a trusted
 * same-domain hop immediately after the user authenticates.
 */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value) return '/';
  if (value.length > 2048) return '/';
  if (!value.startsWith('/')) return '/';
  if (value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (value.includes('\\')) return '/';
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return '/';
  }
  return value;
}
