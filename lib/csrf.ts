/** Reject cross-site POSTs that carry our cookies. SameSite=lax already helps. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("host");
  if (!host) return;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new Error("Bad origin");
  }
  const expected = `${url.protocol}//${host}`;
  if (origin !== expected && origin !== `https://${host}` && origin !== `http://${host}`) {
    throw new Error("Cross-site request blocked");
  }
}
