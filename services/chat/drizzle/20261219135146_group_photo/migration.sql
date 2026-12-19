ALTER TABLE "chat"."conversations" ADD COLUMN "avatar_url" text;--> statement-breakpoint
ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_kind_valid", ADD CONSTRAINT "messages_kind_valid" CHECK ("kind" IN ('text', 'member_added', 'member_removed', 'member_left', 'title_changed', 'group_created', 'admin_changed', 'admin_dismissed', 'message_pinned', 'photo_changed'));--> statement-breakpoint
ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_kind_shape", ADD CONSTRAINT "messages_kind_shape" CHECK (CASE "kind"
        WHEN 'text' THEN char_length("body") BETWEEN 1 AND 1000 AND "user_ids" IS NULL
        WHEN 'title_changed' THEN char_length("body") BETWEEN 1 AND 64 AND "user_ids" IS NULL
        WHEN 'group_created' THEN char_length("body") BETWEEN 1 AND 64 AND "user_ids" IS NULL
        WHEN 'member_left' THEN "body" = '' AND "user_ids" IS NULL
        WHEN 'photo_changed' THEN "body" IN ('', 'removed') AND "user_ids" IS NULL
        WHEN 'message_pinned' THEN "body" = '' AND "user_ids" IS NULL AND "reply_to_id" IS NOT NULL
        ELSE "body" = '' AND cardinality("user_ids") >= 1
      END);