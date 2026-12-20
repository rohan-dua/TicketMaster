import { MongoClient } from "mongodb";
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
    }
  }
}

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is required");
}

const event = {
  eventId: "concert-2026",
  name: "BookMyFair Live",
  venue: "Mumbai Arena",
  startsAt: new Date("2026-12-31T20:00:00.000Z"),
  capacity: 20,
  status: "booking_open",
};

const client = new MongoClient(uri);

try {
  await client.connect();
  const db = client.db("ticketmaster");
  const events = db.collection("events");
  const seats = db.collection("seats");
  const bookings = db.collection("bookings");

  await events.createIndex({ eventId: 1 }, { unique: true });
  await seats.createIndex({ eventId: 1, seatId: 1 }, { unique: true });
  await seats.createIndex({ eventId: 1, status: 1 });
  await bookings.createIndex({ bookingId: 1 }, { unique: true });
  await bookings.createIndex({ eventId: 1, status: 1 });

  await events.updateOne(
    { eventId: event.eventId },
    { $set: event, $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );

  await seats.bulkWrite(
    Array.from({ length: event.capacity }, (_, index) => {
      const seatId = `A-${String(index + 1).padStart(2, "0")}`;
      return {
        updateOne: {
          filter: { eventId: event.eventId, seatId },
          update: {
            $setOnInsert: {
              eventId: event.eventId,
              seatId,
              status: "available",
              bookingId: null,
              reservedAt: null,
              expiresAt: null,
            },
          },
          upsert: true,
        },
      };
    }),
  );

  console.log(`Migrated ${event.eventId}: event and ${event.capacity} seats`);
} finally {
  await client.close();
}
