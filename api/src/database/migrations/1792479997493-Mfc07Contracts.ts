import { MigrationInterface, QueryRunner } from 'typeorm';

const APPEND_ONLY_TABLES = ['contract_events', 'contract_signatures'];

export class Mfc07Contracts1792479997493 implements MigrationInterface {
  name = 'Mfc07Contracts1792479997493';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "contract_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "contractId" uuid NOT NULL, "documentId" uuid, "type" character varying(30) NOT NULL, "actorId" uuid, "actorRole" character varying(10) NOT NULL, "ipMasked" character varying(64), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_17d7f1e53e9a506a40fef579039" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_97d3b797c2ad0b86bd4fc6bd1a" ON "contract_events"  ("documentId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_caa03c1f2bd98060755be6a0e6" ON "contract_events"  ("contractId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contract_templates" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "type" character varying(20) NOT NULL, "countryCode" character varying(2) NOT NULL, "language" character varying(5) NOT NULL, "version" integer NOT NULL, "status" character varying(20) NOT NULL, "title" character varying(200) NOT NULL, "sections" jsonb NOT NULL, "builtIn" boolean NOT NULL DEFAULT false, "createdById" uuid, "submittedAt" TIMESTAMP WITH TIME ZONE, "publishedAt" TIMESTAMP WITH TIME ZONE, "publishedById" uuid, "archivedAt" TIMESTAMP WITH TIME ZONE, "retiredAt" TIMESTAMP WITH TIME ZONE, "reviewComment" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_59af2fd9eadd293fe10fdb2c702" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contract_templates_published" ON "contract_templates"  ("type", "countryCode", "language") WHERE status = 'PUBLISHED'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contract_templates_version" ON "contract_templates"  ("type", "countryCode", "language", "version") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contracts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "number" character varying(20) NOT NULL, "renterId" uuid NOT NULL, "ownerId" uuid NOT NULL, "generationError" character varying(60), "generationFailedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2c7b8f3a7b1acdd49497d83d0fb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contracts_number" ON "contracts"  ("number") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contracts_booking" ON "contracts"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contract_documents" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "contractId" uuid NOT NULL, "bookingId" uuid NOT NULL, "renterId" uuid NOT NULL, "ownerId" uuid NOT NULL, "kind" character varying(12) NOT NULL, "sequence" integer NOT NULL, "version" integer NOT NULL, "number" character varying(24) NOT NULL, "status" character varying(20) NOT NULL, "templateId" uuid NOT NULL, "templateVersion" integer NOT NULL, "title" character varying(200) NOT NULL, "data" jsonb NOT NULL, "amendment" jsonb, "sections" jsonb NOT NULL, "storageKey" character varying(120) NOT NULL, "sha256" character(64) NOT NULL, "sizeBytes" integer NOT NULL, "generatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "generatedById" uuid, "generationReason" character varying(30) NOT NULL, "generationComment" text, "supersedesId" uuid, "signatureDeadline" TIMESTAMP WITH TIME ZONE NOT NULL, "reminderSentAt" TIMESTAMP WITH TIME ZONE, "signedAt" TIMESTAMP WITH TIME ZONE, "refusedAt" TIMESTAMP WITH TIME ZONE, "refusedById" uuid, "refusalReason" character varying(500), "expiredAt" TIMESTAMP WITH TIME ZONE, "cancelledAt" TIMESTAMP WITH TIME ZONE, "cancellationReason" character varying(500), "supersededAt" TIMESTAMP WITH TIME ZONE, "signedStorageKey" character varying(120), "signedSha256" character(64), "signedSizeBytes" integer, "sealedAt" TIMESTAMP WITH TIME ZONE, "retentionUntil" date, "integrityStatus" character varying(10), "integrityCheckedAt" TIMESTAMP WITH TIME ZONE, "archivingError" character varying(60), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_contract_documents_sequence" CHECK ("sequence" >= 0 AND "version" >= 1), CONSTRAINT "PK_f1bdb3e2d088dfbaea8229b6d91" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6e7b9ba9211680e3691b346b18" ON "contract_documents"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c93e1d9129cf7c05a5d7b070f7" ON "contract_documents"  ("status", "signatureDeadline") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a984476955c7f0a7886ab499fe" ON "contract_documents"  ("ownerId", "generatedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4d7dadf27341b044b4396ad81e" ON "contract_documents"  ("renterId", "generatedAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contract_documents_active" ON "contract_documents"  ("contractId", "sequence") WHERE status <> 'SUPERSEDED'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contract_documents_version" ON "contract_documents"  ("contractId", "sequence", "version") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contract_signatures" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "documentId" uuid NOT NULL, "signerId" uuid NOT NULL, "party" character varying(10) NOT NULL, "signerName" character varying(200) NOT NULL, "signedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "documentSha256" character(64) NOT NULL, "level" character varying(10) NOT NULL, "authenticationMethod" character varying(10) NOT NULL, "phoneMasked" character varying(30), "otpVerifiedAt" TIMESTAMP WITH TIME ZONE, "sessionId" uuid, "ipMasked" character varying(64), "userAgent" character varying(255), "consentText" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_79f2c300992cf6a16a3f7f8b06f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_contract_signatures_party" ON "contract_signatures"  ("documentId", "party") `,
    );
    await queryRunner.query(
      `ALTER TABLE "contracts" ADD CONSTRAINT "FK_677bc3fb3daf7e5873fe1881e7a" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_documents" ADD CONSTRAINT "FK_0a2ec10a8438cf6e8106cc7dcee" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_documents" ADD CONSTRAINT "FK_3f37bf07188ae14ec384ba22523" FOREIGN KEY ("templateId") REFERENCES "contract_templates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_signatures" ADD CONSTRAINT "FK_610f5143c75085467baba1c0635" FOREIGN KEY ("documentId") REFERENCES "contract_documents"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // Journal d'audit et preuves de signature en ajout seul (MFC-07G §12 « journal non modifiable »).
    await queryRunner.query(
      `CREATE FUNCTION contracts_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION '% est en ajout seul', TG_TABLE_NAME; END; $$ LANGUAGE plpgsql`,
    );
    for (const table of APPEND_ONLY_TABLES) {
      await queryRunner.query(
        `CREATE TRIGGER ${table}_append_only BEFORE UPDATE OR DELETE ON "${table}" FOR EACH ROW EXECUTE FUNCTION contracts_append_only()`,
      );
    }
    // Contenu figé d'un document, document scellé et statut signé immuables ; aucune suppression (MFC-07 §6, MFC-07G RM-02, RM-08).
    await queryRunner.query(`CREATE FUNCTION contract_documents_immutable() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'contract_documents : suppression interdite'; END IF;
  IF (OLD."contractId", OLD."bookingId", OLD."renterId", OLD."ownerId", OLD."kind", OLD."sequence", OLD."version", OLD."number", OLD."templateId", OLD."templateVersion", OLD."title", OLD."data", OLD."amendment", OLD."sections", OLD."storageKey", OLD."sha256", OLD."sizeBytes", OLD."generatedAt", OLD."generatedById", OLD."generationReason", OLD."generationComment", OLD."supersedesId", OLD."signatureDeadline")
     IS DISTINCT FROM (NEW."contractId", NEW."bookingId", NEW."renterId", NEW."ownerId", NEW."kind", NEW."sequence", NEW."version", NEW."number", NEW."templateId", NEW."templateVersion", NEW."title", NEW."data", NEW."amendment", NEW."sections", NEW."storageKey", NEW."sha256", NEW."sizeBytes", NEW."generatedAt", NEW."generatedById", NEW."generationReason", NEW."generationComment", NEW."supersedesId", NEW."signatureDeadline") THEN
    RAISE EXCEPTION 'contract_documents : contenu figé non modifiable (%)', OLD."id";
  END IF;
  IF OLD."signedSha256" IS NOT NULL AND (OLD."signedStorageKey", OLD."signedSha256", OLD."signedSizeBytes", OLD."sealedAt", OLD."retentionUntil") IS DISTINCT FROM (NEW."signedStorageKey", NEW."signedSha256", NEW."signedSizeBytes", NEW."sealedAt", NEW."retentionUntil") THEN
    RAISE EXCEPTION 'contract_documents : document scellé non modifiable (%)', OLD."id";
  END IF;
  IF OLD."status" IN ('SIGNED', 'ARCHIVED', 'SUPERSEDED', 'CANCELLED') AND NEW."status" <> OLD."status" AND NOT (OLD."status" = 'SIGNED' AND NEW."status" = 'ARCHIVED') THEN
    RAISE EXCEPTION 'contract_documents : statut % définitif (%)', OLD."status", OLD."id";
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql`);
    await queryRunner.query(
      `CREATE TRIGGER contract_documents_immutable BEFORE UPDATE OR DELETE ON "contract_documents" FOR EACH ROW EXECUTE FUNCTION contract_documents_immutable()`,
    );
    // Modèle soumis, publié ou archivé : contenu immuable, suppression interdite (MFC-07F §6).
    await queryRunner.query(`CREATE FUNCTION contract_templates_immutable() RETURNS trigger AS $$
BEGIN
  IF OLD."status" <> 'DRAFT' THEN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'contract_templates : seul un brouillon se supprime'; END IF;
    IF (OLD."type", OLD."countryCode", OLD."language", OLD."version", OLD."title", OLD."sections", OLD."builtIn") IS DISTINCT FROM (NEW."type", NEW."countryCode", NEW."language", NEW."version", NEW."title", NEW."sections", NEW."builtIn") THEN
      RAISE EXCEPTION 'contract_templates : modèle % non modifiable', OLD."id";
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql`);
    await queryRunner.query(
      `CREATE TRIGGER contract_templates_immutable BEFORE UPDATE OR DELETE ON "contract_templates" FOR EACH ROW EXECUTE FUNCTION contract_templates_immutable()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER contract_templates_immutable ON "contract_templates"`);
    await queryRunner.query(`DROP FUNCTION contract_templates_immutable`);
    await queryRunner.query(`DROP TRIGGER contract_documents_immutable ON "contract_documents"`);
    await queryRunner.query(`DROP FUNCTION contract_documents_immutable`);
    for (const table of APPEND_ONLY_TABLES) {
      await queryRunner.query(`DROP TRIGGER ${table}_append_only ON "${table}"`);
    }
    await queryRunner.query(`DROP FUNCTION contracts_append_only`);
    await queryRunner.query(
      `ALTER TABLE "contract_signatures" DROP CONSTRAINT "FK_610f5143c75085467baba1c0635"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_documents" DROP CONSTRAINT "FK_3f37bf07188ae14ec384ba22523"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_documents" DROP CONSTRAINT "FK_0a2ec10a8438cf6e8106cc7dcee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contracts" DROP CONSTRAINT "FK_677bc3fb3daf7e5873fe1881e7a"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_contract_signatures_party"`);
    await queryRunner.query(`DROP TABLE "contract_signatures"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contract_documents_version"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contract_documents_active"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4d7dadf27341b044b4396ad81e"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a984476955c7f0a7886ab499fe"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c93e1d9129cf7c05a5d7b070f7"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6e7b9ba9211680e3691b346b18"`);
    await queryRunner.query(`DROP TABLE "contract_documents"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contracts_booking"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contracts_number"`);
    await queryRunner.query(`DROP TABLE "contracts"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contract_templates_version"`);
    await queryRunner.query(`DROP INDEX "public"."uq_contract_templates_published"`);
    await queryRunner.query(`DROP TABLE "contract_templates"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_caa03c1f2bd98060755be6a0e6"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_97d3b797c2ad0b86bd4fc6bd1a"`);
    await queryRunner.query(`DROP TABLE "contract_events"`);
  }
}
