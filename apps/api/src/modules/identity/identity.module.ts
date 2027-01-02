import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuditService } from '../../shared/audit.service';
import { AuthController } from './presentation/auth.controller';
import { UsersController } from './presentation/users.controller';
import { RolesController } from './presentation/roles.controller';
import { AuthService } from './application/auth.service';
import { RolesService } from './application/roles.service';
import { PermissionResolverService } from './application/permission-resolver.service';
import { JwtStrategy } from './infrastructure/jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') ?? 'local-dev-only-change-me',
        signOptions: { expiresIn: 60 * 60 * 8 },
      }),
    }),
  ],
  controllers: [AuthController, UsersController, RolesController],
  providers: [AuthService, RolesService, PermissionResolverService, JwtStrategy, AuditService],
  exports: [AuthService, RolesService, PermissionResolverService],
})
export class IdentityModule {}
