import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type RateLimitOptions = { limit: number; prefix: string };
type RateLimitDecision = { allowed: true } | { allowed: false; reason: "unconfigured" | "limited" | "unavailable" };

export async function checkRateLimit(request: Request, options: RateLimitOptions): Promise<RateLimitDecision> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return { allowed: false, reason: "unconfigured" };
  }

  const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  try {
    const rateLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(options.limit, "1 m"),
      prefix: options.prefix,
    });
    const result = await rateLimiter.limit(ipAddress);
    return result.success ? { allowed: true } : { allowed: false, reason: "limited" };
  } catch {
    return { allowed: false, reason: "unavailable" };
  }
}
