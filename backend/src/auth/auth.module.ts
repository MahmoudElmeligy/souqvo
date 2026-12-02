import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { RbacController } from './rbac.controller';
import { AuditService } from '../common/audit/audit.service';

@Module({ imports: [JwtModule.register({})], controllers: [AuthController, RbacController], providers: [AuthService, AuditService], exports: [JwtModule, AuditService] })
export class AuthModule {}
