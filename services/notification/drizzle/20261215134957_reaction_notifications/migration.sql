DROP INDEX "notifications"."notifications_message_user_unique";--> statement-breakpoint
ALTER TABLE "notifications"."notifications" ADD COLUMN "emoji" text;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_message_user_type_unique" ON "notifications"."notifications" ("message_id","user_id","type");--> statement-breakpoint
ALTER TABLE "notifications"."notifications" ADD CONSTRAINT "notifications_emoji_matches_type" CHECK (("type" = 'reaction') = ("emoji" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "notifications"."notifications" DROP CONSTRAINT "notifications_type_valid", ADD CONSTRAINT "notifications_type_valid" CHECK ("type" IN ('dm_received', 'reaction'));