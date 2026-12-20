CREATE TABLE "chat"."user_settings" (
	"user_id" uuid PRIMARY KEY,
	"group_add" text DEFAULT 'everyone' NOT NULL,
	CONSTRAINT "user_settings_group_add_valid" CHECK ("group_add" IN ('everyone', 'contacts', 'nobody'))
);
--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD COLUMN "only_admins_send" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD COLUMN "only_admins_add" boolean DEFAULT true NOT NULL;