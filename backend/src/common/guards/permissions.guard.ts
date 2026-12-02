import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS } from '../decorators';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const need = this.reflector.getAllAndOverride<string[]>(PERMISSIONS, [ctx.getHandler(), ctx.getClass()]);
    if (!need || need.length === 0) return true;
    const user = ctx.switchToHttp().getRequest().user;
    if (!user || !need.every((k) => user.permissions.has(k))) throw new ForbiddenException('Missing permission');
    return true;
  }
}
