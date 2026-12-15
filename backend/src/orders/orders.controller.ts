import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, OnModuleDestroy, OnModuleInit, Param, Patch, Post, Query } from '@nestjs/common';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { randomUUID } from 'crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { PaymentsService } from '../payments/payments.service';
import { closeUnpaidOrder } from './order-lifecycle';
import { priceCoupon } from '../extras/finance-extras.controller';
import { notify } from '../extras/shop-extras.controller';

export class CartItemDto { @IsUUID() variantId!: string; @IsInt() @Min(1) @Max(20) quantity!: number; }
export class CartQtyDto { @IsInt() @Min(0) @Max(20) quantity!: number; }
export class CheckoutDto { @IsUUID() addressId!: string; @IsOptional() @IsString() couponCode?: string; }
export class PayDto {
  @IsString() @IsNotEmpty() idempotencyKey!: string;
  @IsString() cardNumber!: string; // sandbox only: validated, never stored
  @IsOptional() @IsString() cardHolder?: string;
}
export class ShipDto { @IsString() fulfilment!: 'SHIPPED' | 'DELIVERED'; }

const RESERVATION_MINUTES = 15;
const FREE_SHIPPING_FROM = 1500;
const FLAT_SHIPPING = 50;
const money = (n: number) => Math.round(n * 100) / 100;
const orderInclude = { items: true, shipment: { include: { events: { orderBy: { at: 'asc' as const } } } }, payments: { select: { id: true, status: true, amount: true, reference: true, failureReason: true, provider: true, createdAt: true }, orderBy: { createdAt: 'desc' as const } } };

