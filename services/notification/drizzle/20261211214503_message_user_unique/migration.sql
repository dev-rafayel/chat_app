DROP INDEX "notifications"."notifications_message_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_message_user_unique" ON "notifications"."notifications" ("message_id","user_id");