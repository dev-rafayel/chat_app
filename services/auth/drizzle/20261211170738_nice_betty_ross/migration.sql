CREATE TABLE "auth"."email_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "email_verifications_user_idx" ON "auth"."email_verifications" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_idx" ON "auth"."users" ("phone") WHERE "deleted_at" IS NULL;--> statement-breakpoint
ALTER TABLE "auth"."email_verifications" ADD CONSTRAINT "email_verifications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_phone_e164" CHECK ("phone" ~ '^\+[1-9][0-9]{6,14}$');--> statement-breakpoint
-- existing accounts were created before activation existed: treat them as activated
UPDATE "auth"."users" SET "email_verified_at" = now() WHERE "email_verified_at" IS NULL;
