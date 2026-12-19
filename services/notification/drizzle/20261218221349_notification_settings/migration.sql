CREATE TABLE "notifications"."notification_settings" (
	"user_id" uuid PRIMARY KEY,
	"direct_messages" boolean DEFAULT true NOT NULL,
	"direct_reactions" boolean DEFAULT true NOT NULL,
	"group_messages" boolean DEFAULT true NOT NULL,
	"group_reactions" boolean DEFAULT true NOT NULL,
	"group_mentions" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
