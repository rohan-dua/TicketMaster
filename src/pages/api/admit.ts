import type { APIRoute } from "astro";
import { getRedis } from "../../lib/redis";
import {
  inventoryKey,
  waitingKey,
} from "../../lib/config";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${secret}`) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const redis = getRedis();
  const eventIds = await redis.smembers("active_events");
  const batchSize = Number(process.env.WAITING_ROOM_ADMISSION_LIMIT ?? 5);
  const admitted: Record<string, number> = {};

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
