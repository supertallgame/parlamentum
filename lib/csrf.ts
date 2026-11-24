/** Reject cross-site state-changing requests that carry our cookies. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host = req.headers.get("host");
  if (!host) throw new Error("Cross-site request blocked");

  const allowed = new Set([`https://${host}`, `http://${host}`]);

  if (origin) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error("Cross-site request blocked");
    }
    if (!allowed.has(origin) && origin !== `${url.protocol}//${host}`) {
      throw new Error("Cross-site request blocked");
    }
    return;
  }

  // Browsers omit Origin on same-origin navigations sometimes — require Referer.
  if (referer) {
    try {
      const ref = new URL(referer);
      if (ref.host === host) return;
    } catch {
      throw new Error("Cross-site request blocked");
    }
  }

  throw new Error("Cross-site request blocked");
}
