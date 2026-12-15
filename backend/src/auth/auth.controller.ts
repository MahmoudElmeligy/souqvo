import { Body, Controller, Delete, Get, Headers, HttpCode, Ip, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { rateLimit } from '../common/security/limits';
import { AuthService } from './auth.service';
import { CurrentUser, Public } from '../common/decorators';
import { EmailDto, LoginDto, RefreshDto, RegisterDto, ResetPasswordDto, TokenDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Public() @Post('register') @Throttle({ default: { limit: rateLimit(10), ttl: 600000 } }) register(@Body() d: RegisterDto, @Ip() ip: string) { return this.auth.register(d, ip); }
  @Public() @Post('verify-email') @HttpCode(200) @Throttle({ default: { limit: rateLimit(20), ttl: 60000 } }) verify(@Body() d: TokenDto) { return this.auth.verifyEmail(d.token); }
  @Public() @Post('login') @HttpCode(200) @Throttle({ default: { limit: 20, ttl: 60000 } })
  login(@Body() d: LoginDto, @Ip() ip: string, @Headers('user-agent') ua?: string) { return this.auth.login(d.email, d.password, ip, ua).then(({ _rowId, ...t }) => t); }
  @Public() @Post('refresh') @HttpCode(200) @Throttle({ default: { limit: rateLimit(60), ttl: 60000 } }) refresh(@Body() d: RefreshDto) { return this.auth.refresh(d.refreshToken); }
  @Public() @Post('logout') @HttpCode(200) @Throttle({ default: { limit: rateLimit(60), ttl: 60000 } }) logout(@Body() d: RefreshDto) { return this.auth.logout(d.refreshToken); }
  @Public() @Post('forgot-password') @HttpCode(200) @Throttle({ default: { limit: rateLimit(5), ttl: 900000 } }) forgot(@Body() d: EmailDto) { return this.auth.forgotPassword(d.email); }
  @Public() @Post('reset-password') @HttpCode(200) @Throttle({ default: { limit: rateLimit(10), ttl: 900000 } }) reset(@Body() d: ResetPasswordDto) { return this.auth.resetPassword(d.token, d.password); }
  // The devices this account is signed in on, and the ways to end them.
  @Get('sessions') sessions(@CurrentUser() u: any) { return this.auth.sessions(u.id, u.sessionId); }
  @Delete('sessions') @Throttle({ default: { limit: rateLimit(10), ttl: 600000 } })
  revokeOthers(@CurrentUser() u: any, @Ip() ip: string) { return this.auth.revokeOtherSessions(u.id, u.sessionId, ip); }
  @Delete('sessions/:familyId') @Throttle({ default: { limit: 30, ttl: 600000 } })
  revokeOne(@CurrentUser() u: any, @Param('familyId') familyId: string, @Ip() ip: string) { return this.auth.revokeSession(u.id, familyId, ip); }
  @Get('me') me(@CurrentUser() u: any) { return { id: u.id, email: u.email, emailVerified: u.emailVerified, roles: u.roles, permissions: [...u.permissions] }; }
}
