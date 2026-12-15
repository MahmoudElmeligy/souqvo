import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../common/prisma/prisma.service';
import { Public, RequirePermissions } from '../common/decorators';

export class BannerDto {
  @IsString() @IsNotEmpty() @MaxLength(120) title!: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsString() linkUrl?: string;
  @IsOptional() @IsString() position?: 'HOME_STRIP' | 'HOME_TOP';
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() startsAt?: string;
  @IsOptional() @IsString() endsAt?: string;
}

export class CampaignDto {
  @IsString() @IsNotEmpty() @MaxLength(80) slug!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) title!: string;
  @IsOptional() @IsString() @MaxLength(400) description?: string;
  @IsOptional() @IsString() @MaxLength(40) badgeText?: string;
  @IsOptional() @IsString() linkUrl?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() startsAt?: string;
  @IsOptional() @IsString() endsAt?: string;
}

export class PageDto {
  @IsString() @IsNotEmpty() @MaxLength(80) slug!: string;
  @IsString() @IsNotEmpty() @MaxLength(160) title!: string;
  @IsString() @IsNotEmpty() body!: string;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class SettingsDto {
  @IsNotEmpty() values!: Record<string, string>;
}

/** Keys that are safe to expose on the storefront. */
const PUBLIC_SETTING_KEYS = ['siteTagline', 'announcement', 'supportEmail', 'freeShippingThreshold', 'currency'];

const now = () => new Date();
const liveWindow = (row: { startsAt?: Date | null; endsAt?: Date | null }) =>
  (!row.startsAt || row.startsAt <= now()) && (!row.endsAt || row.endsAt >= now());

@Controller()
export class PlatformController {
  constructor(private prisma: PrismaService) {}

  // ---------- public storefront ----------
  @Public() @Get('banners')
  async banners() {
    const rows = await this.prisma.banner.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
    return rows.filter(liveWindow);
  }

  @Public() @Get('campaigns')
  async campaigns() {
    const rows = await this.prisma.campaign.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    return rows.filter(liveWindow);
  }

  @Public() @Get('pages/:slug')
  async page(@Param('slug') slug: string) {
    const p = await this.prisma.page.findUnique({ where: { slug } });
    if (!p || !p.isPublished) throw new NotFoundException('page not found');
    return { slug: p.slug, title: p.title, body: p.body, updatedAt: p.updatedAt };
  }

  @Public() @Get('settings')
  async publicSettings() {
    const rows = await this.prisma.setting.findMany({ where: { key: { in: PUBLIC_SETTING_KEYS } } });
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  // ---------- admin: banners ----------
  @Get('admin/banners') @RequirePermissions('settings:manage')
  allBanners() { return this.prisma.banner.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }); }

  @Post('admin/banners') @RequirePermissions('settings:manage')
  createBanner(@Body() d: BannerDto) {
    return this.prisma.banner.create({ data: { ...d, startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null } });
  }

  @Patch('admin/banners/:id') @RequirePermissions('settings:manage')
  updateBanner(@Param('id') id: string, @Body() d: Partial<BannerDto>) {
    return this.prisma.banner.update({ where: { id }, data: { ...d, startsAt: d.startsAt ? new Date(d.startsAt) : undefined, endsAt: d.endsAt ? new Date(d.endsAt) : undefined } });
  }

  @Delete('admin/banners/:id') @RequirePermissions('settings:manage')
  async deleteBanner(@Param('id') id: string) { await this.prisma.banner.delete({ where: { id } }); return { deleted: true }; }

  // ---------- admin: campaigns ----------
  @Get('admin/campaigns') @RequirePermissions('settings:manage')
  allCampaigns() { return this.prisma.campaign.findMany({ orderBy: { createdAt: 'desc' } }); }

  @Post('admin/campaigns') @RequirePermissions('settings:manage')
  createCampaign(@Body() d: CampaignDto) {
    return this.prisma.campaign.create({ data: { ...d, startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null } });
  }

  @Patch('admin/campaigns/:id') @RequirePermissions('settings:manage')
  updateCampaign(@Param('id') id: string, @Body() d: Partial<CampaignDto>) {
    return this.prisma.campaign.update({ where: { id }, data: { ...d, startsAt: d.startsAt ? new Date(d.startsAt) : undefined, endsAt: d.endsAt ? new Date(d.endsAt) : undefined } });
  }

  @Delete('admin/campaigns/:id') @RequirePermissions('settings:manage')
  async deleteCampaign(@Param('id') id: string) { await this.prisma.campaign.delete({ where: { id } }); return { deleted: true }; }

  // ---------- admin: pages ----------
  @Get('admin/pages') @RequirePermissions('settings:manage')
  allPages() { return this.prisma.page.findMany({ orderBy: { slug: 'asc' } }); }

  @Post('admin/pages') @RequirePermissions('settings:manage')
  createPage(@Body() d: PageDto) { return this.prisma.page.create({ data: d }); }

  @Patch('admin/pages/:id') @RequirePermissions('settings:manage')
  updatePage(@Param('id') id: string, @Body() d: Partial<PageDto>) { return this.prisma.page.update({ where: { id }, data: d }); }

  @Delete('admin/pages/:id') @RequirePermissions('settings:manage')
  async deletePage(@Param('id') id: string) { await this.prisma.page.delete({ where: { id } }); return { deleted: true }; }

  // ---------- admin: general settings ----------
  @Get('admin/settings') @RequirePermissions('settings:manage')
  allSettings() { return this.prisma.setting.findMany({ orderBy: { key: 'asc' } }); }

  @Patch('admin/settings') @RequirePermissions('settings:manage')
  async saveSettings(@Body() d: SettingsDto) {
    const entries = Object.entries(d.values ?? {});
    for (const [key, value] of entries) {
      await this.prisma.setting.upsert({ where: { key }, update: { value: String(value) }, create: { key, value: String(value) } });
    }
    return this.prisma.setting.findMany({ orderBy: { key: 'asc' } });
  }
}
