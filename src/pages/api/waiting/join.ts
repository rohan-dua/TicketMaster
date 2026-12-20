import type { APIRoute } from "astro";
import { randomUUID } from "node:crypto";
import { getRedis } from "../../../lib/redis";
import {
  inventoryKey,
  reservedSeatsKey,
  sequenceKey,
  waitingKey,
} from "../../../lib/config";
import { demoEvent } from "../../../lib/events";
import { getDb } from "../../../lib/mongo";
import { getSessionId, setSessionId } from "../../../lib/session";

export const prerender = false;

export const POST: APIRoute = async ({ cookies }) => {
  const db = await getDb();
  const event = await db.collection("events").findOne({
    eventId: demoEvent.eventId,
  });

  if (!event) {
    return Response.json(
      { error: "Event is not initialized" },
      { status: 503 },
    );
  }

  const redis = getRedis();
  let sessionId = getSessionId(cookies);

  if (!sessionId) {
    sessionId = randomUUID();
  }
  setSessionId(cookies, sessionId);

  await redis.sadd("active_events", event.eventId);
  await redis.hsetnx(inventoryKey(event.eventId), "remaining", event.capacity);
  await redis.hsetnx(inventoryKey(event.eventId), "capacity", event.capacity);
  await redis.expire(reservedSeatsKey(event.eventId), 60 * 60 * 24);

  const result = (await redis.eval(
    `
      local existing = redis.call("ZSCORE", KEYS[1], ARGV[1])
      if existing then
        return {0, tonumber(existing)}
      end
      local sequence = redis.call("INCR", KEYS[2])
      redis.call("ZADD", KEYS[1], sequence, ARGV[1])
      return {1, sequence}
    `,
    [waitingKey(event.eventId), sequenceKey(event.eventId)],
    [sessionId],
  )) as [number, number];

  return Response.json({
    joined: result[0] === 1,
    eventId: event.eventId,
  });
};
