import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CurrentUser } from '../common/decorators';

class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) fullName?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() @MaxLength(500) bio?: string;
  @IsOptional() @IsIn(['ar', 'en']) language?: string;
}
class AddressDto {
  @IsOptional() @IsString() label?: string;
  @IsString() fullName!: string;
  @IsString() phone!: string;
  @IsString() governorate!: string;
  @IsString() city!: string;
  @IsString() street!: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

@Controller()
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @Get('users/me/profile')
  async profile(@CurrentUser() u: any) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id }, include: { profile: true } });
    return { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone, profile: user.profile };
  }

  @Put('users/me/profile')
  async update(@CurrentUser() u: any, @Body() d: UpdateProfileDto) {
    const { bio, language, ...userFields } = d;
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: u.id }, data: userFields }),
      this.prisma.userProfile.upsert({ where: { userId: u.id }, update: { bio, language }, create: { userId: u.id, bio, language } }),
    ]);
    return this.profile(u);
  }

  @Get('users/me/addresses') list(@CurrentUser() u: any) { return this.prisma.address.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'asc' } }); }

  @Post('users/me/addresses')
  async add(@CurrentUser() u: any, @Body() d: AddressDto) {
    const first = (await this.prisma.address.count({ where: { userId: u.id } })) === 0;
    return this.prisma.$transaction(async (tx) => {
      const makeDefault = first || !!d.isDefault;
      if (makeDefault) await tx.address.updateMany({ where: { userId: u.id }, data: { isDefault: false } });
      return tx.address.create({ data: { ...d, isDefault: makeDefault, userId: u.id } });
    });
  }

  @Delete('users/me/addresses/:id')
  async remove(@CurrentUser() u: any, @Param('id') id: string) {
    // Ownership check: the where clause includes userId, so nobody can delete another user's address.
    const r = await this.prisma.address.deleteMany({ where: { id, userId: u.id } });
    if (r.count === 0) throw new NotFoundException();
    return { ok: true };
  }
}
