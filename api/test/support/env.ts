import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.NODE_ENV = 'test';
/** Base jetable : validation asynchrone des écritures, sans attendre le disque à chaque COMMIT. */
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://wayicar:wayicar@localhost:5433/wayicar_test?options=-c%20synchronous_commit%3Doff';
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters';
process.env.PUBLIC_BASE_URL = process.env.DEVICE_PUBLIC_BASE_URL ?? 'http://localhost:3000';
process.env.STORAGE_DIR = join(tmpdir(), 'wayicar-test-storage');
process.env.PRIVATE_STORAGE_DIR = join(tmpdir(), 'wayicar-test-private-storage');
process.env.PRIVATE_STORAGE_KEY = randomBytes(32).toString('base64');
/** Exigé dans mfc-13a seulement : les autres tests connectent l'équipe par mot de passe. */
process.env.STAFF_MFA_REQUIRED = 'false';
process.env.MESSAGE_SENDER = 'console';
