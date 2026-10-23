import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc11Disputes1792722465774 implements MigrationInterface {
  name = 'Mfc11Disputes1792722465774';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "dispute_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "disputeId" uuid NOT NULL, "type" character varying(24) NOT NULL, "actorId" uuid, "actorRole" character varying(10) NOT NULL, "ipMasked" character varying(64), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_791ab0a705af485ff4e976fa78c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_47a5c97b05033ea508055debba" ON "dispute_events"  ("type", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ba6cdf1f4ce633957a33321a34" ON "dispute_events"  ("disputeId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "dispute_evidence" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "disputeId" uuid NOT NULL, "kind" character varying(14) NOT NULL, "source" character varying(6) NOT NULL, "status" character varying(10) NOT NULL, "storageKey" character varying(255), "mime" character varying(40), "bytes" integer, "sha256" character(64), "linkedId" uuid, "label" character varying(120), "description" text, "capturedAt" TIMESTAMP WITH TIME ZONE, "latitude" double precision, "longitude" double precision, "uploadedById" uuid, "uploaderRole" character varying(10) NOT NULL, "replacesId" uuid, "reviewedById" uuid, "reviewedAt" TIMESTAMP WITH TIME ZONE, "rejectionReason" text, "deletedAt" TIMESTAMP WITH TIME ZONE, "deletedById" uuid, "purgedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6b34f65b55c04db5a6929bff0ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_dispute_evidence_linked" ON "dispute_evidence"  ("disputeId", "linkedId") WHERE "linkedId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_dispute_evidence_sha256" ON "dispute_evidence"  ("disputeId", "sha256") WHERE "sha256" IS NOT NULL AND "status" <> 'DELETED'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_12db09754b7fe62e9e77a33f5e" ON "dispute_evidence"  ("disputeId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "disputes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "reference" character varying(12) NOT NULL, "bookingId" uuid NOT NULL, "renterId" uuid NOT NULL, "ownerId" uuid NOT NULL, "vehicleId" uuid NOT NULL, "openedById" uuid, "openedByRole" character varying(10) NOT NULL, "source" character varying(12) NOT NULL, "category" character varying(20) NOT NULL, "severity" character varying(10) NOT NULL, "priority" character varying(10) NOT NULL, "autoQualified" boolean NOT NULL, "description" text NOT NULL, "claimedAmount" integer, "depositAmount" integer NOT NULL, "status" character varying(20) NOT NULL, "assigneeId" uuid, "qualifiedAt" TIMESTAMP WITH TIME ZONE, "qualifiedById" uuid, "slaDueAt" TIMESTAMP WITH TIME ZONE, "slaRemainingSeconds" integer, "resumeStatus" character varying(20), "suspensionReason" text, "escalationLevel" integer NOT NULL DEFAULT '0', "escalatedAt" TIMESTAMP WITH TIME ZONE, "infoRequest" text, "infoFrom" character varying(6), "infoDueAt" TIMESTAMP WITH TIME ZONE, "infoAnsweredBy" jsonb NOT NULL DEFAULT '[]', "recommendedType" character varying(20), "recommendedCompensation" integer, "recommendedRefund" integer, "recommendationReason" text, "recommendedById" uuid, "recommendedAt" TIMESTAMP WITH TIME ZONE, "decisionType" character varying(20), "ownerCompensation" integer, "retainedDepositAmount" integer, "outstandingAmount" integer, "renterRefundAmount" integer, "decisionReason" text, "decidedById" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "final" boolean NOT NULL DEFAULT false, "appealDeadline" TIMESTAMP WITH TIME ZONE, "renterAcceptedAt" TIMESTAMP WITH TIME ZONE, "ownerAcceptedAt" TIMESTAMP WITH TIME ZONE, "appeals" integer NOT NULL DEFAULT '0', "appealedBy" character varying(6), "appealReason" text, "appealedAt" TIMESTAMP WITH TIME ZONE, "appealedStatus" character varying(20), "executedAt" TIMESTAMP WITH TIME ZONE, "executionError" text, "paymentIds" jsonb NOT NULL DEFAULT '[]', "closedAt" TIMESTAMP WITH TIME ZONE, "archiveStatus" character varying(10) NOT NULL DEFAULT 'ACTIVE', "archivedAt" TIMESTAMP WITH TIME ZONE, "anonymizedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3c97580d01c1a4b0b345c42a107" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_912db362dd69d4cd5f8ddd78d7" ON "disputes"  ("ownerId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c5ad0d799a34ddadf3dea1ae59" ON "disputes"  ("renterId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_82360c782798d27dba333cfe52" ON "disputes"  ("bookingId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5a5cd5d97c846f4129629c48e5" ON "disputes"  ("status", "slaDueAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_disputes_booking_active" ON "disputes"  ("bookingId") WHERE "status" <> 'CLOSED'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_disputes_reference" ON "disputes"  ("reference") `,
    );
    await queryRunner.query(
      `CREATE TABLE "dispute_messages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "disputeId" uuid NOT NULL, "authorId" uuid, "authorRole" character varying(10) NOT NULL, "body" text NOT NULL, "internal" boolean NOT NULL DEFAULT false, "answersInfo" boolean NOT NULL DEFAULT false, "sha256" character(64) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8826f78d556a1846f8cbad5ed05" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a9cbc17b602d6612732446411e" ON "dispute_messages"  ("disputeId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE FUNCTION dispute_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'dispute_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER dispute_events_append_only BEFORE UPDATE OR DELETE ON "dispute_events" FOR EACH ROW EXECUTE FUNCTION dispute_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER dispute_events_append_only ON "dispute_events"`);
    await queryRunner.query(`DROP FUNCTION dispute_events_append_only()`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a9cbc17b602d6612732446411e"`);
    await queryRunner.query(`DROP TABLE "dispute_messages"`);
    await queryRunner.query(`DROP INDEX "public"."uq_disputes_reference"`);
    await queryRunner.query(`DROP INDEX "public"."uq_disputes_booking_active"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5a5cd5d97c846f4129629c48e5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_82360c782798d27dba333cfe52"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c5ad0d799a34ddadf3dea1ae59"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_912db362dd69d4cd5f8ddd78d7"`);
    await queryRunner.query(`DROP TABLE "disputes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_12db09754b7fe62e9e77a33f5e"`);
    await queryRunner.query(`DROP INDEX "public"."uq_dispute_evidence_sha256"`);
    await queryRunner.query(`DROP INDEX "public"."uq_dispute_evidence_linked"`);
    await queryRunner.query(`DROP TABLE "dispute_evidence"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ba6cdf1f4ce633957a33321a34"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_47a5c97b05033ea508055debba"`);
    await queryRunner.query(`DROP TABLE "dispute_events"`);
  }
}
