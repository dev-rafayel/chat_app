CREATE TABLE "chat"."pinned_messages" (
	"message_id" text PRIMARY KEY,
	"conversation_id" uuid NOT NULL,
	"pinned_by" uuid NOT NULL,
	"pinned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pinned_messages_conversation_idx" ON "chat"."pinned_messages" ("conversation_id","pinned_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "chat"."pinned_messages" ADD CONSTRAINT "pinned_messages_message_id_messages_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat"."messages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chat"."pinned_messages" ADD CONSTRAINT "pinned_messages_conversation_id_conversations_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat"."conversations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_kind_valid", ADD CONSTRAINT "messages_kind_valid" CHECK ("kind" IN ('text', 'member_added', 'member_removed', 'member_left', 'title_changed', 'group_created', 'admin_changed', 'admin_dismissed', 'message_pinned'));--> statement-breakpoint
ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_kind_shape", ADD CONSTRAINT "messages_kind_shape" CHECK (CASE "kind"
        WHEN 'text' THEN char_length("body") BETWEEN 1 AND 1000 AND "user_ids" IS NULL
        WHEN 'title_changed' THEN char_length("body") BETWEEN 1 AND 64 AND "user_ids" IS NULL
        WHEN 'group_created' THEN char_length("body") BETWEEN 1 AND 64 AND "user_ids" IS NULL
        WHEN 'member_left' THEN "body" = '' AND "user_ids" IS NULL
        WHEN 'message_pinned' THEN "body" = '' AND "user_ids" IS NULL AND "reply_to_id" IS NOT NULL
        ELSE "body" = '' AND cardinality("user_ids") >= 1
      END);--> statement-breakpoint
ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_reply_text_only", ADD CONSTRAINT "messages_reply_text_only" CHECK ("reply_to_id" IS NULL OR "kind" IN ('text', 'message_pinned'));