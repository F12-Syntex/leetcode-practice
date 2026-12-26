const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * The app holds a LeetCode session and listens on this computer, so any website open in the
 * browser could try to call it. Only requests from the app's own pages are allowed.
 */
export function isFromThisApp(headers: Headers): boolean {
  const host = headers.get("host") ?? "";
  const origin = headers.get("origin");
  if (!LOCAL.test(host) || !origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
