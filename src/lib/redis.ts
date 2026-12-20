import { Redis } from "@upstash/redis";
import { getEnv } from "./config";

export function getRedis(): Redis {
  const url =
    getEnv("UPSTASH_REDIS_REST_URL") ?? getEnv("KV_REST_API_URL");
  const token =
    getEnv("UPSTASH_REDIS_REST_TOKEN") ?? getEnv("KV_REST_API_TOKEN");

  if (!url || !token) {
    throw new Error("Upstash Redis environment variables are not configured");
  }

  return new Redis({ url, token });
}
