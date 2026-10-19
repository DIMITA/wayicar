import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../../common/auth/roles.guard';
import { OtpModule } from '../otp/otp.module';
import { UsersCoreModule } from '../users/users-core.module';
import { AccessTokenGuard } from './access-token.guard';
import { AuthController } from './auth.controller';
import { Session } from './entities/session.entity';
import { LoginService } from './login.service';
import { PasswordManagementService } from './password-management.service';
import { PasswordService } from './password.service';
import { RegistrationService } from './registration.service';
import { SessionService } from './session.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session]),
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
  controllers: [AuthController],
  providers: [
    PasswordService,
    SessionService,
    RegistrationService,
    LoginService,
    PasswordManagementService,
    { provide: APP_GUARD, useClass: AccessTokenGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [PasswordService, SessionService, PasswordManagementService],
})
export class AuthModule {}
