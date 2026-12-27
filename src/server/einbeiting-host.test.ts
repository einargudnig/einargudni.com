import { describe, expect, it } from "vitest";
import { einbeitingHost } from "./einbeiting-host.ts";

const assets = { fetch: async (input: RequestInfo | URL) => new Response(new Request(input).url) };
const get = (url: string) => einbeitingHost(new Request(url), assets as unknown as Fetcher);

describe("einbeitingHost", () => {
  it("leaves the main site alone", () => {
    expect(get("https://einargudni.com/")).toBeUndefined();
  });

  it.each([
    ["/", "/einbeiting"],
    ["/privacy", "/einbeiting/privacy"],
  ])("serves %s from %s", async (path, asset) => {
    const response = await get(`https://einbeiting.einargudni.com${path}`);
    expect(new URL(await response!.text()).pathname).toBe(asset);
  });

  it("sends other paths to the main site", async () => {
    const response = await get("https://einbeiting.einargudni.com/blog/tmux?a=1");
    expect(response!.status).toBe(302);
    expect(response!.headers.get("location")).toBe("https://einargudni.com/blog/tmux?a=1");
  });
});
