import { Throttle } from '@nestjs/throttler';
import { rateLimit } from '../common/security/limits';
import { BadRequestException, Controller, Get, Headers, Param, Post, Query, RawBodyRequest, Req, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { PrismaService } from '../common/prisma/prisma.service';
import { Public, RequirePermissions } from '../common/decorators';

const PROVIDERS = ['paymob', 'fawry', 'stripe', 'generic'];

/**
 * Inbound webhook receiver.
 *
 * The gateway that will sign these is still the user's decision (it needs a
 * merchant account), so this endpoint deliberately does not touch money or
 * order state yet: it verifies the shared-secret HMAC over the raw body, stores
 * the delivery once per provider event id, and leaves it in the admin log. The
 * provider-specific payload mapping plugs in where `dispatch` is called.
 */
@Controller()
export class WebhooksController {
  constructor(private prisma: PrismaService) {}

  private secret() {
    const s = process.env.WEBHOOK_SECRET;
    if (!s) throw new ServiceUnavailableException('webhook secret not configured');
    return s;
  }

  private verify(secret: string, raw: Buffer, header?: string) {
    if (!header) throw new UnauthorizedException('missing signature');
    const expected = createHmac('sha256', secret).update(raw).digest('hex');
    const given = header.replace(/^sha256=/, '').trim();
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(given, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('bad signature');
  }

  @Public()
  @Throttle({ default: { limit: rateLimit(300), ttl: 60000 } })
  @Post('webhooks/:provider')
  async receive(@Param('provider') provider: string, @Req() req: RawBodyRequest<Request>, @Headers('x-webhook-signature') signature?: string, @Headers('x-webhook-id') eventHeader?: string) {
    if (!PROVIDERS.includes(provider)) throw new BadRequestException('unknown provider');
    const secret = this.secret();
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    this.verify(secret, raw, signature);

    const body: any = req.body ?? {};
    const eventId = String(eventHeader ?? body.id ?? body.event_id ?? '').trim();
    if (!eventId) throw new BadRequestException('missing event id');
    const type = typeof body.type === 'string' ? body.type : typeof body.event_type === 'string' ? body.event_type : null;

    // Idempotent: the same delivery twice is acknowledged, never stored twice.
    const existing = await this.prisma.webhookEvent.findUnique({ where: { provider_eventId: { provider, eventId } } });
    if (existing) return { received: true, duplicate: true, id: existing.id };

    const row = await this.prisma.webhookEvent.create({ data: { provider, eventId, type, payload: body, status: 'RECEIVED' } });
    return { received: true, duplicate: false, id: row.id };
  }

  // Staff: what arrived, so a misconfigured gateway is visible before money moves.
  @Get('admin/webhooks') @RequirePermissions('audit:read')
  list(@Query('provider') provider?: string, @Query('limit') limit = '50') {
    return this.prisma.webhookEvent.findMany({ where: provider ? { provider } : {}, orderBy: { receivedAt: 'desc' }, take: Math.min(Number(limit) || 50, 200) });
  }
}
