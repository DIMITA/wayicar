import { createHmac } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { CONTROL } from '../../playwright.config';

export interface Account {
  id: string;
  phone: string;
  password: string;
  accessToken: string;
}
export interface Fixtures {
  admin: Account;
  support: Account;
  owner: Account;
  renter: Account;
  driver: Account;
  kycFileId: string;
  vehicleId: string;
  pendingVehicleId: string;
  disputeId: string;
  disputedBookingId: string;
  campaignId: string;
}

export async function control<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`${CONTROL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} : ${response.status} ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function backOffice(): Promise<Fixtures> {
  await control('/reset');
  return control<Fixtures>('/fixtures/back-office');
}

export async function fillLogin(page: Page, { phone, password }: Pick<Account, 'phone' | 'password'>) {
  await page.goto('/connexion');
  await page.getByLabel('Téléphone ou e-mail').fill(phone);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

export async function signIn(page: Page, account: Account) {
  await fillLogin(page, account);
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
}

/** Ouvre une action, laisse remplir, puis l'envoie. */
export async function perform(page: Page, name: string, fill?: () => Promise<unknown>) {
  await page.getByRole('main').getByRole('button', { name, exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await fill?.();
  await dialog.locator('button[type=submit]').click();
  await expect(dialog).toBeHidden();
}

export function totp(secret: string, at = Date.now()): string {
  const bits = [...secret].map((letter) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = digest[19]! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
