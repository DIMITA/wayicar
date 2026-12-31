import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../../common/auth/roles.guard';
import { DelegationGuard } from '../fleet/delegation.guard';
import { FleetAction, FleetMember } from '../fleet/entities/fleet.entity';
import { OtpModule } from '../otp/otp.module';
import { UsersCoreModule } from '../users/users-core.module';
import { AccessTokenGuard } from './access-token.guard';
import { AuthController } from './auth.controller';
import { Session } from './entities/session.entity';
import { UserMfa } from './entities/user-mfa.entity';
import { LoginService } from './login.service';
import { MfaController } from './mfa.controller';
import { MfaService } from './mfa.service';
import { PasswordManagementService } from './password-management.service';
import { PasswordService } from './password.service';
import { RegistrationService } from './registration.service';
import { SessionService } from './session.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session, UserMfa, FleetMember, FleetAction]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { issuer: 'wayicar' },
        verifyOptions: { issuer: 'wayicar' },
      }),
    }),
    UsersCoreModule,
    OtpModule,
  ],
  controllers: [AuthController, MfaController],
  providers: [
    PasswordService,
    SessionService,
    RegistrationService,
    LoginService,
    MfaService,
    PasswordManagementService,
    { provide: APP_GUARD, useClass: AccessTokenGuard },
    { provide: APP_GUARD, useClass: DelegationGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [MfaService, PasswordService, SessionService, PasswordManagementService],
})
export class AuthModule {}
