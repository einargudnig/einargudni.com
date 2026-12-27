/**
 * `bun run deploy` builds the site and ships stage `prod`. The values the Worker needs at runtime
 * (EFNI_WEBHOOK_SECRET, DISPATCH_TOKEN) come from `.env.prod`, or from the environment in CI.
 * wrangler.jsonc is kept for `cf-typegen` and for the pull-request preview versions only.
 */
import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";

export default Alchemy.Stack(
  "einargudni-com",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
    secrets: [Alchemy.Secrets.DotEnv(() => ({ path: [".env.prod"] }))],
  },
  Effect.gen(function* () {
    const EFNI_WEBHOOK_SECRET = yield* Config.Redacted("EFNI_WEBHOOK_SECRET");
    const DISPATCH_TOKEN = yield* Config.Redacted("DISPATCH_TOKEN");
    const site = yield* Cloudflare.Worker("Site", {
      name: "einargudni-com",
      main: "./src/worker.ts",
      compatibility: { date: "2026-09-09", flags: ["nodejs_compat"] },
      assets: {
        directory: "./dist/client",
        // /blog/tmux serves /blog/tmux.html. No notFoundHandling: unmatched paths must reach the Worker,
        // which owns the endpoints and the 404 page.
        htmlHandling: "auto-trailing-slash",
        // Assets are served before the Worker by default, which would hide these paths from the
        // Accept: text/markdown negotiation in src/worker.ts.
        runWorkerFirst: ["/", "/blog/*", "/deep-dive/*", "/use-cases/*", "/preview/*"],
      },
      // www is caught first by a Redirect Rule (301 -> apex); attaching it here just gives the hostname a
      // record and a certificate.
      domain: {
        name: "einargudni.com",
        aliases: ["www.einargudni.com", "einbeiting.einargudni.com"],
      },
      workersDev: false,
      observability: { enabled: true },
      env: { EFNI_WEBHOOK_SECRET, DISPATCH_TOKEN },
    });
    return { url: site.url };
  }),
);
