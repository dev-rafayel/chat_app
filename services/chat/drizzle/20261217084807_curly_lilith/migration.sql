CREATE TABLE "chat"."blocks" (
	"user_id" uuid,
	"blocked_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocks_pkey" PRIMARY KEY("user_id","blocked_user_id"),
	CONSTRAINT "blocks_not_self" CHECK ("user_id" <> "blocked_user_id")
);
