import { afterEach, describe, expect, it, vi } from "vitest";
import { efniHook } from "./efni-hook.ts";

const env = { EFNI_WEBHOOK_SECRET: "whsec", GITHUB_DISPATCH_TOKEN: "ghp" };

const sign = async (body: string, at = Math.floor(Date.now() / 1000), secret = "whsec") => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${at}.${body}`));
  const hex = Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
  return `t=${at},v1=${hex}`;
};

const post = async (event: string, options: { at?: number; secret?: string } = {}) => {
  const body = JSON.stringify({ event });
  return efniHook(
    new Request("https://einargudni.com/api/efni-hook", {
      method: "POST",
      headers: {
        "efni-event": event,
        "efni-signature": await sign(body, options.at, options.secret),
      },
      body,
    }),
    env,
  );
};

afterEach(() => vi.unstubAllGlobals());

describe("efni webhook relay", () => {
  it("asks GitHub to deploy when content is published", async () => {
    const github = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", github);
    expect((await post("entry.published")).status).toBe(204);
    expect(github).toHaveBeenCalledTimes(1);
  });

  it("ignores events that change nothing the site shows", async () => {
    const github = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", github);
    expect((await post("ping")).status).toBe(204);
    expect(github).not.toHaveBeenCalled();
  });

  it("rejects a wrong secret and a stale signature", async () => {
    const github = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", github);
    expect((await post("entry.published", { secret: "other" })).status).toBe(401);
    expect(
      (await post("entry.published", { at: Math.floor(Date.now() / 1000) - 3600 })).status,
    ).toBe(401);
    expect(github).not.toHaveBeenCalled();
  });

  it("answers 502 when GitHub refuses, so Efni retries", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 403 }));
    expect((await post("entry.published")).status).toBe(502);
  });
});
