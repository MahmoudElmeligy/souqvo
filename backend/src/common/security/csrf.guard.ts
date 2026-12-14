import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cross-site request forgery defence in depth.
 *
 * Session state lives in the Authorization header (Bearer JWT, kept in the SPA's
 * localStorage), not in a cookie, so a browser cannot be tricked into sending a
 * victim's credentials from another site. This guard closes the remaining door:
 * any state-changing request that a browser sends with an Origin (or Referer)
 * must come from an allowed frontend origin.
 *
 * Non-browser clients (curl, tests, server-to-server) send no Origin and are
 * allowed through; they carry no ambient credentials to abuse.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly logger = new Logger('Csrf');

  static allowedOrigins(): string[] {
    const raw = process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:5173';
    return raw.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
  }

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;

    const allowed = CsrfGuard.allowedOrigins();
    const origin = (req.headers.origin as string | undefined)?.replace(/\/+$/, '');
    if (origin) return this.check(origin, allowed, req);

    const referer = req.headers.referer as string | undefined;
    if (referer) {
      let refOrigin = '';
      try {
        refOrigin = new URL(referer).origin;
      } catch {
        throw new ForbiddenException('Cross-origin request blocked');
      }
      return this.check(refOrigin, allowed, req);
    }
    return true;
  }

  private check(origin: string, allowed: string[], req: Request): boolean {
    if (allowed.includes(origin)) return true;
    const host = req.headers.host;
    if (host) {
      try {
        if (new URL(origin).host === host) return true; // same host as the API itself
      } catch {
        /* fall through to the rejection below */
      }
    }
    this.logger.warn(`Blocked ${req.method} ${req.originalUrl} from origin ${origin}`);
    throw new ForbiddenException('Cross-origin request blocked');
  }
}
