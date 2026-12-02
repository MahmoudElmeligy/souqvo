import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CurrentUser, Public, RequirePermissions } from '../common/decorators';

export class ReviewDto { @IsInt() @Min(1) @Max(5) rating!: number; @IsOptional() @IsString() title?: string; @IsString() @IsNotEmpty() body!: string; }
export class TicketDto { @IsString() @IsNotEmpty() subject!: string; @IsString() @IsNotEmpty() body!: string; @IsOptional() @IsString() priority?: 'LOW'|'NORMAL'|'HIGH'; }
export class MsgDto { @IsString() @IsNotEmpty() body!: string; }
export class ReturnDto { @IsUUID() orderId!: string; @IsString() @IsNotEmpty() reason!: string; }

export const notify = async (prisma: PrismaService, userId: string, title: string, body: string, link?: string) =>
  prisma.notification.create({ data: { userId, title, body, link } });

@Controller()
export class ReviewsController {
  constructor(private prisma: PrismaService) {}

  // Public: approved reviews + rating summary for a product.
  @Public() @Get('products/:slug/reviews')
  async list(@Param('slug') slug: string) {
    const p = await this.prisma.product.findUnique({ where: { slug } });
    if (!p) throw new NotFoundException('product not found');
    const rows = await this.prisma.review.findMany({ where: { productId: p.id, status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, include: { user: { select: { fullName: true } } } });
    const count = rows.length;
    const average = count ? Math.round((rows.reduce((a, r) => a + r.rating, 0) / count) * 10) / 10 : 0;
    return { average, count, reviews: rows.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, author: r.user.fullName, createdAt: r.createdAt })) };
  }

  // A customer reviews a product once; starts PENDING until moderation.
  @Post('products/:slug/reviews') @RequirePermissions()
  async add(@CurrentUser() u: any, @Param('slug') slug: string, @Body() d: ReviewDto) {
    const p = await this.prisma.product.findUnique({ where: { slug } });
    if (!p || p.status !== 'APPROVED') throw new NotFoundException('product not found');
    try { return await this.prisma.review.create({ data: { productId: p.id, userId: u.id, rating: d.rating, title: d.title, body: d.body } }); }
    catch { throw new BadRequestException('you already reviewed this product'); }
  }

  @Get('admin/reviews') @RequirePermissions('products:moderate')
  pending(@Query('status') status = 'PENDING') {
    return this.prisma.review.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, include: { product: { select: { name: true, slug: true } }, user: { select: { fullName: true, email: true } } } });
  }

  @Patch('admin/reviews/:id') @RequirePermissions('products:moderate')
  async moderate(@Param('id') id: string, @Body() d: { status: 'APPROVED' | 'REJECTED' }) {
    const r = await this.prisma.review.update({ where: { id }, data: { status: d.status } }).catch(() => null);
    if (!r) throw new NotFoundException();
    if (d.status === 'APPROVED') await notify(this.prisma, r.userId, 'تم نشر تقييمك', 'شكراً! تقييمك أصبح ظاهراً على صفحة المنتج.');
    return r;
  }
}

@Controller()
export class WishlistController {
  constructor(private prisma: PrismaService) {}

  @Get('wishlist') @RequirePermissions()
  async list(@CurrentUser() u: any) {
    const rows = await this.prisma.wishlistItem.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' },
      include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 }, variants: { orderBy: { price: 'asc' }, take: 1, include: { inventory: true } }, category: true, brand: true } } } });
    return rows.map((r) => {
      const v = r.product.variants[0];
      return { productId: r.product.id, slug: r.product.slug, name: r.product.name, image: r.product.images[0]?.url ?? null,
        price: v ? Number(v.price) : null, inStock: !!(v?.inventory && v.inventory.quantity - v.inventory.reserved > 0),
        category: r.product.category.nameAr ?? r.product.category.name, brand: r.product.brand?.name ?? null };
    });
  }

  @Post('wishlist/:productId') @RequirePermissions()
  async add(@CurrentUser() u: any, @Param('productId') productId: string) {
    if (!(await this.prisma.product.findUnique({ where: { id: productId } }))) throw new NotFoundException('product not found');
    await this.prisma.wishlistItem.upsert({ where: { userId_productId: { userId: u.id, productId } }, update: {}, create: { userId: u.id, productId } });
    return { ok: true };
  }

  @Delete('wishlist/:productId') @RequirePermissions()
  async remove(@CurrentUser() u: any, @Param('productId') productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId: u.id, productId } });
    return { ok: true };
  }
}

@Controller()
export class NotificationsController {
  constructor(private prisma: PrismaService) {}

  @Get('notifications') @RequirePermissions()
  async list(@CurrentUser() u: any) {
    const rows = await this.prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return { unread: rows.filter((r) => !r.readAt).length, notifications: rows };
  }

  @Post('notifications/read-all') @RequirePermissions()
  async readAll(@CurrentUser() u: any) {
    await this.prisma.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }

