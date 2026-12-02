import { Body, Controller, Delete, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AssignRoleDto } from './dto/auth.dto';

@Controller()
export class RbacController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  @Get('roles') @RequirePermissions('roles:read')
  roles() { return this.prisma.role.findMany({ include: { permissions: { include: { permission: true } } } }); }

  @Post('users/:id/roles') @RequirePermissions('roles:manage')
  async assign(@Param('id') id: string, @Body() d: AssignRoleDto, @CurrentUser() actor: any) {
    const role = await this.prisma.role.findUnique({ where: { name: d.roleName } });
    if (!role || !(await this.prisma.user.findUnique({ where: { id } }))) throw new NotFoundException();
    await this.prisma.userRole.upsert({ where: { userId_roleId: { userId: id, roleId: role.id } }, update: {}, create: { userId: id, roleId: role.id } });
    await this.audit.log('rbac.assign_role', { userId: actor.id, entity: 'user', entityId: id, metadata: { role: d.roleName } });
    return { ok: true };
  }

  @Delete('users/:id/roles/:roleName') @RequirePermissions('roles:manage')
  async revoke(@Param('id') id: string, @Param('roleName') roleName: string, @CurrentUser() actor: any) {
    const role = await this.prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new NotFoundException();
    await this.prisma.userRole.deleteMany({ where: { userId: id, roleId: role.id } });
    await this.audit.log('rbac.revoke_role', { userId: actor.id, entity: 'user', entityId: id, metadata: { role: roleName } });
    return { ok: true };
  }
}
