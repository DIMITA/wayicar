import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc01Accounts1792444979239 implements MigrationInterface {
  name = 'Mfc01Accounts1792444979239';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
    await queryRunner.query(
      `CREATE TABLE "security_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid, "type" character varying(40) NOT NULL, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ip" character varying(64), "userAgent" character varying(255), "result" character varying(10) NOT NULL, "actorId" uuid, "metadata" jsonb NOT NULL DEFAULT '{}', CONSTRAINT "PK_6fc100d6700780737348df0d3ae" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0e2b474f1669d4eff040d31f25" ON "security_events"  ("userId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('DRIVER', 'OWNER', 'SUPPORT', 'ADMIN')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_status" AS ENUM('ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'DELETED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "phone" character varying(20) NOT NULL, "phoneVerifiedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "email" citext NOT NULL, "emailVerifiedAt" TIMESTAMP WITH TIME ZONE, "pendingEmail" citext, "passwordHash" character varying(255) NOT NULL, "passwordChangedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "firstName" character varying(100) NOT NULL, "lastName" character varying(100) NOT NULL, "birthDate" date, "address" character varying(255), "city" character varying(100), "secondaryPhone" character varying(20), "photoUrl" character varying(500), "roles" "public"."user_role" array NOT NULL, "status" "public"."user_status" NOT NULL DEFAULT 'ACTIVE', "kycStatus" character varying(30) NOT NULL DEFAULT 'NOT_STARTED', "failedLoginCount" integer NOT NULL DEFAULT '0', "lockedUntil" TIMESTAMP WITH TIME ZONE, "statusReason" text, "suspendedUntil" TIMESTAMP WITH TIME ZONE, "termsAcceptedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "termsVersion" character varying(20) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_email_active" ON "users"  ("email") WHERE status <> 'DELETED'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_phone_active" ON "users"  ("phone") WHERE status <> 'DELETED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_preferences" ("userId" uuid NOT NULL, "language" character varying(2) NOT NULL DEFAULT 'fr', "notificationChannels" jsonb NOT NULL, "privacy" jsonb NOT NULL, "gpsAllowed" boolean NOT NULL DEFAULT false, "cookiesAccepted" boolean NOT NULL DEFAULT false, "search" jsonb NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b6202d1cacc63a0b9c8dac2abd4" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "refreshTokenHash" character varying(64) NOT NULL, "ip" character varying(64), "userAgent" character varying(255), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lastUsedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "revocationReason" character varying(30), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9196001b8dcee41be3c82a1e20" ON "sessions"  ("userId", "revokedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "otp_codes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid, "destination" citext NOT NULL, "purpose" character varying(30) NOT NULL, "channel" character varying(10) NOT NULL, "codeHash" character varying(64) NOT NULL, "salt" character varying(32) NOT NULL, "issuedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "maxAttempts" integer NOT NULL, "status" character varying(20) NOT NULL, CONSTRAINT "PK_9d0487965ac1837d57fec4d6a26" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_908db624645b07ed765b3352d7" ON "otp_codes"  ("destination", "purpose", "issuedAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user_preferences" ADD CONSTRAINT "FK_b6202d1cacc63a0b9c8dac2abd4" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD CONSTRAINT "FK_57de40bc620f456c7311aa3a1e6" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessions" DROP CONSTRAINT "FK_57de40bc620f456c7311aa3a1e6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_preferences" DROP CONSTRAINT "FK_b6202d1cacc63a0b9c8dac2abd4"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_908db624645b07ed765b3352d7"`);
    await queryRunner.query(`DROP TABLE "otp_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_9196001b8dcee41be3c82a1e20"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP TABLE "user_preferences"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_phone_active"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_email_active"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_status"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0e2b474f1669d4eff040d31f25"`);
    await queryRunner.query(`DROP TABLE "security_events"`);
  }
}
