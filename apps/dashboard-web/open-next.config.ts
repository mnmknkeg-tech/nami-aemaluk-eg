import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Minimal config: ISR/SSR cache lives in the isolate. Add an R2/KV
// incremental cache only if stale-while-revalidate across isolates is needed.
export default defineCloudflareConfig({});
