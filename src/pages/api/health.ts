import type { APIRoute } from "astro";
import { MongoClient } from "mongodb";
import { Redis } from "@upstash/redis";

export const prerender = false;

export const GET: APIRoute = async () => {
  const mongoUri = process.env.MONGODB_URI ?? import.meta.env.MONGODB_URI;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? import.meta.env.UPSTASH_REDIS_REST_URL
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? import.meta.env.UPSTASH_REDIS_REST_TOKEN

  const checks: Record<string, "ok" | "missing" | "error"> = {
    mongo: mongoUri ? "ok" : "missing",
    redis: redisUrl && redisToken ? "ok" : "missing",
  };

  if (mongoUri) {
    const client = new MongoClient(mongoUri);

    try {
      await client.db("admin").command({ ping: 1 });
    } catch {
      checks.mongo = "error";
    } finally {
      await client.close();
    }
  }

  if (redisUrl && redisToken) {
    try {
      const redis = new Redis({ url: redisUrl, token: redisToken });
      await redis.set("__ticketmaster_health_check__", "ok", { ex: 60 });
      await redis.del("__ticketmaster_health_check__");
    } catch {
      checks.redis = "error";
    }
  }

  const healthy =
    checks.mongo !== "missing" &&
    checks.mongo !== "error" &&
    checks.redis !== "missing" &&
    checks.redis !== "error";

  return new Response(
    JSON.stringify({
      status: healthy ? "ok" : "degraded",
      checks,
    }),
    {
      status: healthy ? 200 : 503,
      headers: { "Content-Type": "application/json" },
    },
  );
};
