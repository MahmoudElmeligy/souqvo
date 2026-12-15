import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
export const PERMISSIONS = ['roles:read', 'roles:manage', 'users:read', 'users:manage', 'sellers:approve', 'products:moderate', 'orders:read_all', 'finance:manage', 'settings:manage', 'support:handle', 'products:manage_own', 'audit:read', 'shipments:manage'];
export const ROLE_PERMS: Record<string, string[]> = {
  CUSTOMER: [],
  SELLER: ['products:manage_own', 'audit:read', 'shipments:manage'],
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: ['roles:read', 'users:read', 'users:manage', 'sellers:approve', 'products:moderate', 'orders:read_all', 'audit:read', 'shipments:manage', 'settings:manage'],
  SUPPORT_AGENT: ['users:read', 'orders:read_all', 'support:handle'],
  FINANCE_MANAGER: ['orders:read_all', 'finance:manage'],
  PRODUCT_MANAGER: ['products:moderate'],
  DELIVERY_MANAGER: ['shipments:manage'],
};
async function main() {
  for (const key of PERMISSIONS) await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  for (const [name, keys] of Object.entries(ROLE_PERMS)) {
    const role = await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
    for (const key of keys) {
      const p = await prisma.permission.findUniqueOrThrow({ where: { key } });
      await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: p.id } }, update: {}, create: { roleId: role.id, permissionId: p.id } });
    }
  }
}
if (require.main === module) main().then(() => prisma.$disconnect());
export { main as seedRbac };
