/**
 * API des tests sur appareil (simulateur iOS, émulateur Android) : l'application complète, avec
 * horloge pilotable et messages enregistrés, sur une base jetable `wayicar_device`.
 *
 *   pnpm device:server
 *
 * API sur :3000, serveur de contrôle (OTP, acteurs, horloge) sur :3100, tous deux en local.
 * L'émulateur Android les joint par 10.0.2.2, le simulateur iOS par localhost.
 */
import './device-env';
import { expect } from 'expect';
import globalSetup from '../support/global-setup';
import { createTestApp, resetDatabase } from '../support/test-app';
import { createControlServer } from './control-server';

// Certains assistants de test/support vérifient un statut avec `expect`, global sous Jest.
Object.assign(globalThis, { expect });

const API_PORT = Number(process.env.DEVICE_API_PORT ?? 3000);
const CONTROL_PORT = Number(process.env.DEVICE_CONTROL_PORT ?? 3100);

async function main() {
  await globalSetup();
  const ctx = await createTestApp();
  await resetDatabase(ctx.dataSource);
  await ctx.app.listen(API_PORT, '127.0.0.1');
  createControlServer(ctx).listen(CONTROL_PORT, '127.0.0.1');
  console.log(`API de test sur :${API_PORT}, contrôle sur :${CONTROL_PORT}`);
}

void main();
