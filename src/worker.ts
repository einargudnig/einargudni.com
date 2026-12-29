import { Effect } from "effect";
import { Assets, negotiate } from "@/lib/negotiation";
import { efniHook } from "./server/efni-hook.ts";
import { einbeitingHost } from "./server/einbeiting-host.ts";
import { endpoint } from "./server/endpoints.ts";

// Pages are prerendered into dist/client and served by the assets binding.
// The Worker runs for two things only: the paths in `assets.run_worker_first`,
// so markdown negotiation sees them, and any request no asset matched, which
// is where the endpoints in ./server/endpoints.ts live.
export default {
  fetch: async (request, env) => {
    const app = einbeitingHost(request, env.ASSETS);
    if (app) return app;

    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/efni-hook") return efniHook(request, env);
    const fixed = endpoint(pathname);
    if (fixed) return fixed;

    // The editor's preview pane: one prerendered shell for every entry, never cached, never indexed. The draft
    // is read in the browser with the token in the URL.
    if (pathname.startsWith("/preview/")) {
      const shell = await env.ASSETS.fetch(new URL("/preview/_/_", request.url));
      const headers = new Headers(shell.headers);
      headers.set("cache-control", "no-store");
      headers.set("x-robots-tag", "noindex, nofollow");
      headers.set("referrer-policy", "no-referrer");
      return new Response(shell.body, { status: shell.status, headers });
    }

    const outcome = await Effect.runPromise(
      negotiate(request).pipe(
        Effect.provideService(
          Assets,
          Assets.of({ fetch: (req) => Effect.promise(() => env.ASSETS.fetch(req)) }),
        ),
      ),
    );
    if (outcome._tag === "Respond") return outcome.response;

    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    const page = await env.ASSETS.fetch(new URL("/404", request.url));
    return new Response(page.body, {
      status: 404,
      headers: { "content-type": page.headers.get("content-type") ?? "text/html; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<Env>;
