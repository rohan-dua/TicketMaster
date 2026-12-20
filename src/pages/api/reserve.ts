import type { APIRoute } from "astro";
import { randomUUID } from "node:crypto";
import { getDb } from "../../lib/mongo";
import { getRedis } from "../../lib/redis";
import {
  admittedKey,
  inventoryKey,
  reservedSeatsKey,
} from "../../lib/config";
import { getSessionId } from "../../lib/session";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const eventId = new URL(request.url).searchParams.get("eventId");
  const sessionId = getSessionId(cookies);

  if (!eventId || !sessionId) {
    return Response.json(
      { error: "Missing event or session" },
      { status: 400 },
    );
  }

  let seatId: string;
  try {
    const body = await request.json();
    seatId = String(body.seatId ?? "").trim();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!/^A-\d{1,2}$/.test(seatId)) {
    return Response.json({ error: "Invalid seat" }, { status: 400 });
  }

  const redis = getRedis();
  const result = (await redis.eval(
    `
      if redis.call("GET", KEYS[1]) ~= "1" then
        return {0, "NOT_ADMITTED"}
      end
      if redis.call("SISMEMBER", KEYS[3], ARGV[1]) == 1 then
        return {0, "SEAT_TAKEN"}
      end
      local remaining = tonumber(redis.call("HGET", KEYS[2], "remaining"))
      if not remaining or remaining <= 0 then
        return {0, "SOLD_OUT"}
      end
      redis.call("SADD", KEYS[3], ARGV[1])
      redis.call("HINCRBY", KEYS[2], "remaining", -1)
      redis.call("DEL", KEYS[1])
      return {1, "RESERVED"}
    `,
    [
      admittedKey(eventId, sessionId),
      inventoryKey(eventId),
      reservedSeatsKey(eventId),
    ],
    [seatId],
  )) as [number, string];

  if (result[0] !== 1) {
    return Response.json({ error: result[1] }, { status: 409 });
  }

  const db = await getDb();
  const bookingId = randomUUID();
  const seat = await db.collection("seats").findOneAndUpdate(
    { eventId, seatId, status: "available" },
    {
      $set: {
        status: "reserved",
        bookingId,
        reservedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );

  if (!seat) {
    await redis.srem(reservedSeatsKey(eventId), seatId);
    await redis.hincrby(inventoryKey(eventId), "remaining", 1);
    await redis.set(admittedKey(eventId, sessionId), "1", { ex: 600 });
    return Response.json({ error: "SEAT_TAKEN" }, { status: 409 });
  }

  await db.collection("bookings").insertOne({
    bookingId,
    eventId,
    seatId,
    sessionId,
    status: "reserved",
    paymentStatus: "pending",
    createdAt: new Date(),
  });

  return Response.json({ bookingId, seatId });
};
