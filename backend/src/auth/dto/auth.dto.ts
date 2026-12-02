import { IsEmail, IsString, MinLength, MaxLength, IsOptional, Matches } from 'class-validator';

export class RegisterDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @MaxLength(72) @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'password must contain letters and digits' }) password!: string;
  @IsString() @MinLength(2) @MaxLength(100) fullName!: string;
  @IsOptional() @IsString() phone?: string;
}
export class LoginDto { @IsEmail() email!: string; @IsString() password!: string; }
export class RefreshDto { @IsString() refreshToken!: string; }
export class TokenDto { @IsString() token!: string; }
export class EmailDto { @IsEmail() email!: string; }
export class ResetPasswordDto {
  @IsString() token!: string;
  @IsString() @MinLength(8) @MaxLength(72) @Matches(/(?=.*[A-Za-z])(?=.*\d)/) password!: string;
}
export class AssignRoleDto { @IsString() roleName!: string; }
