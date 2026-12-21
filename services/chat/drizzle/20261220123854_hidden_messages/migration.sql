CREATE TABLE "chat"."hidden_messages" (
	"message_id" text,
	"user_id" uuid,
	"hidden_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hidden_messages_pkey" PRIMARY KEY("message_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "chat"."hidden_messages" ADD CONSTRAINT "hidden_messages_message_id_messages_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat"."messages"("id") ON DELETE CASCADE;