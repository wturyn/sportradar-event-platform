

# Sports Event Platform
Backend for managing scheduled sports events (football, ice hockey, volleyball) and exposing them to downstream consumers (web, mobile, internal services).

- **upstream-api** - write side: create events, add incidents (goals, periods...), reschedule. Used by operators/integrations.
- **downstream-api** - read side: single event + filtered lists for consumers. Cached, rate limited.
- Both share one Postgres (primary for upstream, read replica for downstream in production).

```
operators --> upstream-api --> Postgres primary
                                    │ replication
consumers --> downstream-api ──▶ read replica
                   │
                 Redis (cache + rate limit)
```

## Setup
- Requirements: Docker, Node.js v26 (`.nvmrc`), pnpm
- `docker compose up` - starts Postgres, Redis, runs `migrate` + `seed`, starts both APIs (defaults in `compose.yml`, no `.env` needed)
- Swagger UI: TODO (ports)
- Tests: `pnpm test` (needs Docker for Testcontainers)
- TODO: exact commands after implementation

# Decisions
## Architecture
- Upstream API and downstream API are seperate apps. No GUI.
- Both use the same database but seperately defined connection urls in `compose.yml` to signify that upstream api should use primary database and downstream should use read replica.
- Downstream API uses redis for caching and throttling.
- Monorepo with both apps + packages: domain, schemas and db
## Tooling
- Node.js v26 - current active LTS + .nvmrc + engines in package.json + dockerfile base image
- Typescript
    - `strict: true` plus
    - `noUncheckedIndexAccess`
    - `exactOptionalPropertyTypes`
    - `verbatimModuleSyntax` + esm
    - `noImplicitOverride`
    - `noFallthroughCasesInSwitch`
    - build with `tsc` for production, `tsx watch` for development
- DB: Postgres v19 - personal preference, also builtin UUIDv7
- Query Layer (no orm): Kysely - type-safe query builder, explicit mappers to convert rows to domain types and back, transactions explicit in the code.
- Http framework: fastify (for both APIs): fast, good typescript support, easy openApi spec generation
- Validation: TypeBox - native JSON schema works well with fastify builtin validator
- Test runner: Vitest - monorepo support, typescript support with no extra config, fast
- Integration test: Testcontainers - clean state for each run (same behaviour locally and in CI),
- Monorepo: pnp workspaces
- Linter: oxlint - fast
- Formatter: oxfmt - fast
- Logging: pino - built into fastify
- Property-based tests: fast-check - domain only
- Migrations: Kysely Migrator - raw SQL in `sql` template, no extra tool
- DB types: Kysely interface written by hand (codegen needs running DB) - risk of drift covered by integration tests
- IDs: UUIDv7 - generated in upstream app, time-ordered (better B-tree inserts)
- Config: env vars validated with TypeBox at startup (fail fast), defaults only in `compose.yml`
- CI: GitHub Actions - install, typecheck, oxlint, format check, tests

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
    - Creates and event.
    - Body: sport, homeCompetitorId, awayCompetitorId, startTime, venue
    - Returns: `201`, event DTO, Etag (version)
    - Errors: 409 DUPLICATE_EVENT, 422 SAME_COMPETITORS, UNKNOWN_REFERECE, SPORT_MISMATCH
    - 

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
- Sports: football, ice hockey, volleyball. Same incident types for all, differences in a rules object per sport.
- One aggregate: `Event` (incidents are part of it). Aggregate boundary = transaction boundary.
- DDD light: value objects (branded types + smart constructors), discriminated union by status, pure functions for transitions. No classes, no mutation, no I/O.
- No strategic DDD / heavy layering - too much weight for this size.
- Domain package has no dependencies (no Kysely, no fastify, no uuid).
- Downstream doesn't use domain at all - plain query layer.

### Lifecycle
- event_started: scheduled → live, period 1, phase playing
- period_started: live + phase break → phase playing
- points_scored: live + phase playing → score changes
- period_ended: live + phase playing → phase break
- event_ended: live + phase break → finished

- Nothing accepted after `finished`.
- Status: only scheduled / live / finished (postponed, cancelled, abandoned - future).
- Period kinds: regular, overtime (football "extra time"), shootout.

### Score
- Football, ice hockey: points_scored adds to event and period score.
- Ice hockey shootout: shootout score kept in shootout period, winner gets +1 in final score.
- Football shootout: not in score, shown separately ("1:1 (4:3 pen.)").
- Volleyball: points only in period (set) score, event score = sets won. Best of 5, sets to 25 (5th to 15), lead by 2, no draw.
- Draw: no draw rule per sport (in football it depends on competition) - overtime/shootout allowed only when score is a draw, operator decides.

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

## Assumptions & limitations
- Two competitors per event (home/away). Individual sports would need `event_competitors` table with qualifier.
- One operator at a time per event - concurrent incidents get 412.
- Locally one Postgres for both APIs - replica lag only in production.
- Times stored in UTC, no venue timezone.
- No auth.
- No score corrections (disallowed goals).

## With more time
- Outbox + relay + Redis Streams - downstream cache updated by messages (with version guard) instead of TTL, SSE live push.
- Stale-while-revalidate, in-process L1 cache for hot keys.
- Postponed/cancelled/abandoned status, score corrections (`points_cancelled`).
- Incident timeline endpoint, API for competitors/competitions, seasons, players.
- Integrations (`external_id` + `source`), metadata (`jsonb`) - both non-breaking migrations.
- Tennis-like hierarchical scoring.

- "POST /events" - create an event, 201, returns body with `id`
- "GET /events" - list events (for testing mostly)
- "GET /events/{id}" - read event from primary


