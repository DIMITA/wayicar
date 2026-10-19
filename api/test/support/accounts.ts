import { DataSource } from 'typeorm';
import { TestContext } from './test-app';

export interface RegisteredAccount {
  id: string;
  phone: string;
  email: string;
  password: string;
  accessToken: string;
  refreshToken: string;
}

let sequence = 0;

export function uniquePhone(): string {
  sequence += 1;
  return `+22901${String(90_000_000 + sequence).slice(-8)}`;
}

export async function registerAccount(
  ctx: TestContext,
  overrides: Partial<{ phone: string; email: string; password: string; roles: string[] }> = {},
): Promise<RegisteredAccount> {
  const phone = overrides.phone ?? uniquePhone();
  const email = overrides.email ?? `user${phone.slice(-6)}@exemple.com`;
  const password = overrides.password ?? 'soleil levant sur Cotonou';

  await ctx.http().post('/auth/registration/start').send({ phone }).expect(202);
  const { body: verified } = await ctx
    .http()
    .post('/auth/registration/verify')
    .send({ phone, code: ctx.messages.lastCodeFor(phone) })
    .expect(200);
  const { body } = await ctx
    .http()
    .post('/auth/registration/complete')
    .send({
      registrationToken: verified.registrationToken,
      email,
      password,
      firstName: 'Awa',
      lastName: 'Koné',
      acceptTerms: true,
      roles: overrides.roles ?? ['DRIVER'],
    })
    .expect(201);

  return {
    id: body.user.id,
    phone,
    email,
    password,
    accessToken: body.accessToken,
    refreshToken: body.refreshToken,
  };
}

export async function grantRole(
  dataSource: DataSource,
  userId: string,
  role: string,
): Promise<void> {
  await dataSource.query(
    `UPDATE users SET roles = array_append(roles, $2::user_role) WHERE id = $1`,
    [userId, role],
  );
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
