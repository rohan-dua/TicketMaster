export function getEnv(name: string): string | undefined {
  return process.env[name] ?? import.meta.env[name];
}

export function waitingKey(eventId: string): string {
  return `waiting_room:${eventId}`;
}

export function sequenceKey(eventId: string): string {
  return `waiting_sequence:${eventId}`;
}

export function admittedKey(eventId: string, sessionId: string): string {
  return `admitted:${eventId}:${sessionId}`;
}

export function inventoryKey(eventId: string): string {
  return `inventory:${eventId}`;
}

export function reservedSeatsKey(eventId: string): string {
  return `reserved_seats:${eventId}`;
}
