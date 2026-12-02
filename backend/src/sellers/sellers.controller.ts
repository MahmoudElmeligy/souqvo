import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { IsIn, IsNumber, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';

class SellerRegisterDto {
  @IsString() @MinLength(2) @MaxLength(120) businessName!: string;
  @IsString() @MinLength(2) @MaxLength(80) storeName!: string;
  @IsString() @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'slug must be lowercase letters, digits and dashes' }) @MaxLength(60) slug!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
class DocumentDto {
  @IsIn(['COMMERCIAL_REGISTER', 'TAX_CARD', 'NATIONAL_ID']) type!: string;
  @IsUrl() fileUrl!: string;
}
class RejectDto { @IsString() @MinLength(3) reason!: string; }
class CommissionDto { @IsNumber() @Min(0) @Max(100) rate!: number; }

@Controller()
export class SellersController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  // Any logged-in user can apply. Status starts PENDING; SELLER role is given only on approval.
  @Post('sellers/register')
  async register(@CurrentUser() u: any, @Body() d: SellerRegisterDto) {
    if (await this.prisma.seller.findUnique({ where: { userId: u.id } })) throw new ConflictException('Already applied');
    if (await this.prisma.store.findUnique({ where: { slug: d.slug } })) throw new ConflictException('Store slug taken');
    const seller = await this.prisma.seller.create({
      data: { userId: u.id, businessName: d.businessName, store: { create: { name: d.storeName, slug: d.slug, description: d.description } } },
      include: { store: true },
    });
    await this.audit.log('seller.register', { userId: u.id, entity: 'seller', entityId: seller.id });
    return seller;
  }

  @Get('sellers/me')
  async me(@CurrentUser() u: any) {
    const s = await this.prisma.seller.findUnique({ where: { userId: u.id }, include: { store: true, documents: true } });
    if (!s) throw new NotFoundException('Not a seller');
    return s;
  }

  @Post('sellers/me/documents')
  async addDoc(@CurrentUser() u: any, @Body() d: DocumentDto) {
    const s = await this.prisma.seller.findUnique({ where: { userId: u.id } });
    if (!s) throw new NotFoundException('Not a seller');
    return this.prisma.sellerDocument.create({ data: { sellerId: s.id, type: d.type, fileUrl: d.fileUrl } });
  }

  // ----- Admin side -----
  @Get('admin/sellers') @RequirePermissions('sellers:approve')
  adminList(@Query('status') status?: string) {
    return this.prisma.seller.findMany({ where: status ? { status: status as any } : {}, include: { store: true, documents: true }, orderBy: { createdAt: 'asc' } });
  }

  @Patch('admin/sellers/:id/approve') @RequirePermissions('sellers:approve')
  async approve(@Param('id') id: string, @CurrentUser() actor: any) {
    const s = await this.prisma.seller.findUnique({ where: { id }, include: { documents: true } });
    if (!s) throw new NotFoundException();
    if (s.status === 'APPROVED') return s;
    // Verification rule: at least one document, and all documents must be verified by an admin first.
    if (s.documents.length === 0) throw new BadRequestException('Seller has no documents');
    if (s.documents.some((x) => !x.verified)) throw new BadRequestException('Verify all documents first');
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: 'SELLER' } });
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.userRole.upsert({ where: { userId_roleId: { userId: s.userId, roleId: role.id } }, update: {}, create: { userId: s.userId, roleId: role.id } });
      return tx.seller.update({ where: { id }, data: { status: 'APPROVED', approvedAt: new Date(), rejectionReason: null } });
    });
    await this.audit.log('seller.approve', { userId: actor.id, entity: 'seller', entityId: id });
    return updated;
  }

  @Patch('admin/sellers/:id/reject') @RequirePermissions('sellers:approve')
  async reject(@Param('id') id: string, @Body() d: RejectDto, @CurrentUser() actor: any) {
    const s = await this.prisma.seller.findUnique({ where: { id } });
    if (!s) throw new NotFoundException();
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: 'SELLER' } });
    const [updated] = await this.prisma.$transaction([
      this.prisma.seller.update({ where: { id }, data: { status: 'REJECTED', rejectionReason: d.reason } }),
      this.prisma.userRole.deleteMany({ where: { userId: s.userId, roleId: role.id } }),
    ]);
    await this.audit.log('seller.reject', { userId: actor.id, entity: 'seller', entityId: id, metadata: { reason: d.reason } });
    return updated;
  }

  @Patch('admin/sellers/:id/documents/:docId/verify') @RequirePermissions('sellers:approve')
  async verifyDoc(@Param('id') id: string, @Param('docId') docId: string) {
    const r = await this.prisma.sellerDocument.updateMany({ where: { id: docId, sellerId: id }, data: { verified: true } });
    if (r.count === 0) throw new NotFoundException();
    return { ok: true };
  }

  @Patch('admin/sellers/:id/commission') @RequirePermissions('finance:manage')
  async commission(@Param('id') id: string, @Body() d: CommissionDto, @CurrentUser() actor: any) {
    const s = await this.prisma.seller.update({ where: { id }, data: { commissionRate: d.rate } }).catch(() => null);
    if (!s) throw new NotFoundException();
    await this.audit.log('seller.commission', { userId: actor.id, entity: 'seller', entityId: id, metadata: { rate: d.rate } });
    return s;
  }
}
