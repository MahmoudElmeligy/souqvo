import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsISO8601, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../common/prisma/prisma.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuditService } from '../common/audit/audit.service';
import { notify } from './shop-extras.controller';

export class CouponDto {
  @IsString() @IsNotEmpty() code!: string;
  @IsIn(['PERCENT', 'FIXED']) kind!: 'PERCENT' | 'FIXED';
  @Type(() => Number) @IsNumber() @Min(0.01) value!: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) minSubtotal?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxUses?: number;
  @IsOptional() @IsISO8601() startsAt?: string;
  @IsOptional() @IsISO8601() endsAt?: string;
}
export class PayoutDto { @IsString() period!: string; @IsOptional() @IsString() reference?: string; }

const money = (n: number) => Math.round(n * 100) / 100;

// Shared coupon validation, used by checkout and by the public quote endpoint.
export async function priceCoupon(prisma: PrismaService, code: string, subtotal: number, userId: string) {
  const c = await prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!c || !c.active) throw new BadRequestException('invalid coupon');
  const now = new Date();
  if (c.startsAt && now < c.startsAt) throw new BadRequestException('coupon not active yet');
  if (c.endsAt && now > c.endsAt) throw new BadRequestException('coupon expired');
  if (c.maxUses != null && c.usedCount >= c.maxUses) throw new BadRequestException('coupon usage limit reached');
  if (subtotal < Number(c.minSubtotal)) throw new BadRequestException(`coupon needs a minimum subtotal of ${c.minSubtotal}`);
  const already = await prisma.couponRedemption.findFirst({ where: { couponId: c.id, userId } });
  if (already) throw new BadRequestException('you already used this coupon');
  const discount = c.kind === 'PERCENT' ? money(subtotal * Number(c.value) / 100) : Math.min(Number(c.value), subtotal);
  return { coupon: c, discount: money(discount) };
}

@Controller()
export class CouponsController {
  constructor(private prisma: PrismaService) {}

  // Logged-in shopper checks a code against a subtotal (cart preview).
  @Post('coupons/quote') @RequirePermissions()
  async quote(@CurrentUser() u: any, @Body() d: { code: string; subtotal: number }) {
    const { discount } = await priceCoupon(this.prisma, d.code, Number(d.subtotal), u.id);
    return { code: d.code.trim().toUpperCase(), discount };
  }

  @Get('admin/coupons') @RequirePermissions('finance:manage')
  all() { return this.prisma.coupon.findMany({ orderBy: { code: 'asc' }, include: { _count: { select: { redemptions: true } } } }); }

  @Post('admin/coupons') @RequirePermissions('finance:manage')
  create(@Body() d: CouponDto) {
    return this.prisma.coupon.create({ data: { ...d, code: d.code.trim().toUpperCase(), startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null } });
  }

  @Patch('admin/coupons/:id') @RequirePermissions('finance:manage')
  async update(@Param('id') id: string, @Body() d: Partial<CouponDto> & { active?: boolean }) {
    const c = await this.prisma.coupon.update({ where: { id }, data: { ...d, code: d.code?.trim().toUpperCase() } }).catch(() => null);
    if (!c) throw new NotFoundException();
    return c;
  }

  @Delete('admin/coupons/:id') @RequirePermissions('finance:manage')
  async remove(@Param('id') id: string) {
    if (!(await this.prisma.coupon.delete({ where: { id } }).catch(() => null))) throw new NotFoundException();
    return { ok: true };
  }
}

@Controller()
export class PayoutsController {
  constructor(private prisma: PrismaService) {}

  private async sellerOf(userId: string) {
    const s = await this.prisma.seller.findUnique({ where: { userId } });
    if (!s) throw new ForbiddenException('not a seller');
    return s;
  }

  // Seller: delivered-item earnings per month minus commission, and payout history.
  @Get('seller/payouts') @RequirePermissions('products:manage_own')
  async mine(@CurrentUser() u: any) {
    const s = await this.sellerOf(u.id);
    const items = await this.prisma.orderItem.findMany({ where: { sellerId: s.id, fulfilment: 'DELIVERED', order: { status: 'PAID' } }, select: { unitPrice: true, quantity: true, commission: true, order: { select: { createdAt: true } } } });
    const byMonth: Record<string, { gross: number; commission: number; net: number }> = {};
    for (const i of items) {
      const m = i.order.createdAt.toISOString().slice(0, 7);
      byMonth[m] ??= { gross: 0, commission: 0, net: 0 };
      byMonth[m].gross = money(byMonth[m].gross + Number(i.unitPrice) * i.quantity);
      byMonth[m].commission = money(byMonth[m].commission + Number(i.commission));
      byMonth[m].net = money(byMonth[m].net + Number(i.unitPrice) * i.quantity - Number(i.commission));
    }
    const payouts = await this.prisma.payout.findMany({ where: { sellerId: s.id }, orderBy: { period: 'desc' } });
    return { earnings: Object.entries(byMonth).map(([period, v]) => ({ period, ...v })).sort((a, b) => b.period.localeCompare(a.period)), payouts };
  }

