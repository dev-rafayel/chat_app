ALTER TABLE "auth"."users" ADD COLUMN "birth_day" smallint;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "birth_month" smallint;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "birth_year" smallint;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD COLUMN "birthday_visibility" text DEFAULT 'everyone' NOT NULL;--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_birthday_visibility_valid" CHECK ("birthday_visibility" IN ('everyone', 'nobody'));--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_birthday_parts" CHECK (("birth_day" IS NULL) = ("birth_month" IS NULL) AND ("birth_year" IS NULL OR "birth_day" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_birth_day_range" CHECK ("birth_day" BETWEEN 1 AND 31);--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_birth_month_range" CHECK ("birth_month" BETWEEN 1 AND 12);--> statement-breakpoint
ALTER TABLE "auth"."users" ADD CONSTRAINT "users_birth_year_range" CHECK ("birth_year" BETWEEN 1900 AND 2100);