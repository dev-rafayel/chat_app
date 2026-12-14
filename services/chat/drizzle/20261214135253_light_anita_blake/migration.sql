CREATE TABLE "chat"."favorites" (
	"user_id" uuid,
	"favorite_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_pkey" PRIMARY KEY("user_id","favorite_user_id"),
	CONSTRAINT "favorites_not_self" CHECK ("user_id" <> "favorite_user_id")
);
