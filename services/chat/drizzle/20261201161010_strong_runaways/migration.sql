CREATE SCHEMA "chat";
--> statement-breakpoint
CREATE TABLE "chat"."conversation_participants" (
	"conversation_id" uuid,
	"user_id" uuid,
	"last_read_message_id" text,
	CONSTRAINT "conversation_participants_pkey" PRIMARY KEY("conversation_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "chat"."conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_a_id" uuid NOT NULL,
	"user_b_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_message_at" timestamp with time zone,
	CONSTRAINT "conversations_pair_unique" UNIQUE("user_a_id","user_b_id"),
	CONSTRAINT "conversations_user_order" CHECK ("user_a_id" < "user_b_id")
);
--> statement-breakpoint
CREATE TABLE "chat"."messages" (
	"id" text PRIMARY KEY,
	"conversation_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"body" text NOT NULL,
	"client_msg_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "messages_author_client_msg_unique" UNIQUE("author_id","client_msg_id"),
	CONSTRAINT "messages_id_ulid_length" CHECK (char_length("id") = 26),
	CONSTRAINT "messages_body_length" CHECK (char_length("body") BETWEEN 1 AND 1000)
);
--> statement-breakpoint
CREATE INDEX "conversation_participants_user_idx" ON "chat"."conversation_participants" ("user_id");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "chat"."messages" ("conversation_id","id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "chat"."conversation_participants" ADD CONSTRAINT "conversation_participants_conversation_id_conversations_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat"."conversations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chat"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat"."conversations"("id") ON DELETE CASCADE;