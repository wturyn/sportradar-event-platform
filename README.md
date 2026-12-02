

## Decisions
### Technical
- Node.js - active LST - 26
- TypeScript
- Postgres (personal preference),
- fastify - better typescript support than express, builtin validation, smaller and leaner than nestjs
- TypeBox for schema validation: native json schema works better than zod with fastify
- tests: vitest (fast, monorepo support)
- integration test: testcontainers
- linter: ox - very fast
- logging: pino (builtin into fastify)
- config: envs + validation on startup with TypeBox
- query layer (no orm): kysely -  type safe query builder - pros: fast, clearly visible seperation between domain and persistency. Transaction are explicit in code. Cons: requires interfaces to be created manually
- docker compose for easy local setup
- migrations: kysely migrator - bacause we use kysely
- pnpm for monorepo
- structure:
    - monorepo with two apps and shared packages:
        - apps:
            - upstream api
            - downstream api
        - packages:
            - TODO
- upstream api and downstream api share database, but in high traffic environment upstream writes to primary and downstream api instances read from read replicas
- database migrations
- no streaming but add outbox table in upstream (for future relay implementation)
- dictionaries: sports, teams, competitions (add them in fixtures or directly in migrations)
- optimistic locking (with version)
- score kept in both events and incidents table
- http caching in downstream

### Functional
- 
- supported sports: ice hockey, football (soccer)
- supported event statuses: scheduled, live and finished
- 
- supported event incidents - (Incidents: things that happen during an event. The word 'incident' prevents a clash with 'event'. Same indcidents in both sports):
    - event_started
    - points_scored
    - points_cancelled
    - period_started
    - period_ended
    - break_started
    - break_ended
    - event_ended