  @Get('admin/payouts') @RequirePermissions('finance:manage')
  all() { return this.prisma.payout.findMany({ orderBy: { createdAt: 'desc' }, include: { seller: { select: { businessName: true, store: { select: { name: true, slug: true } } } } } }); }

  // Finance creates a payout for a seller + month from delivered earnings.
  @Post('admin/payouts') @RequirePermissions('finance:manage')
  async create(@Body() d: { sellerId: string; period: string }) {
    const s = await this.prisma.seller.findUnique({ where: { id: d.sellerId } });
    if (!s) throw new NotFoundException('seller not found');
    const items = await this.prisma.orderItem.findMany({ where: { sellerId: s.id, fulfilment: 'DELIVERED', order: { status: 'PAID' } }, select: { unitPrice: true, quantity: true, commission: true, order: { select: { createdAt: true } } } });
    const net = money(items.filter((i) => i.order.createdAt.toISOString().slice(0, 7) === d.period).reduce((a, i) => a + Number(i.unitPrice) * i.quantity - Number(i.commission), 0));
    if (net <= 0) throw new BadRequestException('no delivered earnings for this period');
    try {
      const p = await this.prisma.payout.create({ data: { sellerId: s.id, period: d.period, amount: net } });
      await notify(this.prisma, s.userId, 'تم إنشاء دفعة مستحقات', `دفعة ${d.period} بقيمة ${net} قيد المعالجة.`, '/seller');
      return p;
    } catch { throw new BadRequestException('payout for this period already exists'); }
  }

  @Patch('admin/payouts/:id') @RequirePermissions('finance:manage')
  async mark(@Param('id') id: string, @Body() d: { status: 'PAID' | 'REJECTED'; reference?: string }) {
    const p = await this.prisma.payout.update({ where: { id }, data: { status: d.status, reference: d.reference, paidAt: d.status === 'PAID' ? new Date() : null }, include: { seller: true } }).catch(() => null);
    if (!p) throw new NotFoundException();
    await notify(this.prisma, p.seller.userId, d.status === 'PAID' ? 'تم تحويل مستحقاتك' : 'تم رفض دفعة', `دفعة ${p.period} بقيمة ${p.amount}: ${d.status}`, '/seller');
    return p;
  }
}


// Delivered, paid earnings for a seller: gross minus commission.
async function deliveredNet(prisma: PrismaService, sellerId: string) {
  const items = await prisma.orderItem.findMany({ where: { sellerId, fulfilment: 'DELIVERED', order: { status: 'PAID' } }, select: { unitPrice: true, quantity: true, commission: true } });
  return money(items.reduce((a, i) => a + Number(i.unitPrice) * i.quantity - Number(i.commission), 0));
}

// Money already promised to the seller: payouts finance created and withdrawals not rejected.
async function committedAmount(prisma: PrismaService, sellerId: string) {
  const [payouts, withdrawals] = await Promise.all([
    prisma.payout.findMany({ where: { sellerId, status: { not: 'REJECTED' } }, select: { amount: true } }),
    prisma.withdrawalRequest.findMany({ where: { sellerId, status: { not: 'REJECTED' } }, select: { amount: true } }),
  ]);
  return money(payouts.concat(withdrawals).reduce((a, r) => a + Number(r.amount), 0));
}

export class WithdrawalDto {
  @Type(() => Number) @IsNumber() @Min(1) amount!: number;
  @IsOptional() @IsString() note?: string;
}
export class WithdrawalDecisionDto {
  @IsIn(['APPROVED', 'REJECTED', 'PAID']) status!: 'APPROVED' | 'REJECTED' | 'PAID';
  @IsOptional() @IsString() adminNote?: string;
}

const MIN_WITHDRAWAL = 100;

