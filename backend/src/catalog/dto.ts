import { IsArray, IsInt, IsNumber, IsObject, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export class CategoryDto {
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() nameAr?: string;
  @Matches(SLUG) slug!: string;
  @IsOptional() @IsString() parentId?: string;
  @IsOptional() @IsUrl() imageUrl?: string;
  @IsOptional() @IsString() imageCredit?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) commissionRate?: number;
}
export class BrandDto {
  @IsString() @MinLength(2) name!: string;
  @Matches(SLUG) slug!: string;
  @IsOptional() @IsUrl() logoUrl?: string;
}
export class ImageDto {
  @IsUrl() url!: string;
  @IsOptional() @IsString() alt?: string;
  @IsString() @MinLength(2) credit!: string; // licensed photos must carry attribution
}
export class VariantDto {
  @IsString() @MinLength(2) @MaxLength(60) sku!: string;
  @IsString() @MinLength(1) name!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) price!: number;
  @IsOptional() @IsObject() attributes?: Record<string, string>;
  @IsOptional() @IsInt() @Min(0) initialStock?: number;
}
export class CreateProductDto {
  @IsString() @MinLength(2) @MaxLength(200) name!: string;
  @Matches(SLUG) slug!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsString() categoryId!: string;
  @IsOptional() @IsString() brandId?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => ImageDto) images!: ImageDto[];
  @IsArray() @ValidateNested({ each: true }) @Type(() => VariantDto) variants!: VariantDto[];
}
export class UpdateProductDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() brandId?: string;
}
export class StockDto {
  @IsInt() delta!: number;
  @IsString() @MinLength(3) reason!: string;
}
export class RejectDto { @IsString() @MinLength(3) reason!: string; }
