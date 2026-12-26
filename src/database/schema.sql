-- Runs once at startup on a fresh in-memory database. Every table starts with id, created_at, updated_at.

CREATE TABLE users (
  id           UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider_id  TEXT NOT NULL UNIQUE
);
