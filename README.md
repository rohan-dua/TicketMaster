# TicketMaster
This is a demo application for implementing a queue-based service with SSE events to replicate ticket booking for a concert.

## Local setup

1. Copy `.env.example` to `.env`.
2. Add your MongoDB Atlas and Upstash Redis credentials.
3. Run `npm install`.
4. Run `npm run db:migrate`.
5. Run `npm run dev`.

The deployment health endpoint is available at `/api/health`.

## CI/CD setup

Add `MONGODB_URI` as a GitHub Actions production environment secret. The
`db:migrate` workflow step creates the demo event, seats, and database indexes
before building and deploying the site.

Add these variables to Netlify runtime environment settings:

- `MONGODB_URI`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `CRON_SECRET` (optional but recommended for `/api/admit`)
- `WAITING_ROOM_ADMISSION_LIMIT` (defaults to `5`)

## Waiting-room routes

- `POST /api/waiting/join` joins the Redis sorted-set queue.
- `GET /api/waiting/status?eventId=concert-2026` returns queue position or admission.
- `POST /api/admit` admits a batch of waiting users.
- `POST /api/reserve?eventId=concert-2026` reserves an admitted seat.
