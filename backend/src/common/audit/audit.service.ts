import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Writes security-relevant events (login, register, role changes...) to audit_logs.
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}
  async log(action: string, p: { userId?: string; entity?: string; entityId?: string; metadata?: any; ip?: string } = {}) {
    await this.prisma.auditLog.create({ data: { action, ...p } });
  }
}
