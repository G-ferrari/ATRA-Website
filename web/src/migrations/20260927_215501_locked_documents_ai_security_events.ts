import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/* ⚠️ Migração **fora de ordem de propósito**, como
 * `20260927_215500_locked_documents_press`: nasceu em 10/12/2026 com a
 * collection `ai-security-events` (D-85), mas a data é 27/09.
 *
 * Toda collection nova ganha uma coluna em `payload_locked_documents_rels`, e o
 * Payload a consulta, com o config de hoje, a cada `payload.update`. Em banco
 * novo (o do CI), as migrações de dados de setembro e outubro fazem `update`
 * antes de a migração de dezembro criar a coluna, e o migrate morreria em
 * "column ….ai_security_events_id does not exist".
 *
 * Só a coluna nasce aqui; a chave estrangeira e o índice ficam na migração de
 * 10/12, que cria a tabela. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(
    sql`ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "ai_security_events_id" integer;`,
  )
}

/* A volta é a da migração de 10/12, que apaga a coluna. */
export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('[locked-documents-ai-security-events] a coluna é desfeita pela migração de 10/12')
}
