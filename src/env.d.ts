// Secrets set with `wrangler secret put`; wrangler types only knows what wrangler.jsonc declares.
interface Env {
  EFNI_WEBHOOK_SECRET?: string;
  GITHUB_DISPATCH_TOKEN?: string;
}
