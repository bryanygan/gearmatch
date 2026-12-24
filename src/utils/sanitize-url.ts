/**
 * Validates that a URL uses a safe protocol (https or http).
 * Returns the URL string if safe, or undefined if potentially dangerous
 * (e.g. javascript:, data:, vbscript: URIs).
 */
export function sanitizeUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return url;
    }
    return undefined;
  } catch {
    // Relative URLs are safe (they resolve against the current origin)
    if (url.startsWith("/")) return url;
    return undefined;
  }
}

const AMAZON_HOST_PATTERN =
  /^(?:[a-z0-9-]+\.)*amazon\.(?:com|co\.uk|ca|de|fr|it|es|co\.jp|com\.au|in|com\.mx|com\.br|nl|se|pl|sg|ae|sa|com\.tr|com\.be|eg)$/i;

/** Returns true only when `url` is an http(s) URL on an official Amazon domain. */
export function isAmazonUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      AMAZON_HOST_PATTERN.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}
