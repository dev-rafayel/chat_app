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

CREATE TABLE
  chat.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    user_a_id UUID NOT NULL,
    user_b_id UUID NOT NULL,
    created_at timestamptz NOT NULL DEFAULT NOW(),
    last_message_at timestamptz,
    CHECK (user_a_id < user_b_id),
    UNIQUE (user_a_id, user_b_id) -- only one chat per pair of people
  );

CREATE TABLE
  chat.conversation_participants (
    conversation_id UUID NOT NULL REFERENCES chat.conversations (id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    last_read_message_id TEXT,
    PRIMARY KEY (conversation_id, user_id)
  );

-- "my chats" for the sidebar
CREATE INDEX conversation_participants_user_idx ON chat.conversation_participants (user_id);

CREATE TABLE
  chat.messages (
    id TEXT PRIMARY KEY CHECK (CHAR_LENGTH(id) = 26),
    conversation_id UUID NOT NULL REFERENCES chat.conversations (id) ON DELETE CASCADE,
    author_id UUID NOT NULL,
    body TEXT NOT NULL CHECK (CHAR_LENGTH(body) BETWEEN 1 AND 4000),
    client_msg_id UUID NOT NULL,
    created_at timestamptz NOT NULL DEFAULT NOW(),
    edited_at timestamptz,
    deleted_at timestamptz, -- soft delete
    UNIQUE (author_id, client_msg_id) -- no duplicates on retry
  );

-- load a chat's messages, newest first
CREATE INDEX messages_conversation_idx ON chat.messages (conversation_id, id DESC);

CREATE TABLE
  notifications.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id UUID NOT NULL,
    TYPE TEXT NOT NULL CHECK (
      TYPE IN ('dm_received')
    ),
    actor_id UUID NOT NULL,
    conversation_id UUID NOT NULL,
    message_id TEXT NOT NULL,
    preview TEXT NOT NULL,
    created_at timestamptz NOT NULL DEFAULT NOW(),
    read_at timestamptz
  );

-- activity feed, newest first
CREATE INDEX notifications_user_created_idx ON notifications.notifications (user_id, created_at DESC);

-- unread badge count
CREATE INDEX notifications_user_unread_idx ON notifications.notifications (user_id)
WHERE
  read_at IS NULL;

-- remove the notification when its message is deleted
CREATE INDEX notifications_message_idx ON notifications.notifications (message_id);

COMMIT;