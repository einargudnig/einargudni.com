// Efni's webhook lands here when content changes. After checking its signature this asks GitHub to run the
// `deploy` workflow, which pulls the content, builds and deploys. Nothing else runs in the Worker.
const REPOSITORY = "einargudnig/einargudni.com";
const TOLERANCE_SECONDS = 300;
const REBUILD_EVENTS = new Set([
  "entry.published",
  "entry.unpublished",
  "entry.deleted",
  "release.applied",
]);

const encoder = new TextEncoder();

const toBytes = (hex: string) =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

/** `t=<unix seconds>,v1=<hmac-sha256 of "<t>.<body>">`, as Efni signs it. */
const verified = async (secret: string, header: string, body: string, now: number) => {
  const parts = Object.fromEntries(
    header.split(",").map((part) => part.split("=") as [string, string]),
  );
  const seconds = Number(parts["t"]);
  const mac = parts["v1"];
  if (!Number.isFinite(seconds) || !mac || Math.abs(now / 1000 - seconds) > TOLERANCE_SECONDS)
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, toBytes(mac), encoder.encode(`${seconds}.${body}`));
};

export const efniHook = async (
  request: Request,
  env: Pick<Env, "EFNI_WEBHOOK_SECRET" | "GITHUB_DISPATCH_TOKEN">,
): Promise<Response> => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!env.EFNI_WEBHOOK_SECRET || !env.GITHUB_DISPATCH_TOKEN)
    return new Response(null, { status: 503 });
  const body = await request.text();
  const ok = await verified(
    env.EFNI_WEBHOOK_SECRET,
    request.headers.get("efni-signature") ?? "",
    body,
    Date.now(),
  );
  if (!ok) return new Response(null, { status: 401 });

  const event = request.headers.get("efni-event") ?? "";
  if (!REBUILD_EVENTS.has(event)) return new Response(null, { status: 204 });

  const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
      accept: "application/vnd.github+json",
      "user-agent": "einargudni-com-efni-hook",
      "content-type": "application/json",
    },
    body: JSON.stringify({ event_type: "efni-content", client_payload: { event } }),
  });
  // GitHub answers 204; anything else makes Efni retry later.
  return new Response(null, { status: response.status === 204 ? 204 : 502 });
};
