import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc10Reviews1792717659617 implements MigrationInterface {
  name = 'Mfc10Reviews1792717659617';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "review_cases" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "reference" character varying(12) NOT NULL, "reviewId" uuid NOT NULL, "target" character varying(10) NOT NULL, "status" character varying(14) NOT NULL, "source" character varying(5) NOT NULL, "assigneeId" uuid, "infoRequest" text, "decision" character varying(10), "decisionReason" text, "decidedBy" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "sanction" character varying(16), "appeals" integer NOT NULL DEFAULT '0', "contestedBy" uuid, "contestReason" text, "closedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_20ed6c14b2ad2784823e7b9e82c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a814acb2941231f8904082221a" ON "review_cases"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_review_cases_active" ON "review_cases"  ("reviewId", "target") WHERE status IN ('OPEN', 'IN_REVIEW', 'INFO_REQUIRED', 'CONTESTED')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_review_cases_reference" ON "review_cases"  ("reference") `,
    );
    await queryRunner.query(
      `CREATE TABLE "reputations" ("subjectType" character varying(8) NOT NULL, "subjectId" uuid NOT NULL, "count" integer NOT NULL DEFAULT '0', "average" numeric(3,2), "weightedScore" numeric(3,2), "distribution" jsonb NOT NULL, "criteria" jsonb NOT NULL DEFAULT '{}', "badges" character varying(20) array NOT NULL DEFAULT '{}', "status" character varying(12) NOT NULL, "anomalies" integer NOT NULL DEFAULT '0', "algorithmVersion" integer NOT NULL, "computedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_ec3a53753befa8e4ef255337a4a" PRIMARY KEY ("subjectType", "subjectId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e7be8f7ea9e6b654ab8e9139d9" ON "reputations"  ("computedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "reputation_snapshots" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "subjectType" character varying(8) NOT NULL, "subjectId" uuid NOT NULL, "count" integer NOT NULL, "average" numeric(3,2), "weightedScore" numeric(3,2), "badges" character varying(20) array NOT NULL DEFAULT '{}', "status" character varying(12) NOT NULL, "reason" character varying(20) NOT NULL, "recordedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_0d1d34fa172ec578729f963d84e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7e55f3c1faa246625622b4bc51" ON "reputation_snapshots"  ("subjectType", "subjectId", "recordedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "review_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "reviewId" uuid, "caseId" uuid, "type" character varying(20) NOT NULL, "actorId" uuid, "actorRole" character varying(10) NOT NULL, "ipMasked" character varying(64), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_56256411bd89756b5d504504f59" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_556c3408caff0b0d01e00e054d" ON "review_events"  ("type", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_13187fc493ca94b90344ed3ef5" ON "review_events"  ("caseId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_991704f285fd538e00d58c799b" ON "review_events"  ("reviewId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "review_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "caseId" uuid NOT NULL, "reviewId" uuid NOT NULL, "target" character varying(10) NOT NULL, "reporterId" uuid NOT NULL, "reason" character varying(24) NOT NULL, "details" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_173974ee185c21487767bdb54dc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0d570fe17dd8a6080c6027d415" ON "review_reports"  ("caseId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_review_reports_reporter" ON "review_reports"  ("reviewId", "target", "reporterId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "review_sanctions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "type" character varying(16) NOT NULL, "caseId" uuid NOT NULL, "reason" text NOT NULL, "until" TIMESTAMP WITH TIME ZONE, "decidedBy" uuid NOT NULL, "liftedAt" TIMESTAMP WITH TIME ZONE, "liftedBy" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_81731000fe35031c93667180674" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8e2dafbf7958e3ed028683ae66" ON "review_sanctions"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "vehicleId" uuid NOT NULL, "authorId" uuid NOT NULL, "authorRole" character varying(10) NOT NULL, "subjectId" uuid NOT NULL, "status" character varying(12) NOT NULL, "rating" smallint, "criteria" jsonb NOT NULL DEFAULT '{}', "comment" text, "deadline" TIMESTAMP WITH TIME ZONE NOT NULL, "submittedAt" TIMESTAMP WITH TIME ZONE, "publishedAt" TIMESTAMP WITH TIME ZONE, "editCount" integer NOT NULL DEFAULT '0', "editedAt" TIMESTAMP WITH TIME ZONE, "anomalies" character varying(30) array NOT NULL DEFAULT '{}', "response" text, "responseAt" TIMESTAMP WITH TIME ZONE, "responseEditedAt" TIMESTAMP WITH TIME ZONE, "responseStatus" character varying(12), "invitedAt" TIMESTAMP WITH TIME ZONE, "remindedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_reviews_rating" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0dd11bd63ad1b5ca26c3ee95a1" ON "reviews"  ("status", "deadline") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_231fb2deb53eb4a847855a82aa" ON "reviews"  ("authorId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_80aa58c1883f0b2c3c569e0231" ON "reviews"  ("vehicleId", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_66538785882ca99817f202f902" ON "reviews"  ("subjectId", "authorRole", "status") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_reviews_booking_role" ON "reviews"  ("bookingId", "authorRole") `,
    );
    await queryRunner.query(
      `CREATE FUNCTION review_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'review_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER review_events_append_only BEFORE UPDATE OR DELETE ON "review_events" FOR EACH ROW EXECUTE FUNCTION review_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER review_events_append_only ON "review_events"`);
    await queryRunner.query(`DROP FUNCTION review_events_append_only()`);
    await queryRunner.query(`DROP INDEX "public"."uq_reviews_booking_role"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_66538785882ca99817f202f902"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_80aa58c1883f0b2c3c569e0231"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_231fb2deb53eb4a847855a82aa"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0dd11bd63ad1b5ca26c3ee95a1"`);
    await queryRunner.query(`DROP TABLE "reviews"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8e2dafbf7958e3ed028683ae66"`);
    await queryRunner.query(`DROP TABLE "review_sanctions"`);
    await queryRunner.query(`DROP INDEX "public"."uq_review_reports_reporter"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0d570fe17dd8a6080c6027d415"`);
    await queryRunner.query(`DROP TABLE "review_reports"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_991704f285fd538e00d58c799b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_13187fc493ca94b90344ed3ef5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_556c3408caff0b0d01e00e054d"`);
    await queryRunner.query(`DROP TABLE "review_events"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7e55f3c1faa246625622b4bc51"`);
    await queryRunner.query(`DROP TABLE "reputation_snapshots"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e7be8f7ea9e6b654ab8e9139d9"`);
    await queryRunner.query(`DROP TABLE "reputations"`);
    await queryRunner.query(`DROP INDEX "public"."uq_review_cases_reference"`);
    await queryRunner.query(`DROP INDEX "public"."uq_review_cases_active"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a814acb2941231f8904082221a"`);
    await queryRunner.query(`DROP TABLE "review_cases"`);
  }
}
