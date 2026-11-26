import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** Simple in-memory fixed-window limiter (per server instance). */
export function rateLimit(req: NextRequest, key: string, limit = 10, windowMs = 60_000): void {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const id = `${key}:${ip}`;
  const now = Date.now();
  const b = buckets.get(id);
  if (!b || b.resetAt < now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    return;
  }
  b.count += 1;
  if (b.count > limit) {
    throw new ApiError(429, "Too many attempts. Please try again in a minute.", "rate_limited");
  }
}
