CREATE TABLE "chat"."message_reactions" (
	"message_id" text,
	"user_id" uuid,
	"emoji" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_reactions_pkey" PRIMARY KEY("message_id","user_id"),
	CONSTRAINT "message_reactions_emoji_length" CHECK (char_length("emoji") BETWEEN 1 AND 32)
);
--> statement-breakpoint
ALTER TABLE "chat"."message_reactions" ADD CONSTRAINT "message_reactions_message_id_messages_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat"."messages"("id") ON DELETE CASCADE;