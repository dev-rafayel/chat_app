ALTER TABLE "chat"."conversation_participants" ADD COLUMN "role" text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversation_participants" ADD COLUMN "joined_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD COLUMN "type" text DEFAULT 'direct' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ALTER COLUMN "user_a_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversations" ALTER COLUMN "user_b_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "chat"."conversation_participants" ADD CONSTRAINT "conversation_participants_role_valid" CHECK ("role" IN ('owner', 'member'));--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD CONSTRAINT "conversations_type_valid" CHECK ("type" IN ('direct', 'group'));--> statement-breakpoint
ALTER TABLE "chat"."conversations" ADD CONSTRAINT "conversations_shape" CHECK (("type" = 'direct' AND "user_a_id" IS NOT NULL AND "user_b_id" IS NOT NULL AND "title" IS NULL)
       OR ("type" = 'group' AND "user_a_id" IS NULL AND "user_b_id" IS NULL AND "title" IS NOT NULL AND "created_by" IS NOT NULL));