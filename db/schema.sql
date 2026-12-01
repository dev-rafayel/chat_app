BEGIN;

CREATE SCHEMA auth;

CREATE SCHEMA chat;

CREATE SCHEMA notifications;

-- user table
CREATE TABLE
  auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    username TEXT NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,32}$'),
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    display_name TEXT NOT NULL CHECK (CHAR_LENGTH(display_name) BETWEEN 1 AND 64),
    created_at timestamptz NOT NULL DEFAULT NOW(),
    updated_at timestamptz NOT NULL DEFAULT NOW(),
    deleted_at timestamptz
  );

-- sb new can create account with the same name in case of deleted account
CREATE UNIQUE INDEX users_username_lower_idx ON auth.users (LOWER(username))
WHERE
  deleted_at IS NULL;

CREATE TABLE
  auth.refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT NOW()
  );

CREATE INDEX refresh_tokens_user_idx ON auth.refresh_tokens (user_id);

COMMIT;