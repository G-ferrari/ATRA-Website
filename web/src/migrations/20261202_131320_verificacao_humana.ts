import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/* D-83 — a chave pública do Cloudflare Turnstile, no global `tracking`.
 *
 * Aditiva e idempotente. Nenhuma migração de dados anterior lê o `tracking`
 * (só o seed grava nele, depois do `migrate`), então a armadilha da coluna
 * nova num SELECT antigo não se aplica aqui. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tracking" ADD COLUMN IF NOT EXISTS "turnstile_site_key" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tracking" DROP COLUMN IF EXISTS "turnstile_site_key";`)
}