@Controller()
export class WithdrawalsController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private async sellerOf(userId: string) {
    const s = await this.prisma.seller.findUnique({ where: { userId } });
    if (!s) throw new ForbiddenException('not a seller');
    return s;
  }

  // Seller: what is left to withdraw and every request they ever made.
  @Get('seller/withdrawals') @RequirePermissions('products:manage_own')
  async mine(@CurrentUser() u: any) {
    const s = await this.sellerOf(u.id);
    const [net, committed, requests] = await Promise.all([
      deliveredNet(this.prisma, s.id),
      committedAmount(this.prisma, s.id),
      this.prisma.withdrawalRequest.findMany({ where: { sellerId: s.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return { net, committed, available: money(Math.max(0, net - committed)), minAmount: MIN_WITHDRAWAL, requests };
  }

  // Seller: ask for a payout of the available balance.
  @Post('seller/withdrawals') @RequirePermissions('products:manage_own')
  async create(@CurrentUser() u: any, @Body() d: WithdrawalDto) {
    const s = await this.sellerOf(u.id);
    if (s.status !== 'APPROVED') throw new ForbiddenException('Approved seller required');
    const amount = money(Number(d.amount));
    if (amount < MIN_WITHDRAWAL) throw new BadRequestException(`minimum withdrawal is ${MIN_WITHDRAWAL}`);
    const available = money((await deliveredNet(this.prisma, s.id)) - (await committedAmount(this.prisma, s.id)));
    if (amount > available) throw new BadRequestException(`amount exceeds available balance (${available})`);
    const r = await this.prisma.withdrawalRequest.create({ data: { sellerId: s.id, amount, note: d.note?.trim() || null } });
    await this.audit.log('withdrawal.request', { userId: u.id, entity: 'WithdrawalRequest', entityId: r.id, metadata: { amount } });
    return r;
  }

  @Get('admin/withdrawals') @RequirePermissions('finance:manage')
  list(@Query('status') status?: string) {
    return this.prisma.withdrawalRequest.findMany({ where: status ? { status } : {}, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 200,
      include: { seller: { select: { id: true, businessName: true, commissionRate: true, store: { select: { name: true, slug: true } } } } } });
  }

  // Finance: approve, reject or mark a request paid. Only forward moves are allowed.
  @Patch('admin/withdrawals/:id') @RequirePermissions('finance:manage')
  async decide(@CurrentUser() u: any, @Param('id') id: string, @Body() d: WithdrawalDecisionDto) {
    const r = await this.prisma.withdrawalRequest.findUnique({ where: { id }, include: { seller: true } });
    if (!r) throw new NotFoundException();
    const allowed: Record<string, string[]> = { PENDING: ['APPROVED', 'REJECTED'], APPROVED: ['PAID', 'REJECTED'], PAID: [], REJECTED: [] };
    if (!allowed[r.status]?.includes(d.status)) throw new BadRequestException(`cannot go from ${r.status} to ${d.status}`);
    if (d.status === 'APPROVED') {
      const available = money((await deliveredNet(this.prisma, r.sellerId)) - (await committedAmount(this.prisma, r.sellerId)) + Number(r.amount));
      if (Number(r.amount) > available) throw new BadRequestException(`amount exceeds available balance (${available})`);
    }
    const updated = await this.prisma.withdrawalRequest.update({ where: { id }, data: { status: d.status, adminNote: d.adminNote?.trim() || null, decidedById: u.id, decidedAt: new Date() } });
    await this.audit.log('withdrawal.' + d.status.toLowerCase(), { userId: u.id, entity: 'WithdrawalRequest', entityId: r.id, metadata: { amount: Number(r.amount) } });
    const labels: Record<string, string> = { APPROVED: 'تمت الموافقة على طلب السحب', REJECTED: 'تم رفض طلب السحب', PAID: 'تم تحويل مبلغ السحب' };
    await notify(this.prisma, r.seller.userId, labels[d.status], `مبلغ ${Number(r.amount)} ج.م.${d.adminNote ? ' — ' + d.adminNote : ''}`, '/seller');
    return updated;
  }
}

@Controller()
export class AdminAuditController {
  constructor(private prisma: PrismaService) {}
  @Get('admin/audit-logs') @RequirePermissions('audit:read')
  list(@Query('action') action?: string, @Query('limit') limit = '100') {
    return this.prisma.auditLog.findMany({ where: action ? { action } : {}, orderBy: { createdAt: 'desc' }, take: Math.min(Number(limit) || 100, 500) });
  }
}
