import { Redis } from "@upstash/redis";
import {
  admittedKey,
  inventoryKey,
  waitingKey,
} from "../../src/lib/config";

export default async () => {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    return new Response("Redis is not configured", { status: 503 });
  }

  const redis = new Redis({ url, token });
  const eventIds = await redis.smembers("active_events");
  const admitted: Record<string, number> = {};
  const batchSize = Number(process.env.WAITING_ROOM_ADMISSION_LIMIT ?? 5);

  for (const eventId of eventIds) {
    const remaining = Number(
      (await redis.hget(inventoryKey(eventId), "remaining")) ?? 0,
    );
    if (remaining <= 0) continue;
    const capacity = Math.min(batchSize, remaining);

    const result = (await redis.eval(
      `
        local users = redis.call("ZPOPMIN", KEYS[1], tonumber(ARGV[1]))
        local admitted = {}
        for i = 1, #users, 2 do
          local sessionId = users[i]
          redis.call("SET", ARGV[2] .. sessionId, "1", "PX", tonumber(ARGV[3]))
          table.insert(admitted, sessionId)
        end
        return admitted
      `,
      [waitingKey(eventId)],
      [String(capacity), `admitted:${eventId}:`, "600000"],
    )) as string[];

    admitted[eventId] = result.length;
  }

  return Response.json({ admitted });
};
