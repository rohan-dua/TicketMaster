import type { APIRoute } from "astro";
import { admittedKey, waitingKey } from "../../../lib/config";
import { getRedis } from "../../../lib/redis";
import { getSessionId } from "../../../lib/session";

export const prerender = false;

export const GET: APIRoute = async ({ cookies, url }) => {
  const eventId = url.searchParams.get("eventId");
  const sessionId = getSessionId(cookies);

  if (!eventId || !sessionId) {
    return Response.json(
      { error: "Missing event or session" },
      { status: 400 },
    );
  }

  const redis = getRedis();
  const result = (await redis.eval(
    `
      if redis.call("GET", KEYS[1]) then
        return {1, 0}
      end
      local rank = redis.call("ZRANK", KEYS[2], ARGV[1])
      if rank then
        local size = redis.call("ZCARD", KEYS[2])
        return {0, rank + 1, size}
      end
      return {-1, 0, redis.call("ZCARD", KEYS[2])}
    `,
    [admittedKey(eventId, sessionId), waitingKey(eventId)],
    [sessionId],
  )) as [number, number, number?];

  return Response.json({
    admitted: result[0] === 1,
    position: result[1],
    queueSize: result[2] ?? 0,
  });
};
