import { Redis } from '@upstash/redis';
import { readEnv } from './env';

let client: Redis | null = null;

/**
 * Lazily-initialised Upstash Redis client. Lazy so importing this package never
 * throws at module load when env isn't set (e.g. during builds that don't touch
 * Redis). Used for vendor presence and demand counters from Phase 3 onward.
 */
export function getRedis(): Redis {
  if (!client) {
    const env = readEnv();
    client = new Redis({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return client;
}
