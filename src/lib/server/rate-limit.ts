import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/server/redis";

// Different rate limit configurations for different use cases
export const authRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, "15 m"), // 5 requests per 15 minutes
        analytics: true,
        prefix: "ratelimit:auth",
    })
    : null;

export const apiRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(100, "1 m"), // 100 requests per minute
        analytics: true,
        prefix: "ratelimit:api",
    })
    : null;

export const uploadRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, "1 h"), // 10 requests per hour
        analytics: true,
        prefix: "ratelimit:upload",
    })
    : null;

export const paymentRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(20, "1 h"), // 20 requests per hour
        analytics: true,
        prefix: "ratelimit:payment",
    })
    : null;

export const moderationRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, "1 m"), // 10 image checks per minute
        analytics: true,
        prefix: "ratelimit:moderation",
    })
    : null;

// Helper function to get client identifier (IP address or user ID)
export function getClientIdentifier(request: Request): string {
    // Try to get IP from headers (works with most proxies/load balancers)
    const forwarded = request.headers.get("x-forwarded-for");
    const realIp = request.headers.get("x-real-ip");

    if (forwarded) {
        return forwarded.split(",")[0].trim();
    }

    if (realIp) {
        return realIp;
    }

    // Fallback to a default identifier
    return "anonymous";
}

// Helper function to apply rate limiting
export async function checkRateLimit(
    rateLimit: Ratelimit | null,
    identifier: string
): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
    // If rate limiting is not configured (e.g., in development), allow all requests
    if (!rateLimit) {
        return { success: true, limit: 0, remaining: 0, reset: 0 };
    }

    // If the rate-limit store can't be reached (deleted database, outage),
    // let the request through and log it, as the proxy does: a rate limit
    // must never take down publishing, uploads or payments.
    try {
        const { success, limit, remaining, reset } = await rateLimit.limit(identifier);
        return { success, limit, remaining, reset };
    } catch (error) {
        console.error("Rate limit check failed, allowing the request:", error);
        return { success: true, limit: 0, remaining: 0, reset: 0 };
    }
}

// --- Listing publish gate (docs/listing-verification.md) ---

import { BURST_WINDOW_MINUTES, EDIT_LIMIT_PER_HOUR, PUBLISH_LIMITS, type TrustTier } from "@/lib/listing-checks/trust";

/** New listings per landlord per 24 hours, lower for new and restricted accounts. */
export const publishRateLimits: Record<TrustTier, Ratelimit> | null = redis
    ? (Object.fromEntries(
        (Object.keys(PUBLISH_LIMITS) as TrustTier[]).map((tier) => [
            tier,
            new Ratelimit({
                redis: redis!,
                limiter: Ratelimit.slidingWindow(PUBLISH_LIMITS[tier], "24 h"),
                analytics: true,
                prefix: `ratelimit:publish:${tier}`,
            }),
        ]),
    ) as Record<TrustTier, Ratelimit>)
    : null;

/** Edits that re-run the checks (price, address, photos, text), per landlord per hour. */
export const listingEditRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(EDIT_LIMIT_PER_HOUR, "1 h"),
        analytics: true,
        prefix: "ratelimit:listing-edit",
    })
    : null;

/** "Report this listing": per signed-in user. */
export const reportRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, "1 h"),
        analytics: true,
        prefix: "ratelimit:report",
    })
    : null;

/** Landlord verification: document uploads and submissions per landlord per day. */
export const verificationRateLimit = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, "24 h"),
        analytics: true,
        prefix: "ratelimit:verification",
    })
    : null;

/**
 * Counts a landlord's new listings in the last BURST_WINDOW_MINUTES
 * (including this one). Null when Redis isn't configured, so the burst check
 * is recorded as not run rather than passed.
 */
export async function countRecentPublishes(uid: string): Promise<number | null> {
    if (!redis) return null;
    try {
        const key = `listing-burst:${uid}`;
        const count = await redis.incr(key);
        if (count === 1) await redis.expire(key, BURST_WINDOW_MINUTES * 60);
        return count;
    } catch (error) {
        console.error("Burst counter failed:", error);
        return null;
    }
}
