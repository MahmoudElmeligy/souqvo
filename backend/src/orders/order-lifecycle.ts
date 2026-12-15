import { PrismaService } from '../common/prisma/prisma.service';

/**
 * Close an order that will never be paid and give its reserved stock back.
 * Used by the expiry sweep, by an explicit cancel and by a payment attempt that
 * arrives after the reservation window closed.
 */
export async function closeUnpaidOrder(prisma: PrismaService, orderId: string, to: 'CANCELLED' | 'EXPIRED') {
  return prisma.$transaction(async (tx) => {
    const flipped = await tx.order.updateMany({ where: { id: orderId, status: 'PENDING_PAYMENT' }, data: { status: to } });
    if (flipped.count === 0) return false;
    const items = await tx.orderItem.findMany({ where: { orderId } });
    for (const i of items) {
      await tx.$executeRaw`UPDATE inventory SET reserved = reserved - ${i.quantity}, "updatedAt" = now() WHERE "variantId" = ${i.variantId} AND reserved >= ${i.quantity}`;
      await tx.inventoryMovement.create({ data: { variantId: i.variantId, delta: 0, reason: 'RELEASE', note: `order ${orderId} ${to}` } });
    }
    return true;
  });
}