@Controller()
export class OrdersController implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  constructor(private prisma: PrismaService, private payments: PaymentsService) {}

  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') this.timer = setInterval(() => this.expireStale().catch(() => undefined), 60_000);
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  // ---------- Cart ----------
  private async cartOf(userId: string) {
    return this.prisma.cart.upsert({ where: { userId }, update: {}, create: { userId } });
  }
  private async cartView(userId: string) {
    const cart = await this.cartOf(userId);
    const rows = await this.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { variant: { include: { inventory: true, product: { include: { images: { orderBy: { position: 'asc' }, take: 1 }, seller: { select: { store: { select: { name: true, slug: true } } } } } } } } },
      orderBy: { id: 'asc' },
    });
    const items = rows.map((r) => {
      const v = r.variant, p = v.product;
      const available = v.inventory ? v.inventory.quantity - v.inventory.reserved : 0;
      const purchasable = v.isActive && p.status === 'APPROVED' && !p.deletedAt && available >= r.quantity;
      return { variantId: v.id, quantity: r.quantity, name: p.name, variantName: v.name, slug: p.slug, image: p.images[0]?.url ?? null,
        unitPrice: Number(v.price), lineTotal: money(Number(v.price) * r.quantity), available, purchasable, store: p.seller.store?.name ?? null };
    });
    const subtotal = money(items.reduce((a, i) => a + i.lineTotal, 0));
    const shipping = items.length === 0 ? 0 : subtotal >= FREE_SHIPPING_FROM ? 0 : FLAT_SHIPPING;
    return { items, subtotal, shipping, total: money(subtotal + shipping), canCheckout: items.length > 0 && items.every((i) => i.purchasable) };
  }

  @Get('cart') @RequirePermissions() getCart(@CurrentUser() u: any) { return this.cartView(u.id); }

  @Post('cart/items') @RequirePermissions()
  async addItem(@CurrentUser() u: any, @Body() d: CartItemDto) {
    const v = await this.prisma.productVariant.findUnique({ where: { id: d.variantId }, include: { inventory: true, product: true } });
    if (!v || !v.isActive || v.product.status !== 'APPROVED' || v.product.deletedAt) throw new NotFoundException('Product not available');
    const cart = await this.cartOf(u.id);
    const existing = await this.prisma.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId: v.id } } });
    const wanted = (existing?.quantity ?? 0) + d.quantity;
    const available = v.inventory ? v.inventory.quantity - v.inventory.reserved : 0;
    if (wanted > Math.min(available, 20)) throw new ConflictException(`Only ${Math.min(available, 20)} available`);
    await this.prisma.cartItem.upsert({ where: { cartId_variantId: { cartId: cart.id, variantId: v.id } }, update: { quantity: wanted }, create: { cartId: cart.id, variantId: v.id, quantity: d.quantity } });
    return this.cartView(u.id);
  }

  @Patch('cart/items/:variantId') @RequirePermissions()
  async setQty(@CurrentUser() u: any, @Param('variantId') variantId: string, @Body() d: CartQtyDto) {
    const cart = await this.cartOf(u.id);
    if (d.quantity === 0) { await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } }); return this.cartView(u.id); }
    const v = await this.prisma.productVariant.findUnique({ where: { id: variantId }, include: { inventory: true } });
    const available = v?.inventory ? v.inventory.quantity - v.inventory.reserved : 0;
    if (d.quantity > available) throw new ConflictException(`Only ${available} available`);
    const r = await this.prisma.cartItem.updateMany({ where: { cartId: cart.id, variantId }, data: { quantity: d.quantity } });
    if (r.count === 0) throw new NotFoundException();
    return this.cartView(u.id);
  }

  @Delete('cart/items/:variantId') @RequirePermissions()
  async removeItem(@CurrentUser() u: any, @Param('variantId') variantId: string) {
    const cart = await this.cartOf(u.id);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    return this.cartView(u.id);
  }

  // ---------- Stock reservation helpers ----------
  /** Release the reservation of an unpaid order. Only the winner of the status flip releases (no double release). */
  private async closeUnpaid(orderId: string, to: 'CANCELLED' | 'EXPIRED') {
    return closeUnpaidOrder(this.prisma, orderId, to);
  }
  async expireStale(): Promise<number> {
    const stale = await this.prisma.order.findMany({ where: { status: 'PENDING_PAYMENT', expiresAt: { lt: new Date() } }, select: { id: true }, take: 100 });
    let n = 0;
    for (const o of stale) if (await this.closeUnpaid(o.id, 'EXPIRED')) n++;
    return n;
  }

  // ---------- Checkout ----------
  @Post('checkout') @RequirePermissions()
  async checkout(@CurrentUser() u: any, @Body() d: CheckoutDto) {
    await this.expireStale();
    const address = await this.prisma.address.findFirst({ where: { id: d.addressId, userId: u.id } });
    if (!address) throw new BadRequestException('Address not found');
    const cart = await this.cartOf(u.id);
    const rows = await this.prisma.cartItem.findMany({ where: { cartId: cart.id }, include: { variant: { include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 }, seller: true } } } } } } as any) as any[];
    if (rows.length === 0) throw new BadRequestException('Cart is empty');
    // Prices are read from the DB here, never from the client.
    let subtotal = 0;
    const lines = rows.map((r) => {
      const v = r.variant, p = v.product;
      if (!v.isActive || p.status !== 'APPROVED' || p.deletedAt || p.seller.status !== 'APPROVED') throw new ConflictException(`${p.name} is no longer available`);
      const unit = Number(v.price), line = money(unit * r.quantity); subtotal += line;
      const rate = Number(p.seller.commissionRate);
      return { variantId: v.id, sellerId: p.sellerId, productId: p.id, name: p.name, sku: v.sku, imageUrl: p.images[0]?.url ?? null, unitPrice: unit, quantity: r.quantity, commissionRate: rate, commission: money(line * rate / 100) };
    });
    subtotal = money(subtotal);
    const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : FLAT_SHIPPING;
    // Coupon is validated against the DB subtotal, never the client's numbers.
    let discount = 0, couponCode: string | null = null;
    if (d.couponCode) { const q = await priceCoupon(this.prisma, d.couponCode, subtotal, u.id); discount = q.discount; couponCode = q.coupon.code; }
    return this.prisma.$transaction(async (tx) => {
      for (const l of lines) {
        // Atomic reserve: succeeds only if enough free stock remains. Two buyers of the last unit: one wins, one gets 409.
        const ok = await tx.$executeRaw`UPDATE inventory SET reserved = reserved + ${l.quantity}, "updatedAt" = now() WHERE "variantId" = ${l.variantId} AND quantity - reserved >= ${l.quantity}`;
        if (ok === 0) throw new ConflictException(`Not enough stock for ${l.name}`);
        await tx.inventoryMovement.create({ data: { variantId: l.variantId, delta: 0, reason: 'RESERVE', createdBy: u.id } });
      }
      const order = await tx.order.create({
        data: {
          number: 'SQ-' + Date.now().toString(36).toUpperCase() + randomUUID().slice(0, 4).toUpperCase(), userId: u.id,
          subtotal, shipping, discount, couponCode, total: money(subtotal + shipping - discount),
          address: { fullName: address.fullName, phone: address.phone, governorate: address.governorate, city: address.city, street: address.street },
          expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000), items: { create: lines },
        },
        include: orderInclude,
      });
      if (couponCode) {
        const c = await tx.coupon.findUniqueOrThrow({ where: { code: couponCode } });
        // Second usage check inside the transaction: two parallel checkouts cannot both pass.
        if (c.maxUses != null && c.usedCount >= c.maxUses) throw new ConflictException('coupon usage limit reached');
        await tx.coupon.update({ where: { id: c.id }, data: { usedCount: { increment: 1 } } });
        await tx.couponRedemption.create({ data: { couponId: c.id, userId: u.id, orderId: order.id } });
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return order;
    });
  }

  // ---------- Payment (gateway-agnostic; see src/payments) ----------
  @Post('orders/:id/pay') @RequirePermissions()
  async pay(@CurrentUser() u: any, @Param('id') id: string, @Body() d: PayDto) {
    await this.payments.pay(id, u.id, d.cardNumber, d.idempotencyKey);
    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  }

  // Finance: refund a paid order in full through the same gateway seam.
  @Post('admin/orders/:id/refund') @RequirePermissions('finance:manage')
  async refund(@Param('id') id: string, @Body() d: { reason?: string }) {
    await this.payments.refund(id, d.reason);
    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  }

  @Post('orders/:id/cancel') @RequirePermissions()
  async cancel(@CurrentUser() u: any, @Param('id') id: string) {
    const o = await this.prisma.order.findFirst({ where: { id, userId: u.id } });
    if (!o) throw new NotFoundException();
    if (!(await this.closeUnpaid(id, 'CANCELLED'))) throw new ConflictException('Only unpaid orders can be cancelled here');
    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  }

  // ---------- Customer orders ----------
  @Get('orders') @RequirePermissions()
  async myOrders(@CurrentUser() u: any) {
    await this.expireStale();
    return this.prisma.order.findMany({ where: { userId: u.id }, include: orderInclude, orderBy: { createdAt: 'desc' }, take: 50 });
  }
  @Get('orders/:id') @RequirePermissions()
  async myOrder(@CurrentUser() u: any, @Param('id') id: string) {
    const o = await this.prisma.order.findFirst({ where: { id, userId: u.id }, include: orderInclude });
    if (!o) throw new NotFoundException();
    return o;
  }

  // ---------- Seller ----------
  private async mySeller(userId: string) {
    const s = await this.prisma.seller.findUnique({ where: { userId } });
    if (!s || s.status !== 'APPROVED') throw new ForbiddenException('Approved seller required');
    return s;
  }
  /** A seller sees only their own lines of paid orders (not other sellers' lines, not unpaid carts). */
  @Get('seller/orders') @RequirePermissions('products:manage_own')
  async sellerOrders(@CurrentUser() u: any) {
    const s = await this.mySeller(u.id);
    const items = await this.prisma.orderItem.findMany({ where: { sellerId: s.id, order: { status: 'PAID' } }, include: { order: { select: { number: true, paidAt: true, address: true } } }, orderBy: { order: { paidAt: 'desc' } }, take: 100 });
    const revenue = money(items.reduce((a, i) => a + Number(i.unitPrice) * i.quantity, 0));
    const commission = money(items.reduce((a, i) => a + Number(i.commission), 0));
    return { items, revenue, commission, payout: money(revenue - commission) };
  }
  @Patch('seller/order-items/:id/fulfilment') @RequirePermissions('products:manage_own')
  async fulfil(@CurrentUser() u: any, @Param('id') id: string, @Body() d: ShipDto) {
    const s = await this.mySeller(u.id);
    const item = await this.prisma.orderItem.findFirst({ where: { id, sellerId: s.id, order: { status: 'PAID' } } });
    if (!item) throw new NotFoundException();
    const next = d.fulfilment;
    const allowed: Record<string, string[]> = { NEW: ['SHIPPED'], SHIPPED: ['DELIVERED'], DELIVERED: [] };
    if (!allowed[item.fulfilment]?.includes(next)) throw new BadRequestException(`Cannot go from ${item.fulfilment} to ${next}`);
    const updated = await this.prisma.orderItem.update({ where: { id }, data: { fulfilment: next } });
    const o = await this.prisma.order.findUniqueOrThrow({ where: { id: item.orderId } });
    await notify(this.prisma, o.userId, next === 'SHIPPED' ? 'طلبك في الطريق' : 'تم التوصيل', `طلب ${o.number}: ${item.name} - ${next === 'SHIPPED' ? 'تم الشحن' : 'تم التسليم'}.`, '/orders/' + o.id);
    return updated;
  }

  // ---------- Admin ----------
  @Get('admin/orders') @RequirePermissions('orders:read_all')
  adminOrders(@Query('status') status?: string) {
    return this.prisma.order.findMany({ where: status ? { status: status as any } : {}, include: { ...orderInclude, user: { select: { email: true, fullName: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  }
  @Get('admin/stats') @RequirePermissions('orders:read_all')
  async stats() {
    const [paid, byStatus, users, sellers, products, pendingProducts, pendingSellers] = await Promise.all([
      this.prisma.order.aggregate({ where: { status: 'PAID' }, _sum: { total: true }, _count: true }),
      this.prisma.order.groupBy({ by: ['status'], _count: true }),
      this.prisma.user.count(), this.prisma.seller.count({ where: { status: 'APPROVED' } }),
      this.prisma.product.count({ where: { status: 'APPROVED', deletedAt: null } }),
      this.prisma.product.count({ where: { status: 'PENDING' } }), this.prisma.seller.count({ where: { status: 'PENDING' } }),
    ]);
    const commission = await this.prisma.orderItem.aggregate({ where: { order: { status: 'PAID' } }, _sum: { commission: true } });
    return { gmv: Number(paid._sum.total ?? 0), paidOrders: paid._count, platformCommission: Number(commission._sum.commission ?? 0), ordersByStatus: byStatus.map((b) => ({ status: b.status, count: b._count })), users, approvedSellers: sellers, approvedProducts: products, pendingProducts, pendingSellers };
  }
}
