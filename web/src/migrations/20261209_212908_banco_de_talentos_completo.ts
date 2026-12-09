import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "form_submissions" ADD COLUMN "talent_message" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_cpf" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_rg" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_birth_date" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_marital_status" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_cep" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_street" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_number" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_complement" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_district" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_city" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_address_state" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "talent_consent_at" timestamp(3) with time zone;
  ALTER TABLE "form_submissions" ADD COLUMN "atrair_applicant_id" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "atrair_synced_at" timestamp(3) with time zone;
  ALTER TABLE "form_submissions" ADD COLUMN "atrair_error" varchar;
  ALTER TABLE "form_submissions" ADD COLUMN "atrair_attempts" numeric;
  ALTER TABLE "form_submissions" ADD COLUMN "atrair_next_attempt_at" timestamp(3) with time zone;
  ALTER TABLE "integrations" ADD COLUMN "atrair_talent_pool_full" boolean DEFAULT false;
  ALTER TABLE "integrations" ADD COLUMN "rd_station_marketing_conversions_talent_pool" varchar DEFAULT 'site-trabalhe-conosco';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "form_submissions" DROP COLUMN "talent_message";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_cpf";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_rg";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_birth_date";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_marital_status";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_cep";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_street";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_number";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_complement";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_district";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_city";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_address_state";
  ALTER TABLE "form_submissions" DROP COLUMN "talent_consent_at";
  ALTER TABLE "form_submissions" DROP COLUMN "atrair_applicant_id";
  ALTER TABLE "form_submissions" DROP COLUMN "atrair_synced_at";
  ALTER TABLE "form_submissions" DROP COLUMN "atrair_error";
  ALTER TABLE "form_submissions" DROP COLUMN "atrair_attempts";
  ALTER TABLE "form_submissions" DROP COLUMN "atrair_next_attempt_at";
  ALTER TABLE "integrations" DROP COLUMN "atrair_talent_pool_full";
  ALTER TABLE "integrations" DROP COLUMN "rd_station_marketing_conversions_talent_pool";`)
}
