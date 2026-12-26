-- Runs once at startup on a fresh in-memory database. Every table starts with id, created_at, updated_at.

CREATE TABLE users (
  id           UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider_id  TEXT NOT NULL UNIQUE
);

CREATE TABLE accounts (
  id           UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider_id  TEXT NOT NULL UNIQUE,
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type         TEXT NOT NULL,
  currency     TEXT NOT NULL CHECK (char_length(currency) = 3)
);
CREATE INDEX idx_accounts_user ON accounts (user_id);

CREATE TABLE merchant_categories (
  id              UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  category_group  TEXT NOT NULL
);
CREATE INDEX idx_merchant_categories_group_code ON merchant_categories (category_group, code);

CREATE TABLE transactions (
  id                    UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider_id           TEXT NOT NULL UNIQUE,
  account_id            UUID NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  merchant_category_id  UUID NOT NULL REFERENCES merchant_categories (id),
  transaction_date      DATE NOT NULL,
  amount_cents          BIGINT NOT NULL,
  currency              TEXT NOT NULL CHECK (char_length(currency) = 3),
  merchant_name         TEXT,
  description           TEXT
);
CREATE INDEX idx_transactions_account_date ON transactions (account_id, transaction_date)
  INCLUDE (amount_cents, merchant_category_id, provider_id);

-- One row per completed sync; a failed sync writes nothing.
CREATE TABLE sync_logs (
  id                           UUID PRIMARY KEY DEFAULT uuidv7(),
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id                      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  from_date                    DATE NOT NULL,
  to_date                      DATE NOT NULL,
  account_count                INT NOT NULL CHECK (account_count >= 0),
  new_transaction_count        INT NOT NULL CHECK (new_transaction_count >= 0),
  duplicate_transaction_count  INT NOT NULL CHECK (duplicate_transaction_count >= 0),
  CHECK (from_date <= to_date)
);
CREATE INDEX idx_sync_logs_user_dates ON sync_logs (user_id, from_date, to_date);
