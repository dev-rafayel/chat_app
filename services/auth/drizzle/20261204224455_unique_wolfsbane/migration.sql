CREATE TABLE "auth"."password_reset_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "email" text NOT NULL;--> statement-breakpoint
CREATE INDEX "password_reset_codes_user_idx" ON "auth"."password_reset_codes" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "auth"."users" (lower("email")) WHERE "deleted_at" IS NULL;--> statement-breakpoint
ALTER TABLE "auth"."password_reset_codes" ADD CONSTRAINT "password_reset_codes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;