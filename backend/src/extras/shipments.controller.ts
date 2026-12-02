import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { notify } from './shop-extras.controller';

export class ShipmentDto { @IsString() @IsNotEmpty() carrier!: string; @IsString() @IsNotEmpty() trackingNumber!: string; }
export class ShipmentStatusDto { @IsIn(['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED']) status!: any; @IsOptional() @IsString() note?: string; }

const FLOW = ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];

@Controller()
export class ShipmentsController {
  constructor(private prisma: PrismaService) {}

  // Customer: tracking timeline for their own order.
  @Get('orders/:id/tracking') @RequirePermissions()
  async tracking(@CurrentUser() u: any, @Param('id') id: string) {
    const o = await this.prisma.order.findFirst({ where: { id, userId: u.id }, include: { shipment: { include: { events: { orderBy: { at: 'asc' } } } } } });
    if (!o) throw new NotFoundException();
    return { number: o.number, orderStatus: o.status, shipment: o.shipment };
  }

  // Seller: create the shipment for a paid order (once).
  @Post('seller/orders/:orderId/shipment') @RequirePermissions('products:manage_own')
  async create(@CurrentUser() u: any, @Param('orderId') orderId: string, @Body() d: ShipmentDto) {
    const s = await this.prisma.seller.findUnique({ where: { userId: u.id } });
    if (!s || s.status !== 'APPROVED') throw new ForbiddenException('Approved seller required');
    const o = await this.prisma.order.findFirst({ where: { id: orderId, status: 'PAID', items: { some: { sellerId: s.id } } }, include: { shipment: true } });
    if (!o) throw new NotFoundException('paid order not found');
    if (o.shipment) throw new BadRequestException('shipment already exists');
    const sh = await this.prisma.shipment.create({ data: { orderId: o.id, carrier: d.carrier, trackingNumber: d.trackingNumber, events: { create: { status: 'PREPARING', note: 'تم إنشاء الشحنة' } } }, include: { events: true } });
    await notify(this.prisma, o.userId, 'شحنتك قيد التجهيز', `طلب ${o.number} مع ${d.carrier}، رقم التتبع ${d.trackingNumber}.`, '/orders/' + o.id);
    return sh;
  }

  // Seller or delivery manager: move a shipment along the flow, appending a tracking event.
  @Patch('shipments/:id/status') @RequirePermissions()
  async advance(@CurrentUser() u: any, @Param('id') id: string, @Body() d: ShipmentStatusDto) {
    const sh = await this.prisma.shipment.findUnique({ where: { id }, include: { order: { include: { items: true } } } });
    if (!sh) throw new NotFoundException();
    const isDelivery = u.permissions.has('shipments:manage');
    const seller = await this.prisma.seller.findUnique({ where: { userId: u.id } });
    const isSeller = !!seller && sh.order.items.some((i) => i.sellerId === seller.id);
    if (!isDelivery && !isSeller) throw new ForbiddenException();
    if (d.status === 'FAILED') { /* allowed from anywhere */ }
    else {
      const cur = FLOW.indexOf(sh.status), next = FLOW.indexOf(d.status);
      if (cur === -1 || next !== cur + 1) throw new BadRequestException(`Cannot go from ${sh.status} to ${d.status}`);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const s2 = await tx.shipment.update({ where: { id }, data: { status: d.status, events: { create: { status: d.status, note: d.note } } }, include: { events: { orderBy: { at: 'asc' } } } });
      if (d.status === 'DELIVERED') await tx.orderItem.updateMany({ where: { orderId: sh.orderId }, data: { fulfilment: 'DELIVERED' } });
      return s2;
    });
    const labels: Record<string, string> = { PICKED_UP: 'تم الاستلام من البائع', IN_TRANSIT: 'الشحنة في الطريق', OUT_FOR_DELIVERY: 'الشحنة خرجت للتوصيل', DELIVERED: 'تم التوصيل', FAILED: 'فشلت محاولة التوصيل' };
    await notify(this.prisma, sh.order.userId, `تحديث الشحنة: ${sh.order.number}`, labels[d.status] ?? d.status, '/orders/' + sh.orderId);
    return updated;
  }

  // Delivery dashboard: shipments grouped by status, filterable, with order + address snapshot.
  @Get('delivery/shipments') @RequirePermissions('shipments:manage')
  async board(@Query('status') status?: string) {
    const rows = await this.prisma.shipment.findMany({ where: status ? { status } : {}, orderBy: { updatedAt: 'desc' }, take: 100,
      include: { order: { select: { number: true, address: true, total: true, user: { select: { fullName: true, phone: true, email: true } } } }, events: { orderBy: { at: 'desc' }, take: 1 } } });
    return rows;
  }
}
