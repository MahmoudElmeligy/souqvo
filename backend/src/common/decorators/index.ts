import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const PERMISSIONS = 'permissions';
// Route needs ALL of these permission keys, e.g. @RequirePermissions('roles:manage')
export const RequirePermissions = (...keys: string[]) => SetMetadata(PERMISSIONS, keys);
export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
