import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * Each suite owns the database while it runs: truncate every table except the
 * RBAC seed tables, so assertions about counts and lists never depend on what
 * another suite created earlier in the same run.
 */
const KEEP = new Set(['_prisma_migrations', 'permissions', 'roles', 'role_permissions']);

export async function resetDb(prisma: PrismaService) {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const tables = rows.map((r) => r.tablename).filter((t) => !KEEP.has(t));
  if (!tables.length) return;
  const list = tables.map((t) => `"public"."${t}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
