import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/* D-85 — o registro de segurança da ATRA AI (`collections/AiSecurityEvents.ts`).
 * ⚠️ A coluna em `payload_locked_documents_rels` já pode existir: nasce antes,
 * em `20260927_215501_locked_documents_ai_security_events`, pelo motivo que
 * está lá. Por isso o `IF NOT EXISTS`. */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_ai_security_events_kind" AS ENUM('rate-limit', 'daily-cap', 'human-check', 'forged-history', 'off-topic', 'invalid-request', 'model-error');
  CREATE TABLE "ai_security_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_ai_security_events_kind" NOT NULL,
  	"ip_hash" varchar,
  	"detail" varchar,
  	"messages" numeric,
  	"length" numeric,
  	"locale" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "ai_security_events_id" integer;
  CREATE INDEX "ai_security_events_kind_idx" ON "ai_security_events" USING btree ("kind");
  CREATE INDEX "ai_security_events_ip_hash_idx" ON "ai_security_events" USING btree ("ip_hash");
  CREATE INDEX "ai_security_events_updated_at_idx" ON "ai_security_events" USING btree ("updated_at");
  CREATE INDEX "ai_security_events_created_at_idx" ON "ai_security_events" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ai_security_events_fk" FOREIGN KEY ("ai_security_events_id") REFERENCES "public"."ai_security_events"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ai_security_events_id_idx" ON "payload_locked_documents_rels" USING btree ("ai_security_events_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ai_security_events" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ai_security_events" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ai_security_events_fk";
  
  DROP INDEX "payload_locked_documents_rels_ai_security_events_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ai_security_events_id";
  DROP TYPE "public"."enum_ai_security_events_kind";`)
}
