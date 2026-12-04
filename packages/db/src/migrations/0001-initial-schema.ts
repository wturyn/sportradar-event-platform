import { sql, type Kysely } from "kysely";
import type { Migration } from "kysely/migration";

const up = async (db: Kysely<unknown>): Promise<void> => {
  await sql`
    CREATE TABLE sports (
      code text PRIMARY KEY,
      name text NOT NULL
    )
  `.execute(db);

  await sql`
    INSERT INTO sports (code, name) VALUES
      ('football', 'Football'),
      ('ice_hockey', 'Ice hockey'),
      ('volleyball', 'Volleyball')
  `.execute(db);

  await sql`
    CREATE TABLE competitors (
      id uuid PRIMARY KEY DEFAULT uuidv7(),
      sport text NOT NULL REFERENCES sports (code),
      name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
      CONSTRAINT competitors_sport_name_key UNIQUE (sport, name),
      CONSTRAINT competitors_id_sport_key UNIQUE (id, sport)
    )
  `.execute(db);

  await sql`
    CREATE TABLE competitions (
      id uuid PRIMARY KEY DEFAULT uuidv7(),
      sport text NOT NULL REFERENCES sports (code),
      name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
      CONSTRAINT competitions_sport_name_key UNIQUE (sport, name),
      CONSTRAINT competitions_id_sport_key UNIQUE (id, sport)
    )
  `.execute(db);

  await sql`
    CREATE TABLE events (
      id uuid PRIMARY KEY DEFAULT uuidv7(),
      sport text NOT NULL REFERENCES sports (code),
      home_competitor_id uuid NOT NULL,
      away_competitor_id uuid NOT NULL,
      competition_id uuid,
      start_time timestamptz NOT NULL,
      venue text CHECK (length(venue) BETWEEN 1 AND 200),
      status text NOT NULL CHECK (status IN ('scheduled', 'live', 'finished')),
      home_score integer NOT NULL DEFAULT 0 CHECK (home_score >= 0),
      away_score integer NOT NULL DEFAULT 0 CHECK (away_score >= 0),
      current_period integer CHECK (current_period >= 1),
      current_period_kind text CHECK (current_period_kind IN ('regular', 'overtime', 'shootout')),
      phase text CHECK (phase IN ('playing', 'break')),
      version integer NOT NULL CHECK (version >= 1),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT events_home_competitor_fk
        FOREIGN KEY (home_competitor_id, sport) REFERENCES competitors (id, sport),
      CONSTRAINT events_away_competitor_fk
        FOREIGN KEY (away_competitor_id, sport) REFERENCES competitors (id, sport),
      CONSTRAINT events_competition_fk
        FOREIGN KEY (competition_id, sport) REFERENCES competitions (id, sport),
      CONSTRAINT events_different_competitors_check
        CHECK (home_competitor_id <> away_competitor_id),
      CONSTRAINT events_natural_key
        UNIQUE (sport, home_competitor_id, away_competitor_id, start_time),
      CONSTRAINT events_state_check CHECK (
        CASE status
          WHEN 'scheduled' THEN
            current_period IS NULL AND current_period_kind IS NULL AND phase IS NULL
            AND home_score = 0 AND away_score = 0
          WHEN 'live' THEN
            current_period IS NOT NULL AND current_period_kind IS NOT NULL AND phase IS NOT NULL
          ELSE
            current_period IS NOT NULL AND current_period_kind IS NOT NULL AND phase IS NULL
        END
      )
    )
  `.execute(db);

  await sql`
    CREATE TABLE event_periods (
      event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
      period integer NOT NULL CHECK (period >= 1),
      period_kind text NOT NULL CHECK (period_kind IN ('regular', 'overtime', 'shootout')),
      home_score integer NOT NULL DEFAULT 0 CHECK (home_score >= 0),
      away_score integer NOT NULL DEFAULT 0 CHECK (away_score >= 0),
      PRIMARY KEY (event_id, period)
    )
  `.execute(db);

  await sql`
    CREATE TABLE incidents (
      id uuid PRIMARY KEY DEFAULT uuidv7(),
      event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
      sequence integer NOT NULL CHECK (sequence >= 1),
      type text NOT NULL CHECK (
        type IN ('event_started', 'points_scored', 'period_started', 'period_ended', 'event_ended')
      ),
      payload jsonb NOT NULL,
      occurred_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT incidents_event_sequence_key UNIQUE (event_id, sequence)
    )
  `.execute(db);

  await sql`CREATE INDEX events_start_time_idx ON events (start_time, id)`.execute(db);
  await sql`CREATE INDEX events_sport_idx ON events (sport, start_time, id)`.execute(db);
  await sql`
    CREATE INDEX events_sport_status_idx ON events (sport, status, start_time, id)
  `.execute(db);
  await sql`
    CREATE INDEX events_live_idx ON events (start_time, id) WHERE status = 'live'
  `.execute(db);
  await sql`
    CREATE INDEX events_home_competitor_idx ON events (home_competitor_id, start_time, id)
  `.execute(db);
  await sql`
    CREATE INDEX events_away_competitor_idx ON events (away_competitor_id, start_time, id)
  `.execute(db);
  await sql`
    CREATE INDEX events_competition_idx ON events (competition_id, start_time, id)
    WHERE competition_id IS NOT NULL
  `.execute(db);
};

const down = async (db: Kysely<unknown>): Promise<void> => {
  await sql`DROP TABLE incidents`.execute(db);
  await sql`DROP TABLE event_periods`.execute(db);
  await sql`DROP TABLE events`.execute(db);
  await sql`DROP TABLE competitions`.execute(db);
  await sql`DROP TABLE competitors`.execute(db);
  await sql`DROP TABLE sports`.execute(db);
};

export const initialSchema: Migration = { up, down };
