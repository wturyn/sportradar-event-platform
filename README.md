

# Sports Event Platform
Backend for managing scheduled sports events (football, ice hockey, volleyball) and exposing them to downstream consumers (web, mobile, internal services).

- **upstream-api** - write side: create events, add incidents (goals, periods...), reschedule. Used by operators/integrations.
- **downstream-api** - read side: single event + filtered lists for consumers. Cached, rate limited.
- Both share one Postgres (primary for upstream, read replica for downstream in production).

## Setup

### Requirements
- Docker (with Docker Compose)
- for local development and tests: Node.js 26 (`.nvmrc`) + pnpm 12 via Corepack: `npm install --global corepack && corepack enable` (Node 25+ doesn't bundle Corepack)

### Run everything
```bash
docker compose up -d --build
```
- starts Postgres 19, Redis 8, runs `migrate` and `seed` once, starts both APIs
- no `.env` needed - defaults in `compose.yml`, all variables in `.env.example`
- upstream API: http://localhost:3000 - Swagger UI: http://localhost:3000/docs
- downstream API: http://localhost:3001 - Swagger UI: http://localhost:3001/docs
- stop: `docker compose down` (add `-v` to remove the database volume)

### Tests and checks
```bash
pnpm install
pnpm build
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test          # needs Docker running (Testcontainers starts Postgres and Redis)
```

### Local development (without the API containers)
```bash
docker compose up -d postgres redis migrate seed
pnpm build
DATABASE_URL=postgres://sep:sep@localhost:5432/sep LOG_FORMAT=pretty pnpm --filter @sep/upstream-api dev
READ_DATABASE_URL=postgres://sep:sep@localhost:5432/sep REDIS_URL=redis://localhost:6379 PORT=3001 LOG_FORMAT=pretty pnpm --filter @sep/downstream-api dev
```

### OpenAPI
- generated from the TypeBox route schemas
- exported files: `apps/upstream-api/openapi.json`, `apps/downstream-api/openapi.json`
- after a route change: `pnpm openapi:export` (a test fails if the file is stale)

## Example: a match through the API

Demo IDs taken from the seed, also via `GET /competitors` and `GET /competitions`:

```bash
UP=http://localhost:3000
DOWN=http://localhost:3001
SALZBURG=01900000-0000-7000-8000-000000000101
STURM=01900000-0000-7000-8000-000000000102

# create - 201, ETag "1"
curl -i -X POST $UP/events -H 'content-type: application/json' -d "{
  \"sport\": \"football\",
  \"homeCompetitorId\": \"$SALZBURG\",
  \"awayCompetitorId\": \"$STURM\",
  \"competitionId\": \"01900000-0000-7000-8000-000000001101\",
  \"startTime\": \"2025-07-18T18:30:00+02:00\",
  \"venue\": \"Red Bull Arena\"
}"
ID=<id from the response>

# start - needs If-Match with the current ETag - 201, ETag "2"
curl -i -X POST $UP/events/$ID/incidents -H 'content-type: application/json' -H 'if-match: "1"' \
  -d '{"type": "event_started", "occurredAt": "2025-07-18T18:30:00+02:00"}'

# goal - 201, ETag "3"
curl -i -X POST $UP/events/$ID/incidents -H 'content-type: application/json' -H 'if-match: "2"' \
  -d "{\"type\": \"points_scored\", \"occurredAt\": \"2025-07-18T18:41:00+02:00\", \"competitorId\": \"$SALZBURG\", \"points\": 1}"

# same request again with the old ETag - 412 VERSION_MISMATCH (a retry can't add the goal twice)
curl -i -X POST $UP/events/$ID/incidents -H 'content-type: application/json' -H 'if-match: "2"' \
  -d "{\"type\": \"points_scored\", \"occurredAt\": \"2025-07-18T18:41:00+02:00\", \"competitorId\": \"$SALZBURG\", \"points\": 1}"

# end of first half - 201, ETag "4"
curl -i -X POST $UP/events/$ID/incidents -H 'content-type: application/json' -H 'if-match: "3"' \
  -d '{"type": "period_ended", "occurredAt": "2025-07-18T19:17:00+02:00", "period": 1, "periodKind": "regular"}'

# consumer read - ETag + Cache-Control, then 304 with If-None-Match
curl -i $DOWN/events/$ID
curl -i $DOWN/events/$ID -H 'if-none-match: "4"'

# consumer list - live football events, newest first
curl -s "$DOWN/events?sport=football&status=live&order=desc&limit=10"
```

# Decisions
## Architecture
- Upstream API and downstream API are seperate apps. No GUI.
- Both use the same database but seperately defined connection urls in `compose.yml` to signify that upstream api should use primary database and downstream should use read replica.
- Downstream API uses redis for caching and throttling.
- Monorepo with both apps + packages: domain, schemas, read model, http and db
## Tooling
- Node.js v26 - current active LTS + .nvmrc + engines in package.json + dockerfile base image
- Typescript
    - `strict: true` plus
    - `noUncheckedIndexedAccess`
    - `exactOptionalPropertyTypes`
    - `verbatimModuleSyntax` + esm
    - `noImplicitOverride`
    - `noFallthroughCasesInSwitch`
    - build with `tsc` for production, `tsx watch` for development
- DB: Postgres v19 - personal preference, also builtin UUIDv7
- Query Layer (no orm): Kysely - type-safe query builder, explicit mappers to convert rows to domain types and back, transactions explicit in the code.
-DB migrations: Kysely migrator,
- Http framework: fastify (for both APIs): fast, good typescript support, easy openApi spec generation
- Validation: TypeBox - native JSON schema works well with fastify builtin validator
- Test runner: Vitest - monorepo support, typescript support with no extra config, fast
- Integration test: Testcontainers - clean state for each run (same behaviour locally and in CI),
- Monorepo: pnpm workspaces
- Linter: oxlint - fast
- Formatter: oxfmt - fast
- Logging: pino - built into fastify
- Property-based tests: fast-check - domain only
- Migrations: Kysely Migrator - raw SQL in `sql` template, no extra tool
- DB types: Kysely interface written by hand (codegen needs running DB) - risk of drift covered by integration tests
- IDs: UUIDv7 - generated in upstream app, time-ordered (better B-tree inserts)
- Config: env vars validated with TypeBox at startup (fail fast), defaults only in `compose.yml`
- CI: GitHub Actions - install, build, typecheck, oxlint, format check, tests (with Testcontainers), docker images build

### Alternatives considered
- Prisma/TypeORM - ORM models leak into domain, weak control over SQL
- Drizzle - schema generated from TS, I wanted SQL as source of truth
- Express - weak types, no builtin validation; NestJS - framework dictates architecture
- Zod - needs adapter for fastify, conversion to JSON schema can lose details
- Jest - needs ts-jest/babel, weak ESM
- ESLint - slower; Biome - no type-aware rules
- GraphQL - harder http caching, our queries are few and known


## Api
- REST with JSON for both API apps 
    - allows easy http caching (ETag, Cache-Control)
    - tools for optimistic locking: If-Match with ETag
### Upstream endpoints
#### `POST /events`
- Creates an event.
- Body: sport, homeCompetitorId, awayCompetitorId, competitionId?, startTime, venue?
- Returns: `201`, event DTO, Etag (version)
- Errors: 409 DUPLICATE_EVENT, 422 SAME_COMPETITORS, UNKNOWN_REFERECE

#### `GET /events`
- Lists events (mostly for operators and testing), reads from primary, no cache.
- Query: sport, status, from, to, order, limit, cursor
- Returns: `200`, page of events
- Errors: 400 VALIDATION_ERROR

#### `GET /events/{id}`
- Reads event from primary - client gets current version (ETag) before a command.
- Returns: `200`, event DTO, ETag
- Errors: 404 EVENT_NOT_FOUND

#### `POST /events/{id}/incidents`
- Adds incident (event_started, points_scored, period_started, period_ended, event_ended).
- Headers: `If-Match` (required)
- Body: discriminated union by `type`, e.g. `{ "type": "points_scored", "occurredAt": "...", "competitorId": "...", "points": 1 }`
- Returns: `201`, new event DTO, new ETag
- Errors: 404, 412 VERSION_MISMATCH, 428 PRECONDITION_REQUIRED, 422 domain errors (INVALID_TRANSITION, PERIOD_MISMATCH, INVALID_POINTS, PERIOD_NOT_COMPLETE, EVENT_NOT_COMPLETE, COMPETITOR_NOT_IN_EVENT)

#### `POST /events/{id}/reschedule`
- Changes startTime and/or venue, only while `scheduled`. Command not PATCH - name shows intent.
- Headers: `If-Match` (required)
- Body: startTime?, venue? (missing = no change, null = remove venue)
- Returns: `200`, new event DTO, new ETag
- Errors: 404, 412, 428, 409 DUPLICATE_EVENT, 422 RESCHEDULE_NOT_ALLOWED

### Downstream endpoints
#### `GET /events/{id}`
- Reads single event, Redis cache then read replica.
- Headers: `If-None-Match` (optional) - same version returns `304` with no body
- Returns: `200`, event DTO, ETag
- Errors: 404 EVENT_NOT_FOUND, 429 RATE_LIMITED

#### `GET /events`
- Lists events for consumers, read replica, not cached.
- Query: sport, status, from, to, competitorId, competitionId, order, limit, cursor
- Returns: `200`, page of events
- Errors: 400 VALIDATION_ERROR, 429 RATE_LIMITED

### Common
- Pagination: cursor  on `(start_time, id)`, opaque cursor, limit default 20 / max 100, no total count. No OFFSET - deep pages get slow and inserts cause duplicates/missing items.
- Errors: RFC 9457 Problem Details + own stable `code`. `UNKNOWN_REFERENCE` has `field`.
- 422 for domain rule violations, 409 only for duplicate event, 412/428 for versions.
- 500/503 - no internal details, full error in log with request id.
- Health: `/health/live` (process), `/health/ready` (DB only - Redis down must not stop traffic). Graceful shutdown on SIGTERM.
- OpenAPI + Swagger UI generated from TypeBox schemas.

## Domain
- **Event** - one scheduled match. **Incident** - something that happens during an event (word "incident" to avoid clash with "event"). **Competitor** - team or (in future) a person.
- Sports: football, ice hockey (from assignement pdf), volleyball (my addition). Same incident types for all, differences in a rules object per sport.
- One aggregate: `Event` (incidents are part of it). Aggregate boundary = transaction boundary.
- DDD light: value objects (branded types + smart constructors), discriminated union by status, pure functions for transitions. No classes, no mutation, no I/O.
- No strategic DDD / heavy layering - too much weight for this size.
- Domain package has no dependencies (no Kysely, no fastify, no uuid).
- Downstream doesn't use domain at all - plain query layer.

### Model
- **Event** (aggregate root) - sport, start time (UTC), optional venue, status, current score, version.
    - 2 competitors (home, away) - must be different, must be in event's sport
    - 0..1 competition - null for friendly events, must be in event's sport
    - 0..n periods - number, kind, score per period. Period 1 created by event_started.
    - 0..n incidents - append-only, ordered by sequence, each changes event state
- **Event status** - union of 3 shapes:
    - ScheduledEvent - no score, no periods, can be rescheduled
    - LiveEvent - score, periods, current period + kind + phase (playing/break)
    - FinishedEvent - final score, periods, nothing can change
- **Incident** - union by type: event_started, points_scored (competitorId, points), period_started / period_ended (period, kind), event_ended.
- **Sport rules** - one object per sport: regular periods, overtime/shootout allowed, period end condition (volleyball), how event score is calculated.
- **Dictionaries** (outside aggregate, read only): Sport (text code), Competitor, Competition - each competitor and competition belongs to one sport.
- **Value objects**: EventId, CompetitorId, CompetitionId, Score, Period, StartTime, Version - branded types, created only by smart constructors that check invariants (e.g. score >= 0, period >= 1, start time with offset).
- Commands on aggregate: create, applyIncident, reschedule. All are pure functions returning `Result<Event, DomainError>`.

### Lifecycle
- event_started: scheduled -> live, period 1, phase playing
- period_started: live + phase break -> phase playing
- points_scored: live + phase playing -> score changes
- period_ended: live + phase playing -> phase break
- event_ended: live + phase break -> finished

- Nothing accepted after `finished`.
- Status: only scheduled / live / finished (in future: postponed, cancelled, abandoned).
- Period kinds: regular, overtime (football "extra time"), shootout.

### Score
- Football, ice hockey: points_scored adds to event and period score.
- Ice hockey shootout: shootout score kept in shootout period, winner gets +1 in final score.
- Football shootout: not in score, shown separately ("1:1 (4:3 pen.)").
- Volleyball: points only in period (set) score, event score = sets won. Best of 5, sets to 25 (5th to 15), lead by 2, no draw.
- Draw: no draw rule per sport (in football it depends on competition) - overtime/shootout allowed only when score is a draw, operator decides.

### How types enforce correctness
- Status union - period data exists only on `LiveEvent`, so code can't read current period of a scheduled event. Transitions take exact member: `startEvent(event: ScheduledEvent): LiveEvent` - passing finished event doesn't compile.
- Branded IDs - `CompetitorId` can't be passed where `EventId` is expected, even though both are strings.
- Smart constructors - the only way to get a `Score` or `Period` value is through a function that checks it, so invalid values can't exist inside the domain.
- `Result<Event, DomainError>` - business errors are part of function signature, caller has to handle them, no hidden throws.
- `DomainError` and `Incident` are unions - exhaustive `switch` with `never` check. New incident type or error code = compile error in every place that doesn't handle it (state machine, HTTP mapping).
- Incident body as discriminated union - TypeBox schema and TS type come from one definition, payload shape always matches `type`.
- `exactOptionalPropertyTypes` - reschedule body: missing venue (no change) vs `null` (remove) are different types.
- `noUncheckedIndexedAccess` - `periods[0]` is `Period | undefined`, empty periods of scheduled event are handled.
- Type tests - invalid calls checked with `expectTypeOf`, so type guarantees don't silently disappear.

### Trade-offs
- **Home/away instead of list of competitors** - simple constraints (`home <> away`, natural key), matches all 3 sports and industry convention. Cost: individual sports / races need `event_competitors` table later.
- **Same incident types + rules per sport instead of incident types per sport** - one state machine, new sport = new rules object. Cost: sport-specific incidents (cards, penalties) need new union members.
- **Score stored on `events` and `event_periods` (projection) instead of calculating from incidents on read** - fast reads, simple queries. Cost: has to be updated in the same transaction as incident.
- **Flat periods instead of hierarchy** - fits football, hockey, volleyball. Cost: tennis (sets/games/points) needs sport-specific score type.
- **No draw rule** - rules don't need to know competition type. Cost: domain can't stop overtime in a league match, operator decides.
- **event_started also starts period 1** - no extra "before first period" state. Cost: period 1 is created differently than next periods.
- **Only 3 statuses** - simpler state machine. Cost: postponed/cancelled/abandoned not supported.
- **Optimistic locking per event** - no locks, conflicts visible to client (412). Cost: two operators can't add incidents to one event at the same time.
- **Functional core instead of classes** - easy to test (property-based), no mutation. Cost: less familiar for people used to OOP DDD.

## Database
- `sports` (text code, no join needed), `competitors`, `competitions` (no seasons, optional on event) - dictionaries, seeded, no API.
- `events` - current state (score, current period, phase, version), `event_periods` - score per period, `incidents` - append-only log with `sequence`.
- Score on `events` and `event_periods` are projections of incidents, updated in the same transaction.
- Constraints: composite FKs (competitor/competition must be in event's sport), CHECKs for status/phase/period kind, `home <> away`, natural key `UNIQUE (sport, home_competitor_id, away_competitor_id, start_time)`.
- text + CHECK instead of Postgres ENUM - easier migrations.
- Indexes: `(start_time, id)`, `(sport, start_time, id)`, `(sport, status, start_time, id)`, partial on live, home/away competitor, partial on competition. Competitor filter = UNION ALL of two index scans.
- Optimistic locking with integer `version` (not updated_at - JS Date loses microseconds).
- Migrations run by separate `migrate` service, APIs don't need schema change rights.

## Caching & throttling (downstream)
- Redis cache for single event only, value = response DTO, TTL by status: live 2s, scheduled 30s, finished hours.
- No invalidation - TTL limits staleness. Lists not cached.
- Single-flight per instance - concurrent misses share one DB query (protects against cache stampede).
- HTTP caching on top: ETag + Cache-Control.
- Rate limit: `@fastify/rate-limit` with Redis store, per client IP.
- Redis down: cache bypassed, rate limiter fails open.

## Testing
1. domain unit tests - table-driven per sport
2. property-based tests - invariants over random incident sequences
3. type tests - invalid transitions don't compile
4. repository integration tests (Testcontainers) - mapping round trip, constraints, pg error translation
5. API tests - status codes, Problem Details, If-Match/If-None-Match, pagination, contract against schemas
6. concurrency & failure mode - parallel incidents (one 201, one 412), Redis down, single-flight

- Most tests in 1-3 - fast, no infrastructure. New sport = new rules + new test table + new generators, layers 4-6 unchanged.

## Behavior under load and failure modes
- reads scale out: downstream instances are stateless, read from replicas, shared Redis cache + rate limit counter
- HTTP caching: `ETag` + `If-None-Match` -> `304` with no body
- lists: keyset pagination - every page costs the same, no `COUNT(*)`, indexes match the filters
- writes: optimistic locking with `version` - no row locks held between requests; conflicts are `412` for the client, two parallel writes -> exactly one wins
- Redis down: cache bypassed, rate limiter fails open, readiness stays OK
- database down: `503` with `Retry-After`, readiness `503`, liveness still `200`. Lost idle connection doesn't crash the process
- graceful shutdown on `SIGTERM`

## Assumptions & limitations
- Two competitors per event (home/away). Individual sports would need `event_competitors` table with qualifier.
- One operator at a time per event - concurrent incidents get 412.
- Locally one Postgres for both APIs - replica lag only in production.
- Times stored in UTC, no venue timezone.
- No auth.
- Rate limiter fails open: while Redis is down (and for a moment after an instance starts, before Redis connects) requests are not counted.
- Cache has no invalidation: a reader can see data up to the TTL old (live 2s, scheduled 30s, finished 1h).
- Single flight request coalescing works only per instance

## With more time
- Outbox + relay + Redis Streams - for SSE (or websockets) live push in downstream API.
- Incident timeline endpoint, API for competitors/competitions, seasons, players.
- Integrations (`external_id` + `source`), metadata (`jsonb`) - both non-breaking migrations.
- Tennis-like hierarchical scoring.
- More incident types, more rules for different games.
- Competition phases with additional rules (for example group phase and knockout phase in football championships).



