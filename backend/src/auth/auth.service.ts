import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../common/audit/audit.service';
import { MailService } from '../mail/mail.service';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const rand = () => randomBytes(32).toString('base64url');
const days = (n: number) => new Date(Date.now() + n * 86400_000);

// Guessing protection that follows the account, not the IP: a botnet spread over
// many addresses still gets a handful of tries per email before it is shut out.
const LOCKOUT_AFTER = Number(process.env.AUTH_LOCKOUT_AFTER ?? 8);
const LOCKOUT_WINDOW_MINUTES = Number(process.env.AUTH_LOCKOUT_WINDOW_MINUTES ?? 15);

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService, private audit: AuditService, private mail: MailService) {}

  async register(d: { email: string; password: string; fullName: string; phone?: string }, ip?: string) {
    const email = d.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Email already registered');
    const customer = await this.prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
    const user = await this.prisma.user.create({
      data: {
        email, fullName: d.fullName, phone: d.phone,
        passwordHash: await argon2.hash(d.password),
        roles: customer ? { create: { roleId: customer.id } } : undefined,
      },
    });
    await this.sendVerification(user.id, email);
    await this.audit.log('auth.register', { userId: user.id, ip });
    return { id: user.id, email: user.email, fullName: user.fullName };
  }

  private async sendVerification(userId: string, email: string) {
    const token = rand();
    await this.prisma.emailVerificationToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: days(1) } });
    await this.mail.send(email, 'Verify your email', `token=${token}`);
  }

  async verifyEmail(token: string) {
    const t = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!t || t.usedAt || t.expiresAt < new Date()) throw new BadRequestException('Invalid or expired token');
    await this.prisma.$transaction([
      this.prisma.emailVerificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: t.userId }, data: { emailVerified: true } }),
    ]);
    return { verified: true };
  }

  async login(email: string, password: string, ip?: string, userAgent?: string) {
    const address = email.toLowerCase();
    const since = new Date(Date.now() - LOCKOUT_WINDOW_MINUTES * 60_000);
    const recentFailures = await this.prisma.auditLog.count({
      where: { action: 'auth.login_failed', createdAt: { gt: since }, metadata: { path: ['email'], equals: address } },
    });
    if (recentFailures >= LOCKOUT_AFTER) {
      await this.audit.log('auth.login_locked', { metadata: { email: address, failures: recentFailures }, ip });
      throw new HttpException('Too many failed attempts, try again later', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.prisma.user.findUnique({ where: { email: address } });
    // Same error for unknown email and wrong password: do not reveal which emails exist.
    const ok = user && user.isActive && !user.deletedAt && (await argon2.verify(user.passwordHash, password));
    if (!ok || !user) { await this.audit.log('auth.login_failed', { metadata: { email: address }, ip }); throw new UnauthorizedException('Invalid credentials'); }
    await this.audit.log('auth.login', { userId: user.id, ip });
    return this.issue(user.id, randomUUID(), { ip, userAgent });
  }

  private async issue(userId: string, familyId: string, meta: { ip?: string; userAgent?: string } = {}) {
    const raw = rand();
    const row = await this.prisma.refreshToken.create({
      data: { userId, familyId, tokenHash: sha256(raw), expiresAt: days(Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30)), ip: meta.ip, userAgent: meta.userAgent?.slice(0, 300), lastUsedAt: new Date() },
    });
    // sid ties the access token to its session family, so a session can be listed as "this device".
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: familyId }, { secret: process.env.JWT_ACCESS_SECRET, expiresIn: (process.env.JWT_ACCESS_TTL || '15m') as any });
    return { accessToken, refreshToken: raw, _rowId: row.id };
  }

  /** One entry per live session (refresh-token family), newest first. */
  async sessions(userId: string, currentFamilyId?: string) {
    const rows = await this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    const byFamily = new Map<string, { id: string; createdAt: Date; lastUsedAt: Date | null; expiresAt: Date; ip: string | null; userAgent: string | null; current: boolean }>();
    for (const r of rows) {
      if (byFamily.has(r.familyId)) continue; // newest token of each family is the session
      byFamily.set(r.familyId, { id: r.familyId, createdAt: r.createdAt, lastUsedAt: r.lastUsedAt, expiresAt: r.expiresAt, ip: r.ip, userAgent: r.userAgent, current: r.familyId === currentFamilyId });
    }
    return [...byFamily.values()];
  }

  async revokeSession(userId: string, familyId: string, ip?: string) {
    const owned = await this.prisma.refreshToken.findFirst({ where: { userId, familyId } });
    if (!owned) throw new NotFoundException('Session not found');
    await this.prisma.refreshToken.updateMany({ where: { userId, familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.log('auth.session_revoked', { userId, metadata: { familyId }, ip });
    return { revoked: true };
  }

  async revokeOtherSessions(userId: string, currentFamilyId?: string, ip?: string) {
    const res = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(currentFamilyId ? { familyId: { not: currentFamilyId } } : {}) },
      data: { revokedAt: new Date() },
    });
    await this.audit.log('auth.sessions_revoked_all', { userId, metadata: { kept: currentFamilyId ?? null, revoked: res.count }, ip });
    return { revoked: res.count };
  }

  // Rotation: each refresh token works once. Reusing an old one means theft -> revoke the family.
  async refresh(raw: string) {
    const t = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(raw) } });
    if (!t) throw new UnauthorizedException('Invalid refresh token');
    if (t.revokedAt) {
      await this.prisma.refreshToken.updateMany({ where: { familyId: t.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.log('auth.refresh_reuse_detected', { userId: t.userId });
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    if (t.expiresAt < new Date()) throw new UnauthorizedException('Refresh token expired');
    const next = await this.issue(t.userId, t.familyId, { ip: t.ip ?? undefined, userAgent: t.userAgent ?? undefined });
    await this.prisma.refreshToken.update({ where: { id: t.id }, data: { revokedAt: new Date(), replacedBy: next._rowId } });
    return { accessToken: next.accessToken, refreshToken: next.refreshToken };
  }

  async logout(raw: string) {
    const t = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(raw) } });
    if (t) await this.prisma.refreshToken.updateMany({ where: { familyId: t.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user) {
      const token = rand();
      await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) } });
      await this.mail.send(user.email, 'Reset your password', `token=${token}`);
    }
    return { ok: true }; // always the same answer
  }

  async resetPassword(token: string, password: string) {
    const t = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!t || t.usedAt || t.expiresAt < new Date()) throw new BadRequestException('Invalid or expired token');
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: t.userId }, data: { passwordHash: await argon2.hash(password) } }),
      this.prisma.refreshToken.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.log('auth.password_reset', { userId: t.userId });
    return { ok: true };
  }
}
