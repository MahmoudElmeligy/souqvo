import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Delete, Query } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { CurrentUser, Public, RequirePermissions } from '../common/decorators';
import { SORTS, searchProductIds } from './search';
import { BrandDto, CategoryDto, CreateProductDto, RejectDto, StockDto, UpdateProductDto, VariantDto } from './dto';

const productInclude = { images: { orderBy: { position: 'asc' as const } }, variants: { include: { inventory: true } }, category: true, brand: true, seller: { select: { store: { select: { name: true, slug: true } } } } };

@Controller()
export class CatalogController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  // ---------- Categories & brands ----------
  @Public() @Get('categories')
  async categories() {
    const all = await this.prisma.category.findMany({ orderBy: { name: 'asc' } });
    const byParent = new Map<string | null, any[]>();
    for (const c of all) byParent.set(c.parentId, [...(byParent.get(c.parentId) || []), c]);
    const build = (pid: string | null): any[] => (byParent.get(pid) || []).map((c) => ({ ...c, children: build(c.id) }));
    return build(null);
  }

  @Post('admin/categories') @RequirePermissions('products:moderate')
  async addCategory(@Body() d: CategoryDto) {
    if (await this.prisma.category.findUnique({ where: { slug: d.slug } })) throw new ConflictException('Slug taken');
    if (d.parentId && !(await this.prisma.category.findUnique({ where: { id: d.parentId } }))) throw new BadRequestException('Parent not found');
    return this.prisma.category.create({ data: d });
  }

  @Public() @Get('brands')
  async brands() {
    const brands = await this.prisma.brand.findMany({ orderBy: { name: 'asc' } });
    const counts = await this.prisma.product.groupBy({ by: ['brandId'], where: { status: 'APPROVED', deletedAt: null }, _count: { _all: true } });
    const byBrand = new Map(counts.map((c) => [c.brandId, c._count._all]));
    return brands.map((b) => ({ ...b, products: byBrand.get(b.id) ?? 0 }));
  }

  @Public() @Get('stores')
  async stores() {
    const stores = await this.prisma.store.findMany({ where: { seller: { status: 'APPROVED' } }, orderBy: { name: 'asc' } });
    const counts = await this.prisma.product.groupBy({ by: ['sellerId'], where: { status: 'APPROVED', deletedAt: null }, _count: { _all: true } });
    const bySeller = new Map(counts.map((c) => [c.sellerId, c._count._all]));
    return stores.map((s) => ({ name: s.name, slug: s.slug, description: s.description, logoUrl: s.logoUrl, bannerUrl: s.bannerUrl, themeColor: s.themeColor, products: bySeller.get(s.sellerId) ?? 0 }));
  }

  @Public() @Get('stores/:slug')
  async store(@Param('slug') slug: string) {
    const store = await this.prisma.store.findFirst({ where: { slug, seller: { status: 'APPROVED' } } });
    if (!store) throw new NotFoundException('Store not found');
    const products = await this.prisma.product.findMany({ where: { sellerId: store.sellerId, status: 'APPROVED', deletedAt: null }, include: productInclude, orderBy: { createdAt: 'desc' } });
    return { store: { name: store.name, slug: store.slug, description: store.description, logoUrl: store.logoUrl, bannerUrl: store.bannerUrl, themeColor: store.themeColor }, products };
  }

  @Post('admin/brands') @RequirePermissions('products:moderate')
  async addBrand(@Body() d: BrandDto) {
    if (await this.prisma.brand.findFirst({ where: { OR: [{ slug: d.slug }, { name: d.name }] } })) throw new ConflictException('Brand exists');
    return this.prisma.brand.create({ data: d });
  }

  // ---------- Public catalog (approved only) ----------
  @Public() @Get('products')
  async list(@Query() qs: Record<string, string>) {
    const take = Math.min(Math.max(parseInt(qs.limit) || 20, 1), 50);
    const page = Math.max(parseInt(qs.page) || 1, 1);
    const num = (v?: string) => (v !== undefined && v !== '' && !isNaN(Number(v)) ? Number(v) : undefined);
    const sort = SORTS.includes(qs.sort as any) ? qs.sort : 'newest';
    const { ids, total } = await searchProductIds(this.prisma, {
      q: qs.q?.slice(0, 100), category: qs.category, brand: qs.brand, minPrice: num(qs.minPrice), maxPrice: num(qs.maxPrice),
      inStock: qs.inStock === 'true', sort, take, skip: (page - 1) * take,
    });
    const found = await this.prisma.product.findMany({ where: { id: { in: ids } }, include: productInclude });
    const items = ids.map(id => found.find(f => f.id === id)!).filter(Boolean);
    return { items, total, page, pageSize: take, sort };
  }

  /** Autocomplete: top matching product names (public, approved only). */
  @Public() @Get('search/suggest')
  async suggest(@Query('q') q = '') {
    if (q.trim().length < 2) return { suggestions: [] };
    const { ids } = await searchProductIds(this.prisma, { q: q.slice(0, 50), take: 8, skip: 0, sort: 'name' });
    const rows = await this.prisma.product.findMany({ where: { id: { in: ids } }, select: { name: true, slug: true } });
    return { suggestions: rows };
  }

  /** Filter facets for the public catalog: brands and price range. */
  @Public() @Get('search/facets')
  async facets() {
    const [brands, price] = await Promise.all([
      this.prisma.brand.findMany({ where: { products: { some: { status: 'APPROVED', deletedAt: null } } }, select: { name: true, slug: true }, orderBy: { name: 'asc' } }),
      this.prisma.productVariant.aggregate({ where: { isActive: true, product: { status: 'APPROVED', deletedAt: null } }, _min: { price: true }, _max: { price: true } }),
    ]);
    return { brands, minPrice: price._min.price, maxPrice: price._max.price };
  }

  @Public() @Get('products/:slug')
  async bySlug(@Param('slug') slug: string) {
    const p = await this.prisma.product.findFirst({ where: { slug, status: 'APPROVED', deletedAt: null }, include: productInclude });
    if (!p) throw new NotFoundException();
    return p;
  }

  // ---------- Seller side (only the owner, only an APPROVED seller) ----------
  private async mySeller(userId: string) {
    const s = await this.prisma.seller.findUnique({ where: { userId } });
    if (!s || s.status !== 'APPROVED') throw new ForbiddenException('Approved seller required');
    return s;
  }
  private async ownProduct(userId: string, id: string) {
    const s = await this.mySeller(userId);
    const p = await this.prisma.product.findFirst({ where: { id, sellerId: s.id, deletedAt: null } });
    if (!p) throw new NotFoundException(); // 404 (not 403) so other sellers' ids are not revealed
    return p;
  }

  @Post('seller/products') @RequirePermissions('products:manage_own')
  async create(@CurrentUser() u: any, @Body() d: CreateProductDto) {
    const seller = await this.mySeller(u.id);
    if (d.variants.length === 0) throw new BadRequestException('At least one variant');
    if (new Set(d.variants.map((v) => v.sku)).size !== d.variants.length) throw new BadRequestException('Duplicate SKU in request');
    if (!(await this.prisma.category.findUnique({ where: { id: d.categoryId } }))) throw new BadRequestException('Category not found');
    if (d.brandId && !(await this.prisma.brand.findUnique({ where: { id: d.brandId } }))) throw new BadRequestException('Brand not found');
    if (await this.prisma.product.findUnique({ where: { slug: d.slug } })) throw new ConflictException('Slug taken');
    if (await this.prisma.productVariant.findFirst({ where: { sku: { in: d.variants.map((v) => v.sku) } } })) throw new ConflictException('SKU taken');
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          sellerId: seller.id, name: d.name, slug: d.slug, description: d.description, categoryId: d.categoryId, brandId: d.brandId,
          images: { create: d.images.map((i, position) => ({ ...i, position })) },
        },
      });
      for (const v of d.variants) {
        const { initialStock = 0, ...rest } = v;
        const variant = await tx.productVariant.create({ data: { ...rest, productId: p.id, inventory: { create: { quantity: initialStock } } } });
        if (initialStock > 0) await tx.inventoryMovement.create({ data: { variantId: variant.id, delta: initialStock, reason: 'INITIAL', createdBy: u.id } });
      }
      return tx.product.findUniqueOrThrow({ where: { id: p.id }, include: productInclude });
    });
  }

  @Get('seller/products') @RequirePermissions('products:manage_own')
  async mine(@CurrentUser() u: any) {
    const s = await this.mySeller(u.id);
    return this.prisma.product.findMany({ where: { sellerId: s.id, deletedAt: null }, include: productInclude, orderBy: { createdAt: 'desc' } });
  }

  @Patch('seller/products/:id') @RequirePermissions('products:manage_own')
  async update(@CurrentUser() u: any, @Param('id') id: string, @Body() d: UpdateProductDto) {
    const p = await this.ownProduct(u.id, id);
    // Editing an approved product sends it back to review (price/content could change after approval).
    return this.prisma.product.update({ where: { id }, data: { ...d, status: p.status === 'APPROVED' ? 'PENDING' : p.status } });
  }

  @Post('seller/products/:id/variants') @RequirePermissions('products:manage_own')
  async addVariant(@CurrentUser() u: any, @Param('id') id: string, @Body() d: VariantDto) {
    await this.ownProduct(u.id, id);
    if (await this.prisma.productVariant.findUnique({ where: { sku: d.sku } })) throw new ConflictException('SKU taken');
    const { initialStock = 0, ...rest } = d;
    return this.prisma.productVariant.create({ data: { ...rest, productId: id, inventory: { create: { quantity: initialStock } } }, include: { inventory: true } });
  }

  @Post('seller/products/:id/submit') @RequirePermissions('products:manage_own')
  async submit(@CurrentUser() u: any, @Param('id') id: string) {
    const p = await this.ownProduct(u.id, id);
    if (p.status === 'APPROVED') throw new BadRequestException('Already approved');
    const images = await this.prisma.productImage.count({ where: { productId: id } });
    if (images === 0) throw new BadRequestException('Add at least one image');
    return this.prisma.product.update({ where: { id }, data: { status: 'PENDING', rejectionReason: null } });
  }

  @Delete('seller/products/:id') @RequirePermissions('products:manage_own')
  async remove(@CurrentUser() u: any, @Param('id') id: string) {
    await this.ownProduct(u.id, id);
    await this.prisma.product.update({ where: { id }, data: { deletedAt: new Date() } }); // soft delete keeps order history valid later
    return { ok: true };
  }

  // Stock changes are recorded as movements (audit trail) and can never go below zero.
  @Post('seller/variants/:variantId/stock') @RequirePermissions('products:manage_own')
  async stock(@CurrentUser() u: any, @Param('variantId') variantId: string, @Body() d: StockDto) {
    const s = await this.mySeller(u.id);
    const v = await this.prisma.productVariant.findFirst({ where: { id: variantId, product: { sellerId: s.id, deletedAt: null } } });
    if (!v) throw new NotFoundException();
    return this.prisma.$transaction(async (tx) => {
      // Atomic conditional update: succeeds only if the result stays >= reserved (no negative/oversold stock).
      const rows = await tx.$executeRaw`UPDATE inventory SET quantity = quantity + ${d.delta}, "updatedAt" = now() WHERE "variantId" = ${variantId} AND quantity + ${d.delta} >= reserved`;
      if (rows === 0) throw new BadRequestException('Stock cannot go below reserved quantity');
      await tx.inventoryMovement.create({ data: { variantId, delta: d.delta, reason: d.delta > 0 ? 'RESTOCK' : 'ADJUSTMENT', note: d.reason, createdBy: u.id } });
      return tx.inventory.findUniqueOrThrow({ where: { variantId } });
    });
  }

  // ---------- Admin moderation ----------
  @Get('admin/products') @RequirePermissions('products:moderate')
  moderationQueue(@Query('status') status = 'PENDING') {
    return this.prisma.product.findMany({ where: { status: status as any, deletedAt: null }, include: productInclude, orderBy: { createdAt: 'asc' } });
  }

  @Patch('admin/products/:id/approve') @RequirePermissions('products:moderate')
  async approve(@Param('id') id: string, @CurrentUser() a: any) {
    const p = await this.prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!p) throw new NotFoundException();
    if (p.status !== 'PENDING') throw new BadRequestException('Only pending products can be approved');
    await this.audit.log('product.approve', { userId: a.id, entity: 'product', entityId: id });
    return this.prisma.product.update({ where: { id }, data: { status: 'APPROVED', rejectionReason: null } });
  }

  @Patch('admin/products/:id/reject') @RequirePermissions('products:moderate')
  async reject(@Param('id') id: string, @Body() d: RejectDto, @CurrentUser() a: any) {
    const p = await this.prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!p) throw new NotFoundException();
    await this.audit.log('product.reject', { userId: a.id, entity: 'product', entityId: id, metadata: { reason: d.reason } });
    return this.prisma.product.update({ where: { id }, data: { status: 'REJECTED', rejectionReason: d.reason } });
  }
}
