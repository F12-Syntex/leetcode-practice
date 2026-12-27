import { EXTENSION_ORIGIN } from "../leetcode/link";

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * The app can submit to LeetCode and listens on this computer, so any website open in the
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

/** Only the app's own extension may take jobs and answer them. A web page can't fake this header. */
export const isFromExtension = (headers: Headers) => LOCAL.test(headers.get("host") ?? "") && headers.get("origin") === EXTENSION_ORIGIN;