  @Post('notifications/:id/read') @RequirePermissions()
  async read(@CurrentUser() u: any, @Param('id') id: string) {
    await this.prisma.notification.updateMany({ where: { id, userId: u.id }, data: { readAt: new Date() } });
    return { ok: true };
  }
}

@Controller()
export class ReturnsController {
  constructor(private prisma: PrismaService) {}

  // A delivered order can be returned within 14 days.
  @Post('returns') @RequirePermissions()
  async create(@CurrentUser() u: any, @Body() d: ReturnDto) {
    const o = await this.prisma.order.findUnique({ where: { id: d.orderId }, include: { shipment: true } });
    if (!o || o.userId !== u.id) throw new NotFoundException('order not found');
    if (o.shipment?.status !== 'DELIVERED') throw new BadRequestException('only delivered orders can be returned');
    if (Date.now() - o.createdAt.getTime() > 14 * 86400_000) throw new BadRequestException('return window (14 days) has passed');
    const r = await this.prisma.returnRequest.create({ data: { orderId: o.id, userId: u.id, reason: d.reason } });
    return r;
  }

  @Get('returns') @RequirePermissions()
  mine(@CurrentUser() u: any) { return this.prisma.returnRequest.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, include: { order: { select: { number: true, total: true } } } }); }

  @Get('admin/returns') @RequirePermissions('orders:read_all')
  all() { return this.prisma.returnRequest.findMany({ orderBy: { createdAt: 'desc' }, include: { order: { select: { number: true, total: true, user: { select: { email: true, fullName: true } } } } } }); }

  @Patch('admin/returns/:id') @RequirePermissions('orders:read_all')
  async decide(@Param('id') id: string, @Body() d: { status: 'APPROVED' | 'REJECTED' | 'REFUNDED'; adminNote?: string }) {
    const r = await this.prisma.returnRequest.update({ where: { id }, data: { status: d.status, adminNote: d.adminNote } }).catch(() => null);
    if (!r) throw new NotFoundException();
    const msgs: Record<string, string> = { APPROVED: 'تمت الموافقة على طلب الإرجاع', REJECTED: 'تم رفض طلب الإرجاع', REFUNDED: 'تم رد المبلغ لطلب الإرجاع' };
    await notify(this.prisma, r.userId, msgs[d.status], d.adminNote ?? `حالة طلب الإرجاع: ${d.status}`);
    return r;
  }
}

@Controller()
export class SupportController {
  constructor(private prisma: PrismaService) {}

  @Post('support/tickets') @RequirePermissions()
  create(@CurrentUser() u: any, @Body() d: TicketDto) {
    return this.prisma.supportTicket.create({ data: { userId: u.id, subject: d.subject, priority: d.priority ?? 'NORMAL', messages: { create: { authorId: u.id, body: d.body } } }, include: { messages: true } });
  }

  @Get('support/tickets') @RequirePermissions()
  mine(@CurrentUser() u: any) { return this.prisma.supportTicket.findMany({ where: { userId: u.id }, orderBy: { updatedAt: 'desc' }, include: { messages: { orderBy: { createdAt: 'asc' } } } }); }

  @Post('support/tickets/:id/messages') @RequirePermissions()
  async reply(@CurrentUser() u: any, @Param('id') id: string, @Body() d: MsgDto) {
    const t = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!t || t.userId !== u.id) throw new NotFoundException();
    if (t.status === 'CLOSED') throw new BadRequestException('ticket is closed');
    return this.prisma.supportTicket.update({ where: { id }, data: { status: 'OPEN', messages: { create: { authorId: u.id, body: d.body } } }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
  }

  @Get('admin/support/tickets') @RequirePermissions('support:handle')
  all(@Query('status') status?: string) {
    return this.prisma.supportTicket.findMany({ where: status ? { status } : {}, orderBy: { updatedAt: 'desc' }, include: { user: { select: { email: true, fullName: true } }, messages: { orderBy: { createdAt: 'asc' } } } });
  }

  @Post('admin/support/tickets/:id/messages') @RequirePermissions('support:handle')
  async staffReply(@CurrentUser() u: any, @Param('id') id: string, @Body() d: MsgDto) {
    const t = await this.prisma.supportTicket.update({ where: { id }, data: { status: 'ANSWERED', messages: { create: { authorId: u.id, isStaff: true, body: d.body } } }, include: { messages: true } }).catch(() => null);
    if (!t) throw new NotFoundException();
    await notify(this.prisma, t.userId, 'رد جديد من الدعم', `تم الرد على تذكرتك: ${t.subject}`, '/support');
    return t;
  }

  @Patch('admin/support/tickets/:id') @RequirePermissions('support:handle')
  close(@Param('id') id: string) { return this.prisma.supportTicket.update({ where: { id }, data: { status: 'CLOSED' } }); }
}
