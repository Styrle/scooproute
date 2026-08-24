import { defineCloudflareConfig } from '@opennextjs/cloudflare';

/**
 * OpenNext → Cloudflare Workers build config.
 *
 * No incremental-cache override: the app has no ISR today (nothing exports
 * `revalidate`, and every data-backed page is `force-dynamic`), so there is
 * nothing to persist between requests. If ISR is introduced, wire an R2 or KV
 * incremental cache here — see docs/DEPLOY_CLOUDFLARE.md.
 */
export default defineCloudflareConfig();
