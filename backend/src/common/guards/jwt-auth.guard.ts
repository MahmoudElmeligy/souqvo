import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC } from '../decorators';

// Global guard: every route needs a valid access token unless marked @Public().
// We reload the user + permissions from the DB each request, so a deactivated
// user or a revoked permission takes effect immediately (not after token expiry).
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private reflector: Reflector, private prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers['authorization'] || '';
    if (!h.startsWith('Bearer ')) throw new UnauthorizedException('Missing token');
    let payload: any;
    try { payload = await this.jwt.verifyAsync(h.slice(7), { secret: process.env.JWT_ACCESS_SECRET }); }
    catch { throw new UnauthorizedException('Invalid or expired token'); }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    if (!user || !user.isActive || user.deletedAt) throw new UnauthorizedException('Account disabled');
    req.user = {
      id: user.id, email: user.email, emailVerified: user.emailVerified,
      roles: user.roles.map((r) => r.role.name),
      permissions: new Set(user.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key))),
      sessionId: typeof payload.sid === 'string' ? payload.sid : undefined,
    };
    this.restrictPublicDemo(req, req.user);
    return true;
  }

  // The shared public accounts (@souqvo.demo) must never change shared data or read
  // real visitors' personal data (addresses, phones, tickets, audit logs).
  private restrictPublicDemo(req: any, user: { email: string; roles: string[] }) {
    if (!user.email.toLowerCase().endsWith('@souqvo.demo')) return;
    const method = String(req.method || 'GET').toUpperCase();
    const path = String(req.originalUrl || req.url || '').split('?')[0];
    const staff = user.roles.some((r) => r !== 'CUSTOMER');
    const piiRead = /\/(seller\/orders|admin\/(orders|returns|support|sellers|audit-logs|payouts)|delivery\/|users\/(?!me))/.test(path);
    if (staff && (method !== 'GET' || piiRead)) throw new ForbiddenException('Read-only account');
    // A demo customer may manage their own shipping addresses (checkout needs it);
    // profile and password changes stay blocked.
    const ownProfileWrite = /\/users\/me\//.test(path) && !/\/users\/me\/addresses/.test(path);
    if (!staff && method !== 'GET' && ownProfileWrite) throw new ForbiddenException('Read-only account');
  }
}
