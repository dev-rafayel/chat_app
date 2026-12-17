ALTER TABLE "chat"."messages" DROP CONSTRAINT "messages_body_length";--> statement-breakpoint
ALTER TABLE "chat"."messages" ADD COLUMN "kind" text DEFAULT 'text' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."messages" ADD COLUMN "user_ids" uuid[];--> statement-breakpoint
ALTER TABLE "chat"."messages" ADD CONSTRAINT "messages_kind_valid" CHECK ("kind" IN ('text', 'member_added'));--> statement-breakpoint
ALTER TABLE "chat"."messages" ADD CONSTRAINT "messages_kind_shape" CHECK (("kind" = 'text' AND char_length("body") BETWEEN 1 AND 1000 AND "user_ids" IS NULL)
        OR ("kind" = 'member_added' AND "body" = '' AND cardinality("user_ids") >= 1));